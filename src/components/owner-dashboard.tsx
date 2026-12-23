"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import { useRouter } from "next/navigation";
import { signOut, User } from "firebase/auth";
import { useAccount } from "@/components/portal-auth";
import { firebase, configured } from "@/lib/firebase";
import { ownerRequest } from "@/components/owner-auth";
import type { OwnerStatus } from "@/components/owner-auth";
import {
  Modal,
  StudentForm,
  AccountForm,
  LinkForm,
  RecordForm,
} from "@/components/owner-forms";
import { safeCsv } from "@/lib/owner-model";
import type {
  OwnerStudent,
  OwnerRecord,
  OwnerApplication,
  OwnerAccount,
  AuditEntry,
} from "@/lib/owner-model";
type Page<T> = { items: T[]; hasMore: boolean; cursor: string };
type Summary = {
  students: number;
  chess: number;
  education: number;
  newApplications: number;
  accounts: number;
  recent: AuditEntry[];
};
type Bundle = {
  key: string;
  summary: Summary;
  students: Page<OwnerStudent>;
  applications: Page<OwnerApplication>;
  accounts: Page<OwnerAccount>;
  audit: Page<AuditEntry>;
};
type ModalState = {
  type: string;
  student?: OwnerStudent;
  application?: OwnerApplication;
  record?: OwnerRecord;
};
const navigation = [
  "Overview",
  "Admissions",
  "Students",
  "Accounts",
  "Attendance",
  "Learning records",
  "Reports",
  "Audit log",
];
const displayDate = (s: string) =>
  s
    ? new Date(s).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Colombo",
      })
    : "—";
function Empty({ text }: { text: string }) {
  return (
    <div className="portal-empty">
      <span aria-hidden="true">◇</span>
      <h3>{text}</h3>
      <p>New records will appear here after they are saved.</p>
    </div>
  );
}
function Panel({
  title,
  children,
  action,
}: {
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <section className="portal-card">
      <div className="portal-card-heading">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
function Table({
  columns,
  children,
}: {
  columns: string[];
  children: React.ReactNode;
}) {
  return (
    <div
      className="portal-table-wrap"
      tabIndex={0}
      role="region"
      aria-label={columns.join(", ")}
    >
      <table>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c} scope="col">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
export function OwnerDashboard() {
  const router = useRouter();
  const { user, owner, ready } = useAccount();
  const [tab, setTab] = useState("Overview"),
    [refresh, setRefresh] = useState(0),
    [search, setSearch] = useState(""),
    [studentId, setStudentId] = useState(""),
    [modal, setModal] = useState<ModalState | null>(null),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [activation, setActivation] = useState<{
      uid: string;
      link: string;
      email: string;
    } | null>(null);
  const [status, setStatus] = useState<{
      key: string;
      data: OwnerStatus | null;
      error: string;
    } | null>(null),
    [bundle, setBundle] = useState<Bundle | null>(null),
    [loadError, setLoadError] = useState<{
      key: string;
      message: string;
    } | null>(null),
    [recordResult, setRecordResult] = useState<{
      key: string;
      items: OwnerRecord[];
      error: string;
    } | null>(null);
  const key = `${user?.uid || ""}:${refresh}`;
  const currentStatus = status?.key === key ? status.data : null;
  const data = bundle?.key === key ? bundle : null;
  const students = data?.students.items || [];
  const selected = students.find((s) => s.id === studentId) || students[0];
  const recordKey = `${key}:${selected?.id || ""}`;
  const records = recordResult?.key === recordKey ? recordResult.items : [];
  useEffect(() => {
    if (ready && configured && !user) router.replace("/login");
  }, [ready, user, router]);
  useEffect(() => {
    if (!user || !owner) return;
    const c = new AbortController();
    ownerRequest<OwnerStatus>(user, "status", "GET", undefined, c.signal)
      .then((result) => {
        if (!c.signal.aborted) setStatus({ key, data: result, error: "" });
      })
      .catch((error) => {
        if (!c.signal.aborted)
          setStatus({ key, data: null, error: error.message });
      });
    return () => c.abort();
  }, [user, owner, key]);
  useEffect(() => {
    if (!user || !currentStatus) return;
    const c = new AbortController();
    Promise.all([
      ownerRequest<Summary>(user, "summary", "GET", undefined, c.signal),
      ownerRequest<Page<OwnerStudent>>(
        user,
        "students",
        "GET",
        undefined,
        c.signal,
      ),
      ownerRequest<Page<OwnerApplication>>(
        user,
        "applications",
        "GET",
        undefined,
        c.signal,
      ),
      ownerRequest<Page<OwnerAccount>>(
        user,
        "accounts",
        "GET",
        undefined,
        c.signal,
      ),
      ownerRequest<Page<AuditEntry>>(user, "audit", "GET", undefined, c.signal),
    ])
      .then(async ([summary, students, applications, accounts, audit]) => {
        if (studentId && !students.items.some((s) => s.id === studentId)) {
          try {
            const item = await ownerRequest<OwnerStudent>(
              user,
              `students/${studentId}`,
              "GET",
              undefined,
              c.signal,
            );
            students.items.push(item);
          } catch {}
        }
        if (!c.signal.aborted)
          setBundle({ key, summary, students, applications, accounts, audit });
      })
      .catch((error) => {
        if (!c.signal.aborted) setLoadError({ key, message: error.message });
      });
    return () => c.abort();
  }, [user, currentStatus, key, studentId]);
  useEffect(() => {
    if (!user || !currentStatus || !selected) return;
    const c = new AbortController();
    ownerRequest<{ items: OwnerRecord[] }>(
      user,
      `students/${selected.id}/records`,
      "GET",
      undefined,
      c.signal,
    )
      .then((result) => {
        if (!c.signal.aborted)
          setRecordResult({ key: recordKey, items: result.items, error: "" });
      })
      .catch((error) => {
        if (!c.signal.aborted)
          setRecordResult({ key: recordKey, items: [], error: error.message });
      });
    return () => c.abort();
  }, [user, currentStatus, selected, recordKey]);
  async function save(path: string, method: string, input: unknown) {
    if (!user) throw new Error("Please sign in.");
    setBusy(true);
    setMessage("");
    try {
      const result = await ownerRequest<Record<string, unknown>>(
        user,
        path,
        method,
        input,
      );
      setMessage("Saved successfully.");
      setRefresh((n) => n + 1);
      return result;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to save.");
      throw error;
    } finally {
      setBusy(false);
    }
  }
  async function upload(id: string, file: File) {
    if (!user) throw new Error("Please sign in.");
    const f = new FormData();
    f.set("file", file);
    const result = await ownerRequest<{ path: string }>(
      user,
      `students/${id}/upload`,
      "POST",
      f,
    );
    return result.path;
  }
  async function more(name: "students" | "applications" | "accounts") {
    if (!user || !data) return;
    setBusy(true);
    try {
      const page = await ownerRequest<
        Page<OwnerStudent | OwnerApplication | OwnerAccount>
      >(user, `${name}?cursor=${encodeURIComponent(data[name].cursor)}`);
      setBundle((old) => {
        if (!old || old.key !== key) return old;
        const prev = old[name].items as (
          OwnerStudent | OwnerApplication | OwnerAccount
        )[];
        const merged = [...prev, ...page.items].filter(
          (item, index, all) =>
            all.findIndex(
              (v) =>
                ("uid" in v ? v.uid : v.id) ===
                ("uid" in item ? item.uid : item.id),
            ) === index,
        );
        return { ...old, [name]: { ...page, items: merged } };
      });
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to load more",
      );
    } finally {
      setBusy(false);
    }
  }
  async function issueLink(account: OwnerAccount) {
    if (!user) return;
    setBusy(true);
    setActivation(null);
    try {
      const result = await ownerRequest<{ link: string; email: string }>(
        user,
        `accounts/${account.uid}/activation`,
        "POST",
        {},
      );
      setActivation({ uid: user.uid, ...result });
      setMessage(
        "Setup link generated. No email has been sent. Share it privately with the verified account holder.",
      );
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to generate link",
      );
    } finally {
      setBusy(false);
    }
  }
  function exportRecords() {
    const content = safeCsv([
      [
        "Student ID",
        "Date",
        "Kind",
        "Division",
        "Enrolment",
        "Title",
        "Score",
        "Maximum",
        "Published",
        "Feedback",
      ],
      ...records.map((r) => [
        selected?.studentId,
        r.date,
        r.kind,
        r.division,
        r.enrolmentId,
        r.title,
        r.score,
        r.maximum,
        r.published,
        r.feedback,
      ]),
    ]);
    const url = URL.createObjectURL(
      new Blob([content], { type: "text/csv;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `d4-${selected?.studentId || "records"}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const matches = (value: unknown) =>
    JSON.stringify(value).toLowerCase().includes(search.toLowerCase());
  const filteredRecords = records.filter(
    (r) =>
      (tab !== "Reports" || ["report", "certificate"].includes(r.kind)) &&
      matches(r),
  );
  return (
    <div className="portal-app owner-app">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <aside className="portal-sidebar">
        <Link className="portal-brand" href="/">
          <BrandLogo variant="sidebar" />
          <small>OWNER WORKSPACE</small>
        </Link>
        <p className="sidebar-label">Academy management</p>
        <nav aria-label="Owner navigation">
          {navigation.map((item, index) => (
            <button
              key={item}
              className={tab === item ? "active" : ""}
              aria-current={tab === item ? "page" : undefined}
              onClick={() => {
                setTab(item);
                setSearch("");
                setMessage("");
                setActivation(null);
              }}
            >
              <span className="nav-symbol" aria-hidden="true">
                {["◫", "▤", "◇", "▦", "▦", "▧", "▱", "◷"][index]}
              </span>
              {item}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <p>Owner permissions only</p>
          <Link href="/portal">Student portal</Link>
          <Link href="/">Public website</Link>
          <button onClick={() => signOut(firebase().auth)}>Log out</button>
        </div>
      </aside>
      <div className="portal-workspace">
        <div className="portal-topbar">
          <span>D4 / Owner workspace</span>
          <div>
            <span className="owner-badge">SUPER ADMIN</span>
            <span className="account-email">{user?.email}</span>
            <button
              className="portal-secondary"
              onClick={() => signOut(firebase().auth)}
            >
              Log out
            </button>
          </div>
        </div>
        <main id="main" className="portal-main">
          <div className="portal-page-heading">
            <div>
              <p className="portal-kicker">D4 academy management</p>
              <h1>{tab === "Overview" ? "Your academy, at a glance." : tab}</h1>
              <p>
                Manage two divisions. Keep every learner’s progress private.
              </p>
            </div>
            <button
              className="portal-secondary"
              disabled={busy}
              onClick={() => setRefresh((n) => n + 1)}
            >
              Refresh
            </button>
          </div>
          {!configured ? (
            <p className="portal-notice">Firebase is not configured.</p>
          ) : !ready || !user ? (
            <p role="status">Checking your account…</p>
          ) : !owner ? (
            <Panel title="Owner access required">
              <p>
                This workspace is restricted to the academy owner. Student and
                guardian accounts cannot manage records.
              </p>
              <Link className="portal-primary" href="/portal">
                Open student portal
              </Link>
            </Panel>
          ) : status?.key === key && status.error ? (
            <p className="portal-notice" role="alert">
              {status.error}
            </p>
          ) : !currentStatus ? (
            <p role="status">Checking owner permissions…</p>
          ) : loadError?.key === key ? (
            <p className="portal-notice" role="alert">
              {loadError.message}
            </p>
          ) : !data ? (
            <p role="status">Loading your academy…</p>
          ) : (
            <>
              {message && (
                <p className="portal-notice owner-toast" role="status">
                  {message}
                </p>
              )}
              {tab === "Overview" && (
                <>
                  <div className="portal-stats owner-stats">
                    {[
                      [
                        "Total students",
                        data.summary.students,
                        "Both divisions",
                      ],
                      [
                        "New enquiries",
                        data.summary.newApplications,
                        "Awaiting review",
                      ],
                      [
                        "Chess Academy",
                        data.summary.chess,
                        "Enrolled profiles",
                      ],
                      [
                        "Education Center",
                        data.summary.education,
                        "Enrolled profiles",
                      ],
                    ].map(([label, value, caption]) => (
                      <div className="portal-stat" key={label}>
                        <p>{label}</p>
                        <strong>{value}</strong>
                        <span>{caption}</span>
                      </div>
                    ))}
                  </div>
                  <div className="owner-quick-actions">
                    <button
                      className="portal-primary"
                      onClick={() => setModal({ type: "student" })}
                    >
                      Add a student
                    </button>
                    <button
                      className="portal-secondary"
                      onClick={() => setTab("Admissions")}
                    >
                      Review enquiries
                    </button>
                    <button
                      className="portal-secondary"
                      onClick={() => setModal({ type: "account" })}
                      disabled={!students.length}
                    >
                      Create an account
                    </button>
                    <button
                      className="portal-secondary"
                      onClick={() => setTab("Attendance")}
                    >
                      Mark attendance
                    </button>
                  </div>
                  <div className="owner-home-grid">
                    <Panel title="Admission to activation">
                      <ol className="owner-workflow">
                        <li>
                          <strong>Review the enquiry</strong>
                          <span>
                            Contact the guardian and confirm class placement.
                          </span>
                        </li>
                        <li>
                          <strong>Create the student and enrolment</strong>
                          <span>
                            Choose Chess, Education, or both with separate
                            enrolments.
                          </span>
                        </li>
                        <li>
                          <strong>Create or link the verified account</strong>
                          <span>
                            Parents get their own account linked to their
                            children.
                          </span>
                        </li>
                        <li>
                          <strong>Generate a secure setup link</strong>
                          <span>
                            The account holder sets their own password.
                          </span>
                        </li>
                      </ol>
                    </Panel>
                    <Panel title="Recent changes">
                      <AuditTable entries={data.summary.recent} />
                    </Panel>
                  </div>
                </>
              )}
              {[
                "Admissions",
                "Students",
                "Accounts",
                "Learning records",
                "Reports",
              ].includes(tab) && (
                <div className="owner-toolbar">
                  <label>
                    Search loaded records
                    <input
                      type="search"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search name, ID, reference or topic"
                    />
                  </label>
                  <div className="owner-actions">
                    {tab === "Students" && (
                      <button
                        className="portal-primary"
                        onClick={() => setModal({ type: "student" })}
                      >
                        Add student
                      </button>
                    )}
                    {tab === "Accounts" && (
                      <button
                        className="portal-primary"
                        onClick={() => setModal({ type: "account" })}
                        disabled={!students.length}
                      >
                        Create account
                      </button>
                    )}
                    {["Learning records", "Reports"].includes(tab) && (
                      <>
                        <button
                          className="portal-secondary"
                          onClick={exportRecords}
                          disabled={!records.length}
                        >
                          Export CSV
                        </button>
                        <button
                          className="portal-primary"
                          disabled={!selected}
                          onClick={() => setModal({ type: "record" })}
                        >
                          {tab === "Reports" ? "Create report" : "Add record"}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}
              {tab === "Admissions" && (
                <Panel
                  title={`Admission enquiries · ${data.applications.items.length} loaded`}
                >
                  {data.applications.items.filter(matches).length ? (
                    <Table
                      columns={[
                        "Reference / date",
                        "Student",
                        "Division",
                        "Guardian / contact",
                        "Status",
                        "Review",
                      ]}
                    >
                      {data.applications.items.filter(matches).map((a) => (
                        <tr key={a.id}>
                          <td>
                            <strong>{a.reference}</strong>
                            <br />
                            {displayDate(a.createdAt)}
                          </td>
                          <td>
                            {a.name}
                            <br />
                            <span className="portal-caption">
                              {a.school} · {a.grade}
                            </span>
                          </td>
                          <td>{a.division}</td>
                          <td>
                            {a.guardian}
                            <br />
                            {a.phone}
                            <br />
                            {a.email}
                          </td>
                          <td>
                            <select
                              aria-label={`Status for ${a.name}`}
                              value={a.status}
                              disabled={busy}
                              onChange={(e) =>
                                void save(`applications/${a.id}`, "PATCH", {
                                  status: e.target.value,
                                }).catch(() => {})
                              }
                            >
                              {[
                                "New",
                                "Contacted",
                                "Accepted",
                                "Declined",
                                "Archived",
                              ].map((s) => (
                                <option key={s}>{s}</option>
                              ))}
                            </select>
                          </td>
                          <td>
                            <button
                              className="portal-link"
                              onClick={() =>
                                setModal({
                                  type: "application",
                                  application: a,
                                })
                              }
                            >
                              Review enquiry
                            </button>
                            {a.admittedStudentId ? (
                              <button
                                className="portal-link"
                                onClick={() => {
                                  setStudentId(a.admittedStudentId!);
                                  setTab("Students");
                                }}
                              >
                                Open student
                              </button>
                            ) : (
                              <button
                                className="portal-link"
                                disabled={["Declined", "Archived"].includes(
                                  a.status,
                                )}
                                onClick={() =>
                                  setModal({ type: "student", application: a })
                                }
                              >
                                Confirm admission
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </Table>
                  ) : (
                    <Empty text="No matching enquiries" />
                  )}
                  {data.applications.hasMore && (
                    <button
                      className="portal-secondary owner-load-more"
                      disabled={busy}
                      onClick={() => more("applications")}
                    >
                      Load more enquiries
                    </button>
                  )}
                </Panel>
              )}
              {tab === "Students" && (
                <>
                  <Panel title={`Student profiles · ${students.length} loaded`}>
                    {students.filter(matches).length ? (
                      <Table
                        columns={[
                          "Student",
                          "Enrolments",
                          "Profile status",
                          "Linked accounts",
                          "Manage",
                        ]}
                      >
                        {students.filter(matches).map((s) => (
                          <tr key={s.id}>
                            <td>
                              <strong>{s.name}</strong>
                              <br />
                              <span className="portal-caption">
                                {s.studentId}
                              </span>
                            </td>
                            <td>
                              {s.enrolments?.map((e) => (
                                <span
                                  key={e.id}
                                  className="owner-enrolment-label"
                                >
                                  {e.division} · {e.level} · {e.classGroup}
                                  {e.active === false ? " (archived)" : ""}
                                </span>
                              ))}
                            </td>
                            <td>
                              <span
                                className={`status ${s.active === false ? "excused" : "present"}`}
                              >
                                {s.active === false ? "Archived" : "Active"}
                              </span>
                            </td>
                            <td>{s.viewerUids?.length || 0}</td>
                            <td>
                              <div className="owner-row-actions">
                                <button
                                  className="portal-link"
                                  onClick={() => {
                                    setStudentId(s.id);
                                    setModal({ type: "student", student: s });
                                  }}
                                >
                                  Edit profile
                                </button>
                                <button
                                  className="portal-link"
                                  onClick={() => {
                                    setStudentId(s.id);
                                    setTab("Learning records");
                                  }}
                                >
                                  Learning records
                                </button>
                                <button
                                  className="portal-link"
                                  onClick={() => {
                                    setStudentId(s.id);
                                    setModal({ type: "link", student: s });
                                  }}
                                >
                                  Link account
                                </button>
                                <button
                                  className="portal-link"
                                  onClick={() => setStudentId(s.id)}
                                >
                                  Account links
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </Table>
                    ) : (
                      <Empty text="No matching students" />
                    )}
                    {data.students.hasMore && (
                      <button
                        className="portal-secondary owner-load-more"
                        disabled={busy}
                        onClick={() => more("students")}
                      >
                        Load more students
                      </button>
                    )}
                  </Panel>
                  {selected && (
                    <Panel title={`Account links · ${selected.name}`}>
                      {selected.accountLinks?.length ? (
                        <Table columns={["Account", "Relationship", "Manage"]}>
                          {selected.accountLinks.map((link) => (
                            <tr key={link.uid}>
                              <td>
                                {data.accounts.items.find(
                                  (a) => a.uid === link.uid,
                                )?.email || link.uid}
                                <br />
                                {link.role}
                              </td>
                              <td>{link.relationship || "—"}</td>
                              <td>
                                <button
                                  className="portal-link"
                                  disabled={busy}
                                  onClick={() =>
                                    void save(
                                      `students/${selected.id}/accounts`,
                                      "POST",
                                      {
                                        uid: link.uid,
                                        relationship: link.relationship || "",
                                        verifiedGuardian: false,
                                        remove: true,
                                      },
                                    ).catch(() => {})
                                  }
                                >
                                  Unlink account
                                </button>
                              </td>
                            </tr>
                          ))}
                        </Table>
                      ) : (
                        <Empty text="No accounts linked yet" />
                      )}
                    </Panel>
                  )}
                </>
              )}
              {tab === "Accounts" && (
                <>
                  <Panel
                    title={`Student & guardian accounts · ${data.accounts.items.length} loaded`}
                  >
                    {data.accounts.items.filter(matches).length ? (
                      <Table
                        columns={[
                          "Account",
                          "Role",
                          "Linked profiles",
                          "Status",
                          "Manage",
                        ]}
                      >
                        {data.accounts.items.filter(matches).map((a) => (
                          <tr key={a.uid}>
                            <td>
                              <strong>{a.name}</strong>
                              <br />
                              {a.email}
                            </td>
                            <td>{a.role}</td>
                            <td>{a.studentIds?.length || 0}</td>
                            <td>
                              <span
                                className={`status ${a.disabled ? "excused" : "present"}`}
                              >
                                {a.disabled ? "Disabled" : "Active"}
                              </span>
                            </td>
                            <td>
                              <div className="owner-row-actions">
                                <button
                                  className="portal-link"
                                  disabled={busy || a.disabled}
                                  onClick={() => issueLink(a)}
                                >
                                  Generate setup link
                                </button>
                                <button
                                  className="portal-link"
                                  disabled={busy}
                                  onClick={() =>
                                    void save(`accounts/${a.uid}`, "PATCH", {
                                      disabled: !a.disabled,
                                    }).catch(() => {})
                                  }
                                >
                                  {a.disabled ? "Reactivate" : "Deactivate"}
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </Table>
                    ) : (
                      <Empty text="No managed accounts yet" />
                    )}
                    {data.accounts.hasMore && (
                      <button
                        className="portal-secondary owner-load-more"
                        disabled={busy}
                        onClick={() => more("accounts")}
                      >
                        Load more accounts
                      </button>
                    )}
                  </Panel>
                  {activation?.uid === user.uid && (
                    <Panel title={`Secure setup link · ${activation.email}`}>
                      <div className="owner-activation">
                        <p>
                          Share privately with the verified account holder. This
                          link lets them set their password. No email was sent,
                          and the link is not stored in the audit log.
                        </p>
                        <label>
                          Setup link
                          <input
                            value={activation.link}
                            readOnly
                            autoComplete="off"
                            onFocus={(e) => e.currentTarget.select()}
                          />
                        </label>
                        <button
                          className="portal-secondary"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(
                                activation.link,
                              );
                              setMessage("Setup link copied.");
                            } catch {
                              setMessage("Select and copy the link manually.");
                            }
                          }}
                        >
                          Copy link
                        </button>
                        <button
                          className="portal-link"
                          onClick={() => setActivation(null)}
                        >
                          Dismiss link
                        </button>
                      </div>
                    </Panel>
                  )}
                </>
              )}
              {tab === "Attendance" && (
                <OwnerAttendance
                  students={students}
                  hasMore={data.students.hasMore}
                  loadMore={() => more("students")}
                  save={save}
                  busy={busy}
                />
              )}
              {["Learning records", "Reports"].includes(tab) && (
                <>
                  <div className="portal-selectors">
                    <label>
                      Student
                      <select
                        value={selected?.id || ""}
                        onChange={(e) => setStudentId(e.target.value)}
                      >
                        {!students.length && (
                          <option>No student profiles yet</option>
                        )}
                        {students.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} · {s.studentId}
                          </option>
                        ))}
                      </select>
                    </label>
                    {data.students.hasMore && (
                      <button
                        className="portal-secondary"
                        onClick={() => more("students")}
                        disabled={busy}
                      >
                        Load more students
                      </button>
                    )}
                  </div>
                  <Panel
                    title={
                      tab === "Reports"
                        ? "Monthly reports & certificates"
                        : "Assessments, activities & resources"
                    }
                  >
                    {recordResult?.key !== recordKey && selected ? (
                      <p>Loading records…</p>
                    ) : recordResult?.error ? (
                      <p className="portal-notice">{recordResult.error}</p>
                    ) : filteredRecords.length ? (
                      <Table
                        columns={[
                          "Date / type",
                          "Title",
                          "Division / enrolment",
                          "Visibility",
                          "Manage",
                        ]}
                      >
                        {filteredRecords.map((r) => (
                          <tr key={r.id}>
                            <td>
                              {displayDate(r.date)}
                              <br />
                              {r.kind}
                            </td>
                            <td>
                              <strong>{r.title}</strong>
                              {r.score !== null && (
                                <p className="portal-caption">
                                  {r.score}
                                  {r.maximum ? ` / ${r.maximum}` : ""}
                                </p>
                              )}
                            </td>
                            <td>
                              {r.division}
                              <br />
                              {selected?.enrolments.find(
                                (e) => e.id === r.enrolmentId,
                              )?.level || r.enrolmentId}
                            </td>
                            <td>
                              <span
                                className={`status ${r.published ? "present" : "excused"}`}
                              >
                                {r.published ? "Published" : "Draft"}
                              </span>
                            </td>
                            <td>
                              <div className="owner-row-actions">
                                <button
                                  className="portal-link"
                                  onClick={() =>
                                    setModal({ type: "preview", record: r })
                                  }
                                >
                                  Preview
                                </button>
                                <button
                                  className="portal-link"
                                  onClick={() =>
                                    setModal({ type: "record", record: r })
                                  }
                                >
                                  Edit
                                </button>
                                <button
                                  className="portal-link"
                                  disabled={busy}
                                  onClick={() =>
                                    void save(
                                      `students/${selected!.id}/records/${r.id}`,
                                      "PATCH",
                                      { published: !r.published },
                                    ).catch(() => {})
                                  }
                                >
                                  {r.published ? "Unpublish" : "Publish"}
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </Table>
                    ) : (
                      <Empty text="No matching learning records" />
                    )}
                  </Panel>
                </>
              )}
              {tab === "Audit log" && (
                <Panel title="Recent audit history · latest 100 events">
                  <AuditTable entries={data.audit.items} />
                  <p className="portal-caption">
                    Logs record the owner, action, target and timestamp.
                    Passwords, activation links and full student profiles are
                    not logged.
                  </p>
                </Panel>
              )}
              {modal && (
                <Modal
                  title={
                    modal.type === "student"
                      ? modal.application
                        ? "Confirm admission"
                        : modal.student
                          ? "Edit student"
                          : "Add a student"
                      : modal.type === "account"
                        ? "Create an account"
                        : modal.type === "link"
                          ? "Link a verified account"
                          : modal.type === "preview"
                            ? "Preview learning record"
                            : modal.type === "application"
                              ? "Review admission enquiry"
                              : modal.record
                                ? "Edit learning record"
                                : "Create learning record"
                  }
                  onClose={() => setModal(null)}
                >
                  {modal.type === "student" && (
                    <StudentForm
                      student={modal.student}
                      application={modal.application}
                      onSave={save}
                      onUpload={upload}
                      onDone={(id) => {
                        setStudentId(id);
                        setModal(null);
                        setTab("Students");
                      }}
                    />
                  )}
                  {modal.type === "account" && (
                    <AccountForm
                      students={students}
                      onSave={save}
                      onDone={() => {
                        setModal(null);
                        setTab("Accounts");
                      }}
                    />
                  )}
                  {modal.type === "link" && modal.student && (
                    <LinkForm
                      accounts={data.accounts.items}
                      student={modal.student}
                      onSave={save}
                      onDone={() => setModal(null)}
                    />
                  )}
                  {modal.type === "record" && selected && (
                    <RecordForm
                      student={selected}
                      record={modal.record}
                      defaultKind={tab === "Reports" ? "report" : "assessment"}
                      onSave={save}
                      onUpload={upload}
                      onDone={() => setModal(null)}
                    />
                  )}
                  {modal.type === "preview" && modal.record && selected && (
                    <RecordPreview
                      record={modal.record}
                      student={selected}
                      user={user}
                    />
                  )}
                  {modal.type === "application" && modal.application && (
                    <div className="owner-form">
                      <dl className="owner-detail-list">
                        {[
                          "reference",
                          "name",
                          "dob",
                          "school",
                          "grade",
                          "guardian",
                          "phone",
                          "email",
                          "town",
                          "division",
                          "interest",
                          "status",
                        ].map((field) => (
                          <div key={field}>
                            <dt>{field}</dt>
                            <dd>
                              {String(
                                modal.application![
                                  field as keyof OwnerApplication
                                ] || "—",
                              )}
                            </dd>
                          </div>
                        ))}
                      </dl>
                      <p className="portal-caption">
                        Acceptance is manual. Creating the student does not
                        create an account automatically.
                      </p>
                      {!modal.application.admittedStudentId && (
                        <button
                          className="portal-primary"
                          disabled={["Declined", "Archived"].includes(
                            modal.application.status,
                          )}
                          onClick={() =>
                            setModal({
                              type: "student",
                              application: modal.application,
                            })
                          }
                        >
                          Confirm admission and create student
                        </button>
                      )}
                    </div>
                  )}
                </Modal>
              )}
            </>
          )}
        </main>
        <div className="portal-footer">
          D4 Chess Academy & Education Center · Owner-only management
        </div>
      </div>
    </div>
  );
}
function AuditTable({ entries }: { entries: AuditEntry[] }) {
  return entries.length ? (
    <Table columns={["When", "Action", "Target"]}>
      {entries.map((e) => (
        <tr key={e.id}>
          <td>
            {displayDate(e.at)}
            <br />
            <span className="portal-caption">{e.actor.slice(0, 10)}…</span>
          </td>
          <td>{e.action.replaceAll("_", " ")}</td>
          <td>{e.target}</td>
        </tr>
      ))}
    </Table>
  ) : (
    <Empty text="No changes recorded yet" />
  );
}
function OwnerAttendance({
  students,
  hasMore,
  loadMore,
  save,
  busy,
}: {
  students: OwnerStudent[];
  hasMore: boolean;
  loadMore: () => void;
  save: (path: string, method: string, data: unknown) => Promise<unknown>;
  busy: boolean;
}) {
  const [division, setDivision] = useState("chess"),
    [groupChoice, setGroup] = useState(""),
    [marks, setMarks] = useState<Record<string, string>>({}),
    [error, setError] = useState("");
  const groups = [
    ...new Set(
      students
        .filter((s) => s.active !== false)
        .flatMap((s) =>
          s.enrolments
            .filter((e) => e.active !== false && e.division === division)
            .map((e) => e.classGroup),
        ),
    ),
  ];
  const group = groups.includes(groupChoice) ? groupChoice : groups[0] || "";
  const roster = students
    .filter((s) => s.active !== false)
    .flatMap((s) =>
      s.enrolments
        .filter(
          (e) =>
            e.active !== false &&
            e.division === division &&
            e.classGroup === group,
        )
        .map((e) => ({
          studentId: s.id,
          enrolmentId: e.id,
          name: s.name,
          studentCode: s.studentId,
          key: `${s.id}:${e.id}`,
        })),
    );
  return (
    <Panel title="Class attendance">
      <form
        className="owner-form"
        onSubmit={async (e) => {
          e.preventDefault();
          setError("");
          if (hasMore) {
            setError("Load all students before saving the class roster.");
            return;
          }
          const f = new FormData(e.currentTarget);
          try {
            await save("attendance", "POST", {
              division,
              group,
              sessionDate: f.get("sessionDate"),
              sessionName: f.get("sessionName"),
              sessionKey: f.get("sessionKey"),
              rows: roster.map((r) => ({
                studentId: r.studentId,
                enrolmentId: r.enrolmentId,
                status: marks[r.key] || "",
              })),
            });
          } catch (err) {
            setError(
              err instanceof Error ? err.message : "Unable to save attendance",
            );
          }
        }}
      >
        <div className="form-grid">
          <label>
            Division
            <select
              value={division}
              onChange={(e) => {
                setDivision(e.target.value);
                setGroup("");
                setMarks({});
              }}
            >
              <option value="chess">Chess Academy</option>
              <option value="education">Education Center</option>
            </select>
          </label>
          <label>
            Class group
            <select
              value={group}
              onChange={(e) => {
                setGroup(e.target.value);
                setMarks({});
              }}
            >
              {groups.length ? (
                groups.map((g) => (
                  <option key={g} value={g}>
                    {g || "Unassigned group"}
                  </option>
                ))
              ) : (
                <option value="">No class groups yet</option>
              )}
            </select>
          </label>
          <label>
            Session date
            <input
              type="date"
              name="sessionDate"
              defaultValue={new Date().toLocaleDateString("en-CA", {
                timeZone: "Asia/Colombo",
              })}
              max={new Date().toLocaleDateString("en-CA", {
                timeZone: "Asia/Colombo",
              })}
              required
            />
          </label>
          <label>
            Session name
            <input
              name="sessionName"
              placeholder="Saturday beginner chess"
              maxLength={150}
              required
            />
          </label>
          <label>
            Stable session key
            <input
              name="sessionKey"
              placeholder="saturday-0900"
              maxLength={80}
              required
            />
            <span className="portal-caption">
              Reuse this key and date to correct the same session. Different
              lessons on one day need different keys.
            </span>
          </label>
        </div>
        {hasMore && (
          <p className="portal-notice">
            More students are available.{" "}
            <button
              type="button"
              className="portal-link"
              onClick={loadMore}
              disabled={busy}
            >
              Load more students
            </button>{" "}
            before saving a complete roster.
          </p>
        )}
        <div className="owner-subheading">
          <h3>{roster.length} learners in this roster</h3>
          <button
            type="button"
            className="portal-secondary"
            onClick={() =>
              setMarks(
                Object.fromEntries(roster.map((r) => [r.key, "present"])),
              )
            }
            disabled={!roster.length}
          >
            Mark all present
          </button>
        </div>
        {roster.length ? (
          <Table columns={["Student", "Student ID", "Attendance"]}>
            {roster.map((r) => (
              <tr key={r.key}>
                <td>{r.name}</td>
                <td>{r.studentCode}</td>
                <td>
                  <select
                    aria-label={`Attendance for ${r.name}`}
                    value={marks[r.key] || ""}
                    required
                    onChange={(e) =>
                      setMarks((old) => ({ ...old, [r.key]: e.target.value }))
                    }
                  >
                    <option value="">Choose a status</option>
                    {["present", "late", "absent", "excused"].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </Table>
        ) : (
          <Empty text="No students in this class group" />
        )}
        <p className="portal-caption">
          Attendance is published to linked accounts after saving. Excused
          sessions are excluded from the attendance percentage.
        </p>
        {error && (
          <p className="portal-notice" role="alert">
            {error}
          </p>
        )}
        <button
          className="portal-primary"
          disabled={busy || hasMore || !roster.length}
        >
          {busy ? "Saving…" : "Save session attendance"}
        </button>
      </form>
    </Panel>
  );
}
function RecordPreview({
  record,
  student,
  user,
}: {
  record: OwnerRecord;
  student: OwnerStudent;
  user: User;
}) {
  const [error, setError] = useState("");
  async function download() {
    setError("");
    try {
      const token = await user.getIdToken();
      const response = await fetch(
        `/api/owner/files/${student.id}/${record.id}`,
        { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" },
      );
      if (!response.ok) throw new Error("Unable to download this file.");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download =
        response.headers
          .get("content-disposition")
          ?.match(/filename="([^"]+)"/)?.[1] || "d4-file.pdf";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to download file");
    }
  }
  return (
    <div className="owner-form owner-record-preview">
      <p className="owner-badge">
        {record.published ? "PUBLISHED" : "PRIVATE DRAFT"}
      </p>
      <h2>{record.title}</h2>
      <p>
        {student.name} · {record.division} · {displayDate(record.date)}
      </p>
      <dl className="owner-detail-list">
        {[
          ["Type", record.kind],
          ["Subject / skill", record.subject || record.skill],
          [
            "Score",
            record.score === null
              ? "Not yet assessed"
              : `${record.score}${record.maximum ? ` / ${record.maximum}` : ""}`,
          ],
          ["Period", record.period],
          ["Status", record.status],
          ["Updated", displayDate(record.updatedAt)],
        ].map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value || "—"}</dd>
          </div>
        ))}
      </dl>
      {record.feedback && (
        <>
          <h3>Teacher feedback</h3>
          <p className="preserve-lines">{record.feedback}</p>
        </>
      )}
      {record.goals && (
        <>
          <h3>Next goals</h3>
          <p className="preserve-lines">{record.goals}</p>
        </>
      )}
      {record.filePath && (
        <button className="portal-secondary" onClick={download}>
          Download attached file
        </button>
      )}
      {error && (
        <p className="portal-notice" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
