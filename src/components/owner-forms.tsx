"use client";
import { useEffect, useRef, useState } from "react";
import type {
  OwnerStudent,
  OwnerRecord,
  OwnerApplication,
  OwnerAccount,
} from "@/lib/owner-model";
import { studentSchema, recordSchema } from "@/lib/owner-model";
export type Save = (
  path: string,
  method: string,
  data: unknown,
) => Promise<Record<string, unknown>>;
export type Upload = (studentId: string, file: File) => Promise<string>;
const today = () =>
  new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Colombo" });
export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="owner-modal"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      aria-labelledby="owner-modal-title"
    >
      <div className="owner-modal-heading">
        <h2 id="owner-modal-title">{title}</h2>
        <button type="button" className="portal-secondary" onClick={onClose}>
          Close
        </button>
      </div>
      {children}
    </dialog>
  );
}
function Message({ error }: { error: string }) {
  return error ? (
    <p className="portal-notice" role="alert">
      {error}
    </p>
  ) : null;
}
export function StudentForm({
  student,
  application,
  onSave,
  onUpload,
  onDone,
}: {
  student?: OwnerStudent;
  application?: OwnerApplication;
  onSave: Save;
  onUpload: Upload;
  onDone: (id: string) => void;
}) {
  const [enrolments, setEnrolments] = useState(
    student?.enrolments || [
      {
        id: crypto.randomUUID(),
        division: application?.division || "chess",
        level: "",
        classGroup: "",
        enrolmentDate: today(),
        active: true,
      },
    ],
  );
  const [photo, setPhoto] = useState(student?.photoPath || ""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const f = new FormData(e.currentTarget);
    try {
      const data = studentSchema.parse({
        name: f.get("name"),
        dob: f.get("dob"),
        school: f.get("school"),
        grade: f.get("grade"),
        town: f.get("town"),
        guardian: f.get("guardian"),
        phone: f.get("phone"),
        active: f.get("active") === "on",
        photoPath: photo,
        enrolments,
      });
      const result = await onSave(
        student
          ? `students/${student.id}`
          : application
            ? `applications/${application.id}/enrol`
            : "students",
        student ? "PATCH" : "POST",
        data,
      );
      onDone(student?.id || String(result.id));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save this student.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="owner-form">
      <div className="form-grid">
        {[
          ["name", "Student full name", "text"],
          ["dob", "Date of birth", "date"],
          ["school", "School / not enrolled", "text"],
          ["grade", "Current grade", "text"],
          ["town", "Town", "text"],
          ["guardian", "Guardian name", "text"],
          ["phone", "Guardian contact number", "tel"],
        ].map(([name, label, type]) => (
          <label key={name}>
            {label}
            <input
              name={name}
              type={type}
              defaultValue={String(
                (student || application || {})[
                  name as keyof (OwnerStudent | OwnerApplication)
                ] || "",
              )}
              required={name === "name" || name === "dob"}
              max={name === "dob" ? today() : undefined}
              maxLength={150}
            />
          </label>
        ))}
      </div>
      <label className="checkbox">
        <input
          name="active"
          type="checkbox"
          defaultChecked={student?.active ?? true}
        />
        <span>
          Active student profile. Uncheck to archive the profile and block
          student/guardian portal access to it.
        </span>
      </label>
      <div className="owner-subheading">
        <h3>Enrolments</h3>
        <button
          type="button"
          className="portal-secondary"
          onClick={() =>
            setEnrolments((old) => [
              ...old,
              {
                id: crypto.randomUUID(),
                division: "education",
                level: "",
                classGroup: "",
                enrolmentDate: today(),
                active: true,
              },
            ])
          }
        >
          Add enrolment
        </button>
      </div>
      <p className="portal-caption">
        Each division keeps separate attendance and results. Keep existing
        enrolment IDs unchanged. Archive an enrolment instead of reusing it for
        another division.
      </p>
      {enrolments.map((entry, index) => (
        <fieldset key={entry.id} className="enrolment-fieldset">
          <legend>Enrolment {index + 1}</legend>
          <div className="form-grid">
            <label>
              Division
              <select
                value={entry.division}
                disabled={!!student?.enrolments.some((e) => e.id === entry.id)}
                onChange={(e) =>
                  setEnrolments((old) =>
                    old.map((row, i) =>
                      i === index
                        ? {
                            ...row,
                            division: e.target.value as "chess" | "education",
                          }
                        : row,
                    ),
                  )
                }
              >
                <option value="chess">Chess Academy</option>
                <option value="education">Education Center</option>
              </select>
            </label>
            {[
              ["level", "Level / grade", "text"],
              ["classGroup", "Class group", "text"],
              ["enrolmentDate", "Enrolment date", "date"],
            ].map(([name, label, type]) => (
              <label key={name}>
                {label}
                <input
                  type={type}
                  value={
                    entry[name as "level" | "classGroup" | "enrolmentDate"]
                  }
                  required={type === "date"}
                  maxLength={150}
                  onChange={(e) =>
                    setEnrolments((old) =>
                      old.map((row, i) =>
                        i === index ? { ...row, [name]: e.target.value } : row,
                      ),
                    )
                  }
                />
              </label>
            ))}
          </div>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={entry.active !== false}
              onChange={(e) =>
                setEnrolments((old) =>
                  old.map((row, i) =>
                    i === index ? { ...row, active: e.target.checked } : row,
                  ),
                )
              }
            />
            <span>Active enrolment</span>
          </label>
        </fieldset>
      ))}
      {student && (
        <div className="owner-upload">
          <label>
            Private student photo
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={busy}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setBusy(true);
                setError("");
                try {
                  const path = await onUpload(student.id, file);
                  if (!path.endsWith(".webp"))
                    throw new Error("Choose an image for the student photo.");
                  setPhoto(path);
                } catch (err) {
                  setError(
                    err instanceof Error ? err.message : "Upload failed",
                  );
                } finally {
                  setBusy(false);
                }
              }}
            />
          </label>
          <p className="portal-caption">
            Images are re-encoded and location metadata is stripped. Save the
            student profile to attach the uploaded photo.
          </p>
          {photo && (
            <button
              type="button"
              className="portal-link"
              onClick={() => setPhoto("")}
            >
              Remove photo from profile
            </button>
          )}
        </div>
      )}
      <Message error={error} />
      <button className="portal-primary" disabled={busy}>
        {busy
          ? "Saving…"
          : application
            ? "Confirm admission and create student"
            : "Save student"}
      </button>
      <p className="portal-caption">
        No login account is created automatically. Create or link the verified
        account from Accounts after saving.
      </p>
    </form>
  );
}
export function AccountForm({
  students,
  onSave,
  onDone,
}: {
  students: OwnerStudent[];
  onSave: Save;
  onDone: () => void;
}) {
  const [role, setRole] = useState("guardian"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      await onSave("accounts", "POST", {
        email: String(f.get("email")).trim(),
        name: f.get("name"),
        role,
        studentId: f.get("studentId"),
        relationship: String(f.get("relationship") || ""),
        verifiedGuardian: f.get("verifiedGuardian") === "on",
        existing: f.get("existing") === "on",
      });
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create account");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="owner-form" onSubmit={submit}>
      <div className="form-grid">
        <label>
          Account holder name
          <input name="name" minLength={2} maxLength={100} required />
        </label>
        <label>
          Email
          <input name="email" type="email" required autoComplete="off" />
        </label>
        <label>
          Account type
          <select value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="guardian">Parent / guardian</option>
            <option value="student">Student</option>
          </select>
        </label>
        <label>
          Link to student
          <select name="studentId" required>
            <option value="">Select a student</option>
            {students
              .filter((s) => s.active)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} · {s.studentId}
                </option>
              ))}
          </select>
        </label>
        {role === "guardian" && (
          <label>
            Relationship to student
            <input name="relationship" required maxLength={150} />
          </label>
        )}
      </div>
      <label className="checkbox">
        <input name="existing" type="checkbox" />
        <span>
          Use an existing Firebase Authentication account with this email
          instead of creating a new account.
        </span>
      </label>
      {role === "guardian" && (
        <label className="checkbox">
          <input name="verifiedGuardian" type="checkbox" required />
          <span>
            I have verified this guardian’s identity and their relationship to
            the selected child.
          </span>
        </label>
      )}
      <p className="portal-caption">
        Student and guardian accounts can read linked records only. A new
        account receives a random, undisclosed password. Generate a secure setup
        link after creation; no password is emailed.
      </p>
      <Message error={error} />
      <button className="portal-primary" disabled={busy}>
        {busy ? "Creating…" : "Create / register and link account"}
      </button>
    </form>
  );
}
export function LinkForm({
  accounts,
  student,
  onSave,
  onDone,
}: {
  accounts: OwnerAccount[];
  student: OwnerStudent;
  onSave: Save;
  onDone: () => void;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <form
      className="owner-form"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        const f = new FormData(e.currentTarget);
        try {
          await onSave(`students/${student.id}/accounts`, "POST", {
            uid: f.get("uid"),
            relationship: String(f.get("relationship") || ""),
            verifiedGuardian: f.get("verifiedGuardian") === "on",
            remove: false,
          });
          onDone();
        } catch (err) {
          setError(
            err instanceof Error ? err.message : "Unable to link account",
          );
        } finally {
          setBusy(false);
        }
      }}
    >
      <p>
        Link an existing account to <strong>{student.name}</strong>.
      </p>
      <label>
        Account
        <select name="uid" required>
          <option value="">Select an account</option>
          {accounts
            .filter((a) => !a.disabled && !student.viewerUids?.includes(a.uid))
            .map((a) => (
              <option key={a.uid} value={a.uid}>
                {a.name} · {a.email} · {a.role}
              </option>
            ))}
        </select>
      </label>
      <label>
        Relationship
        <input name="relationship" maxLength={150} />
      </label>
      <label className="checkbox">
        <input type="checkbox" name="verifiedGuardian" required />
        <span>
          I have verified the account holder and their relationship to this
          student.
        </span>
      </label>
      <Message error={error} />
      <button className="portal-primary" disabled={busy}>
        {busy ? "Linking…" : "Link verified account"}
      </button>
    </form>
  );
}
const kinds = [
  "assessment",
  "milestone",
  "lesson",
  "homework",
  "resource",
  "report",
  "certificate",
  "announcement",
  "tournament",
];
export function RecordForm({
  student,
  record,
  defaultKind = "assessment",
  onSave,
  onUpload,
  onDone,
}: {
  student: OwnerStudent;
  record?: OwnerRecord;
  defaultKind?: string;
  onSave: Save;
  onUpload: Upload;
  onDone: () => void;
}) {
  const [kind, setKind] = useState(record?.kind || defaultKind),
    [enrolmentId, setEnrolmentId] = useState(
      record?.enrolmentId ||
        student.enrolments.find((e) => e.active !== false)?.id ||
        "",
    ),
    [filePath, setFilePath] = useState(record?.filePath || ""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const enrolment = student.enrolments.find((e) => e.id === enrolmentId);
  async function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const f = new FormData(e.currentTarget);
    const get = (name: string) => String(f.get(name) || "");
    try {
      const data = recordSchema.parse({
        kind,
        division: enrolment?.division,
        enrolmentId,
        date: get("date"),
        title: get("title"),
        subject: get("subject"),
        skill: get("skill"),
        score: get("score") === "" ? null : Number(get("score")),
        maximum: get("maximum") === "" ? null : Number(get("maximum")),
        feedback: get("feedback"),
        goals: get("goals"),
        status: get("status"),
        dueDate: get("dueDate"),
        time: get("time"),
        teacher: get("teacher"),
        category: get("category"),
        rounds: get("rounds"),
        placing: get("placing"),
        rating: get("rating"),
        ratingVerified: f.get("ratingVerified") === "on",
        period: get("period"),
        filePath,
        published: f.get("published") === "on",
      });
      await onSave(
        `students/${student.id}/records${record ? `/${record.id}` : ""}`,
        record ? "PATCH" : "POST",
        data,
      );
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save record");
    } finally {
      setBusy(false);
    }
  }
  const field = (
    name: string,
    label: string,
    type = "text",
    required = false,
  ) => (
    <label key={name}>
      {label}
      <input
        name={name}
        type={type}
        required={required}
        defaultValue={String(
          record?.[name as keyof OwnerRecord] ??
            (name === "date" ? today() : ""),
        )}
        maxLength={type === "text" ? 200 : undefined}
        min={type === "number" ? 0 : undefined}
        step={type === "number" ? "any" : undefined}
      />
    </label>
  );
  return (
    <form className="owner-form" onSubmit={submit}>
      <div className="form-grid">
        <label>
          Record type
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            {[
              ...new Set([
                ...kinds,
                ...(record?.kind === "attendance" ? ["attendance"] : []),
              ]),
            ].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <label>
          Enrolment
          <select
            value={enrolmentId}
            onChange={(e) => setEnrolmentId(e.target.value)}
            required
          >
            {student.enrolments
              .filter((e) => e.active !== false || e.id === record?.enrolmentId)
              .map((e) => (
                <option key={e.id} value={e.id}>
                  {e.division} · {e.level} · {e.classGroup}
                </option>
              ))}
          </select>
        </label>
        {field("title", "Title / topic", "text", true)}
        {field("date", "Date", "date", true)}
        {enrolment?.division === "education"
          ? field("subject", "Subject", "text", kind === "assessment")
          : field("skill", "Chess skill", "text", kind === "assessment")}
        {["assessment", "tournament"].includes(kind) && (
          <>
            {field("score", "Earned score", "number")}
            {field("maximum", "Maximum score", "number")}
          </>
        )}
        {field(
          "status",
          kind === "attendance"
            ? "Status: present / late / absent / excused"
            : "Progress / homework status",
        )}
        {["homework"].includes(kind) && field("dueDate", "Due date", "date")}
        {kind === "lesson" && (
          <>
            {field("time", "Lesson time")}
            {field("teacher", "Teacher / coach")}
          </>
        )}
        {["report", "certificate"].includes(kind) &&
          field("period", "Reporting period / term")}
        {kind === "tournament" && (
          <>
            {field("category", "Category")}
            {field("rounds", "Rounds")}
            {field("placing", "Placing")}
            {field("rating", "Verified rating")}
            <label className="checkbox">
              <input
                name="ratingVerified"
                type="checkbox"
                defaultChecked={record?.ratingVerified}
              />
              <span>I have verified the rating.</span>
            </label>
          </>
        )}
      </div>
      <label>
        Feedback / announcement text
        <textarea
          name="feedback"
          rows={4}
          maxLength={4000}
          defaultValue={record?.feedback}
        />
      </label>
      <label>
        Next goals
        <textarea
          name="goals"
          rows={3}
          maxLength={4000}
          defaultValue={record?.goals}
        />
      </label>
      <div className="owner-upload">
        <label>
          Private PDF or image (up to 5 MiB)
          <input
            type="file"
            accept="application/pdf,image/jpeg,image/png,image/webp"
            disabled={busy}
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              setBusy(true);
              setError("");
              try {
                setFilePath(await onUpload(student.id, f));
              } catch (err) {
                setError(err instanceof Error ? err.message : "Upload failed");
              } finally {
                setBusy(false);
              }
            }}
          />
        </label>
        {filePath && (
          <p className="portal-caption">
            A private file is attached.{" "}
            <button
              type="button"
              className="portal-link"
              onClick={() => setFilePath("")}
            >
              Remove attachment
            </button>
          </p>
        )}
      </div>
      <label className="checkbox">
        <input
          name="published"
          type="checkbox"
          defaultChecked={record?.published}
        />
        <span>
          Publish to linked student and guardian accounts. Leave unchecked to
          save a private draft.
        </span>
      </label>
      <Message error={error} />
      <button className="portal-primary" disabled={busy || !enrolmentId}>
        {busy ? "Saving…" : "Save record"}
      </button>
    </form>
  );
}
