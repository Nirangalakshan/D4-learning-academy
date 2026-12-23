"use client";
import { useEffect, useState, useId } from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
  signOut,
  User,
} from "firebase/auth";
import { firebase, configured } from "@/lib/firebase";
import { useAccount, authorizedFetch } from "@/components/portal-auth";
import { useLanguage } from "@/lib/portal-language";
import {
  attendanceSummary,
  percentage,
  assessmentGroup,
} from "@/lib/portal-model";
import type {
  Student,
  LearningRecord,
  DashboardData,
} from "@/lib/portal-model";
type Translate = (key: string) => string;
type Tab =
  | "Overview"
  | "Attendance"
  | "Assessments"
  | "Growth"
  | "Resources"
  | "Reports"
  | "Tournaments"
  | "Account";
const tabs: Tab[] = [
  "Overview",
  "Attendance",
  "Assessments",
  "Growth",
  "Resources",
  "Reports",
  "Tournaments",
  "Account",
];
function date(value: string, language = "en") {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? value
    : new Intl.DateTimeFormat(language === "si" ? "si-LK" : "en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Colombo",
      }).format(d);
}
function pct(value: number | null, t: Translate) {
  return value === null
    ? t("Not yet assessed")
    : `${Math.round(value * 10) / 10}%`;
}
function Empty({ t }: { t: Translate }) {
  return (
    <div className="portal-empty">
      <span aria-hidden="true">◇</span>
      <h3>{t("Nothing published here yet.")}</h3>
      <p>{t("Your academy will publish records here when they are ready.")}</p>
    </div>
  );
}
function Table({
  headings,
  children,
}: {
  headings: string[];
  children: React.ReactNode;
}) {
  return (
    <div
      className="portal-table-wrap"
      tabIndex={0}
      role="region"
      aria-label={headings.join(", ")}
    >
      <table>
        <thead>
          <tr>
            {headings.map((h) => (
              <th scope="col" key={h}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
function Card({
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
function AssessmentTable({
  records,
  t,
  language,
}: {
  records: LearningRecord[];
  t: Translate;
  language: string;
}) {
  return records.length ? (
    <Table
      headings={[
        t("Date"),
        t("Class / topic"),
        t("Subject / skill"),
        t("Score"),
        t("Percentage"),
        t("Feedback"),
      ]}
    >
      {records.map((r) => (
        <tr key={r.id}>
          <td>{date(r.date, language)}</td>
          <td>
            <strong>{r.title || "—"}</strong>
          </td>
          <td>{t(assessmentGroup(r))}</td>
          <td>
            {percentage(r) === null
              ? t("Not yet assessed")
              : `${r.score} / ${r.maximum}`}
          </td>
          <td>{pct(percentage(r), t)}</td>
          <td>{r.feedback || "—"}</td>
        </tr>
      ))}
    </Table>
  ) : (
    <Empty t={t} />
  );
}
function Attendance({
  records,
  t,
  language,
}: {
  records: LearningRecord[];
  t: Translate;
  language: string;
}) {
  const [month, setMonth] = useState("");
  const list = records.filter(
    (r) => r.kind === "attendance" && (!month || r.date.startsWith(month)),
  );
  const summary = attendanceSummary(list);
  return (
    <>
      <div className="portal-filter">
        <label>
          {t("Month")}
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          />
        </label>
        <button onClick={() => setMonth("")} className="portal-secondary">
          {t("All dates")}
        </button>
        <p>
          {t(
            "Excused sessions are excluded. Present and late sessions count as attended.",
          )}
        </p>
      </div>
      <div className="attendance-counts">
        {(["present", "late", "absent", "excused"] as const).map((status) => (
          <div key={status}>
            <span className={`status ${status}`}>{t(status)}</span>
            <strong>{summary[status]}</strong>
          </div>
        ))}
        <div>
          <span>{t("Attendance")}</span>
          <strong>
            {summary.rate === null ? "—" : `${Math.round(summary.rate)}%`}
          </strong>
          <small>
            {summary.denominator} {t("Eligible sessions")}
          </small>
        </div>
      </div>
      <Card title={t("Attendance history")}>
        {list.length ? (
          <>
            <p className="portal-caption">
              {month || t("All dates")} · {summary.present + summary.late} /{" "}
              {summary.denominator} · {t("Eligible sessions")}
            </p>
            <Table headings={[t("Date"), t("Class / topic"), t("Status")]}>
              {list.map((r) => (
                <tr key={r.id}>
                  <td>{date(r.date, language)}</td>
                  <td>{r.title || "—"}</td>
                  <td>
                    <span className={`status ${r.status}`}>{t(r.status)}</span>
                  </td>
                </tr>
              ))}
            </Table>
          </>
        ) : (
          <p className="portal-empty">
            {t("No attendance recorded for this period.")}
          </p>
        )}
      </Card>
    </>
  );
}
function Growth({
  records,
  t,
  language,
}: {
  records: LearningRecord[];
  t: Translate;
  language: string;
}) {
  const assessments = records.filter((r) => r.kind === "assessment");
  const groups = [...new Set(assessments.map(assessmentGroup))];
  const [selected, setSelected] = useState("");
  const group = groups.includes(selected) ? selected : groups[0] || "";
  const filtered = assessments.filter((r) => assessmentGroup(r) === group);
  const scored = filtered.filter((r) => percentage(r) !== null);
  const trend = [...scored]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-12);
  const average = scored.length
    ? scored.reduce((sum, r) => sum + percentage(r)!, 0) / scored.length
    : null;
  const id = useId();
  const milestones = records.filter((r) => r.kind === "milestone");
  return (
    <>
      <div className="portal-filter">
        <label>
          {t("Subject / skill")}
          <select
            value={group}
            onChange={(e) => setSelected(e.target.value)}
            disabled={!groups.length}
          >
            {groups.length ? (
              groups.map((g) => (
                <option key={g} value={g}>
                  {t(g)}
                </option>
              ))
            ) : (
              <option value="">{t("Not yet assessed")}</option>
            )}
          </select>
        </label>
        <p>
          {t(
            "Scores are grouped by subject or chess skill; different groups are not combined.",
          )}
        </p>
      </div>
      <Card
        title={t("Score history")}
        action={
          <span className="portal-caption">
            {t("Assessment average")}: <strong>{pct(average, t)}</strong>
          </span>
        }
      >
        {trend.length ? (
          <>
            <svg
              className="progress-chart"
              viewBox="0 0 660 225"
              role="img"
              aria-labelledby={id}
            >
              <title id={id}>
                {t("Score history")} — {t(group)}:{" "}
                {trend
                  .map(
                    (r) => `${date(r.date, language)} ${pct(percentage(r), t)}`,
                  )
                  .join(", ")}
              </title>
              {[0, 25, 50, 75, 100].map((n) => (
                <g key={n}>
                  <line
                    x1="40"
                    y1={190 - n * 1.6}
                    x2="630"
                    y2={190 - n * 1.6}
                    stroke="#e1e6df"
                  />
                  <text x="8" y={194 - n * 1.6} fill="#6a746b" fontSize="12">
                    {n}
                  </text>
                </g>
              ))}
              <polyline
                fill="none"
                stroke="#9c7731"
                strokeWidth="3"
                points={trend
                  .map(
                    (r, i) =>
                      `${trend.length === 1 ? 335 : 55 + (i * 560) / (trend.length - 1)},${190 - percentage(r)! * 1.6}`,
                  )
                  .join(" ")}
              />
              {trend.map((r, i) => (
                <circle
                  key={r.id}
                  cx={
                    trend.length === 1
                      ? 335
                      : 55 + (i * 560) / (trend.length - 1)
                  }
                  cy={190 - percentage(r)! * 1.6}
                  r="5"
                  fill="#9c7731"
                />
              ))}
              <text x="40" y="218" fontSize="12" fill="#6a746b">
                {date(trend[0].date, language)}
              </text>
              <text
                x="630"
                y="218"
                textAnchor="end"
                fontSize="12"
                fill="#6a746b"
              >
                {date(trend[trend.length - 1].date, language)}
              </text>
            </svg>
            <AssessmentTable
              records={[...filtered].sort((a, b) =>
                b.date.localeCompare(a.date),
              )}
              t={t}
              language={language}
            />
          </>
        ) : (
          <Empty t={t} />
        )}
      </Card>
      <Card title={t("Milestones & next goals")}>
        {milestones.length ? (
          <div className="milestone-list">
            {milestones.map((r) => (
              <article key={r.id}>
                <span className="milestone-mark" aria-hidden="true">
                  ◇
                </span>
                <div>
                  <p className="portal-caption">
                    {date(r.date, language)} · {r.skill || r.subject}
                  </p>
                  <h3>{r.title}</h3>
                  {r.status && <span className="status">{t(r.status)}</span>}
                  {r.feedback && (
                    <p>
                      <strong>{t("Teacher feedback")}: </strong>
                      {r.feedback}
                    </p>
                  )}
                  {r.goals && (
                    <p>
                      <strong>{t("Next goals")}: </strong>
                      {r.goals}
                    </p>
                  )}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <Empty t={t} />
        )}
      </Card>
    </>
  );
}
function RecordCards({
  records,
  t,
  language,
  download,
}: {
  records: LearningRecord[];
  t: Translate;
  language: string;
  download: (r: LearningRecord) => void;
}) {
  return records.length ? (
    <div className="resource-grid">
      {records.map((r) => (
        <article className="resource-card" key={r.id}>
          <p className="portal-caption">
            {date(r.date, language)}
            {r.period ? ` · ${r.period}` : ""}
          </p>
          <h3>{r.title || r.subject || t("Resources")}</h3>
          {r.subject && <p>{r.subject}</p>}
          {r.time && (
            <p>
              {r.time}
              {r.teacher ? ` · ${r.teacher}` : ""}
            </p>
          )}
          {r.dueDate && (
            <p>
              {t("Due")}: {date(r.dueDate, language)}
            </p>
          )}
          {r.status && <span className="status">{t(r.status)}</span>}
          {r.feedback && <p>{r.feedback}</p>}
          {r.goals && (
            <p>
              <strong>{t("Next goals")}: </strong>
              {r.goals}
            </p>
          )}
          {r.updatedAt && (
            <p className="portal-caption">
              {t("Last updated")}: {date(r.updatedAt, language)}
            </p>
          )}
          {r.hasFile && (
            <button className="portal-secondary" onClick={() => download(r)}>
              {t("Download")}
            </button>
          )}
        </article>
      ))}
    </div>
  ) : (
    <Empty t={t} />
  );
}
function PasswordSettings({
  user,
  t,
  onChanged,
}: {
  user: User;
  t: Translate;
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  async function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const password = String(data.get("newPassword"));
    if (password !== data.get("confirm")) {
      setMessage("Passwords do not match.");
      return;
    }
    if (!user.email) return;
    setBusy(true);
    setMessage("");
    try {
      await reauthenticateWithCredential(
        user,
        EmailAuthProvider.credential(
          user.email,
          String(data.get("currentPassword")),
        ),
      );
      await updatePassword(user, password);
      await signOut(firebase().auth);
      onChanged();
    } catch {
      setMessage(
        "Unable to change password. Check your current password and try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card title={t("Account security")}>
      <p className="portal-caption">
        {t("Your email")}: {user.email}
      </p>
      <form className="password-settings" onSubmit={submit}>
        <h3>{t("Change password")}</h3>
        <label>
          {t("Current password")}
          <input
            name="currentPassword"
            type="password"
            autoComplete="current-password"
            required
          />
        </label>
        <label>
          {t("New password")}
          <input
            name="newPassword"
            type="password"
            autoComplete="new-password"
            minLength={12}
            required
          />
        </label>
        <p className="portal-caption">
          {t("Use at least 12 characters for your new password.")}
        </p>
        <label>
          {t("Confirm new password")}
          <input
            name="confirm"
            type="password"
            autoComplete="new-password"
            minLength={12}
            required
          />
        </label>
        <button className="portal-primary" disabled={busy}>
          {t(busy ? "Updating…" : "Update password")}
        </button>
        {message && (
          <p className="portal-notice" role="alert">
            {t(message)}
          </p>
        )}
      </form>
      <p className="portal-caption">
        {t("Only the academy owner can change student records.")}{" "}
        <Link href="/contact">{t("Request a correction")}</Link>
      </p>
    </Card>
  );
}
function PrivatePhoto({ user, student }: { user: User; student: Student }) {
  const [photo, setPhoto] = useState<{ id: string; url: string } | null>(null);
  useEffect(() => {
    if (!student.hasPhoto) return;
    const controller = new AbortController();
    let url = "";
    authorizedFetch(
      user,
      `/api/portal/students/${encodeURIComponent(student.id)}/files/photo`,
      controller.signal,
    )
      .then((r) => r.blob())
      .then((blob) => {
        if (controller.signal.aborted) return;
        url = URL.createObjectURL(blob);
        setPhoto({ id: student.id, url });
      })
      .catch(() => {});
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [user, student.id, student.hasPhoto]);
  return photo?.id === student.id ? (
    <Image
      unoptimized
      width={66}
      height={66}
      className="student-avatar"
      src={photo.url}
      alt=""
    />
  ) : (
    <span className="student-avatar initials" aria-hidden="true">
      {student.name
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0])
        .join("") || "D4"}
    </span>
  );
}
export function StudentPortal() {
  const router = useRouter();
  const { user, owner, ready } = useAccount();
  const { language, setLanguage, t } = useLanguage();
  const [tab, setTab] = useState<Tab>("Overview"),
    [studentId, setStudentId] = useState(""),
    [enrolmentId, setEnrolmentId] = useState(""),
    [refresh, setRefresh] = useState(0),
    [notice, setNotice] = useState("");
  const [profiles, setProfiles] = useState<{
    key: string;
    students: Student[];
    error: string;
  } | null>(null);
  const [response, setResponse] = useState<{
    key: string;
    data: DashboardData | null;
    error: string;
  } | null>(null);
  const profileKey = `${user?.uid || ""}:${refresh}`;
  const students = profiles?.key === profileKey ? profiles.students : [];
  const student = students.find((s) => s.id === studentId) || students[0];
  const enrolment =
    student?.enrolments.find((e) => e.id === enrolmentId) ||
    student?.enrolments[0];
  const recordKey = `${profileKey}:${student?.id || ""}:${enrolment?.id || ""}`;
  const data = response?.key === recordKey ? response.data : null;
  const error =
    (profiles?.key === profileKey ? profiles.error : "") ||
    (response?.key === recordKey ? response.error : "");
  useEffect(() => {
    if (ready && configured && !user) router.replace("/login");
  }, [ready, user, router]);
  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    authorizedFetch(user, "/api/portal", controller.signal)
      .then((r) => r.json())
      .then((result) => {
        if (!controller.signal.aborted)
          setProfiles({
            key: profileKey,
            students: result.students,
            error: "",
          });
      })
      .catch((err) => {
        if (!controller.signal.aborted)
          setProfiles({ key: profileKey, students: [], error: err.message });
      });
    return () => controller.abort();
  }, [user, profileKey]);
  useEffect(() => {
    if (!user || !student || !enrolment) return;
    const controller = new AbortController();
    authorizedFetch(
      user,
      `/api/portal/students/${encodeURIComponent(student.id)}?enrolment=${encodeURIComponent(enrolment.id)}`,
      controller.signal,
    )
      .then((r) => r.json())
      .then((result) => {
        if (!controller.signal.aborted)
          setResponse({ key: recordKey, data: result, error: "" });
      })
      .catch((err) => {
        if (!controller.signal.aborted)
          setResponse({ key: recordKey, data: null, error: err.message });
      });
    return () => controller.abort();
  }, [user, student, enrolment, recordKey]);
  async function download(record: LearningRecord) {
    if (!user || !student || !enrolment) return;
    setNotice(t("Downloading…"));
    try {
      const res = await authorizedFetch(
        user,
        `/api/portal/students/${encodeURIComponent(student.id)}/files/${encodeURIComponent(record.id)}?enrolment=${encodeURIComponent(enrolment.id)}`,
      );
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download =
        res.headers
          .get("content-disposition")
          ?.match(/filename="([^"]+)"/)?.[1] || "d4-report.pdf";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice("");
    } catch (err) {
      setNotice(
        err instanceof Error
          ? err.message
          : "Download failed. Please try again.",
      );
    }
  }
  async function logout() {
    try {
      await signOut(firebase().auth);
      router.replace("/login");
    } catch {
      setNotice("Unable to log out. Please try again.");
    }
  }
  const assessments =
    data?.records.filter((r) => r.kind === "assessment") || [];
  const summary = attendanceSummary(data?.records || []);
  const latest = assessments[0];
  const announcement = data?.records.find((r) => r.kind === "announcement");
  const upcoming = data?.records
    .filter(
      (r) =>
        r.kind === "lesson" &&
        r.date.slice(0, 10) >=
          new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Colombo" }),
    )
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  return (
    <div className="portal-app">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <aside className="portal-sidebar">
        <Link className="portal-brand" href="/">
          <BrandLogo variant="sidebar" />
          <small>STUDENT PORTAL</small>
        </Link>
        <p className="sidebar-label">{t("Your learning journey")}</p>
        <nav aria-label={t("Student portal")}>
          {tabs
            .filter(
              (item) =>
                item !== "Tournaments" || enrolment?.division === "chess",
            )
            .map((item, i) => (
              <button
                key={item}
                className={tab === item ? "active" : ""}
                aria-current={tab === item ? "page" : undefined}
                onClick={() => {
                  setTab(item);
                  setNotice("");
                }}
              >
                <span className="nav-symbol" aria-hidden="true">
                  {["◫", "▦", "▤", "◇", "▱", "▧", "♞", "⚙"][i]}
                </span>
                {t(item)}
              </button>
            ))}
        </nav>
        <div className="sidebar-bottom">
          <p>{t("Read-only access")}</p>
          <Link href="/contact">{t("Request a correction")}</Link>
          <Link href="/">{t("Back to website")}</Link>
          {owner && <Link href="/admin">{t("Owner workspace")}</Link>}
          <button onClick={logout}>{t("Log out")}</button>
        </div>
      </aside>
      <div className="portal-workspace">
        <div className="portal-topbar">
          <span>D4 / {t("Student portal")}</span>
          <div>
            <select
              aria-label="Language / භාෂාව"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              <option value="en">English</option>
              <option value="si">සිංහල</option>
            </select>
            <span className="account-email">{user?.email}</span>
            <button className="portal-secondary mobile-logout" onClick={logout}>
              {t("Log out")}
            </button>
          </div>
        </div>
        <main id="main" className="portal-main">
          <div className="portal-page-heading">
            <div>
              <p className="portal-kicker">{t("Private student profile")}</p>
              <h1>{t(tab === "Overview" ? "Your learning journey" : tab)}</h1>
              <p>{t("Only the academy owner can change student records.")}</p>
            </div>
            <button
              className="portal-secondary"
              onClick={() => setRefresh((v) => v + 1)}
            >
              {t("Refresh")}
            </button>
          </div>
          {!configured ? (
            <p className="portal-notice">
              {t("Firebase is not configured yet.")}
            </p>
          ) : !ready || !user ? (
            <p className="portal-loading" role="status">
              {t("Loading your records…")}
            </p>
          ) : tab === "Account" ? (
            <PasswordSettings
              user={user}
              t={t}
              onChanged={() => router.replace("/login")}
            />
          ) : error ? (
            <div className="portal-notice" role="alert">
              <p>{t(error)}</p>
              <button
                className="portal-secondary"
                onClick={() => setRefresh((v) => v + 1)}
              >
                {t("Try again")}
              </button>
            </div>
          ) : profiles?.key !== profileKey ? (
            <p className="portal-loading" role="status">
              {t("Loading your records…")}
            </p>
          ) : !students.length ? (
            <Card title={t("No linked student profiles")}>
              <p>
                {t(
                  "Contact the academy to verify your guardian account and link your child.",
                )}
              </p>
              <Link className="portal-primary" href="/contact">
                {t("Request a correction")}
              </Link>
            </Card>
          ) : (
            <>
              <div className="portal-selectors">
                <label>
                  {t("Student")}
                  <select
                    value={student?.id || ""}
                    onChange={(e) => {
                      setStudentId(e.target.value);
                      setEnrolmentId("");
                      setNotice("");
                      setTab("Overview");
                    }}
                  >
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} · {s.studentId}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {t("Division")}
                  <select
                    value={enrolment?.id || ""}
                    disabled={!student?.enrolments.length}
                    onChange={(e) => {
                      setEnrolmentId(e.target.value);
                      setNotice("");
                      setTab("Overview");
                    }}
                  >
                    {student?.enrolments.length ? (
                      student.enrolments.map((e) => (
                        <option key={e.id} value={e.id}>
                          {t(
                            e.division === "chess"
                              ? "Chess Academy"
                              : "Education Center",
                          )}
                          {e.level ? ` · ${e.level}` : ""}
                        </option>
                      ))
                    ) : (
                      <option value="">{t("No active enrolments")}</option>
                    )}
                  </select>
                </label>
              </div>
              {student && (
                <div className="student-profile">
                  <PrivatePhoto user={user} student={student} />
                  <div className="student-name">
                    <span className="portal-kicker">
                      {t(
                        enrolment?.division === "chess"
                          ? "Chess Academy"
                          : "Education Center",
                      )}
                    </span>
                    <h2>{student.name}</h2>
                    <p>
                      {t("Student ID")}: {student.studentId}
                    </p>
                  </div>
                  <dl>
                    <div>
                      <dt>{t("Grade / level")}</dt>
                      <dd>
                        {enrolment?.level || student.grade || t("Not assigned")}
                      </dd>
                    </div>
                    <div>
                      <dt>{t("Class group")}</dt>
                      <dd>{enrolment?.classGroup || t("Not assigned")}</dd>
                    </div>
                    <div>
                      <dt>{t("Enrolled")}</dt>
                      <dd>{date(enrolment?.enrolmentDate || "", language)}</dd>
                    </div>
                  </dl>
                </div>
              )}
              {!enrolment ? (
                <Card title={t("No active enrolments")}>
                  <p>
                    {t(
                      "Contact the academy to verify your guardian account and link your child.",
                    )}
                  </p>
                </Card>
              ) : !data ? (
                <p className="portal-loading" role="status">
                  {t("Loading your records…")}
                </p>
              ) : (
                <>
                  {tab === "Overview" && (
                    <>
                      <div className="portal-stats">
                        {[
                          [
                            "Attendance",
                            summary.rate === null
                              ? "—"
                              : `${Math.round(summary.rate)}%`,
                            `${summary.present + summary.late} / ${summary.denominator} · ${t("All dates")}`,
                          ],
                          [
                            "Latest assessment",
                            latest
                              ? pct(percentage(latest), t)
                              : t("Not yet assessed"),
                            latest?.title || t("For this enrolment"),
                          ],
                          [
                            "Published reports",
                            String(
                              data.records.filter((r) => r.kind === "report")
                                .length,
                            ),
                            t("Monthly & term reports"),
                          ],
                          [
                            "Learning milestones",
                            String(
                              data.records.filter((r) => r.kind === "milestone")
                                .length,
                            ),
                            t("For this enrolment"),
                          ],
                        ].map(([label, value, caption]) => (
                          <div className="portal-stat" key={label}>
                            <p>{t(label)}</p>
                            <strong>{value}</strong>
                            <span>{caption}</span>
                          </div>
                        ))}
                      </div>
                      <div className="portal-overview-grid">
                        <Card
                          title={t("Recent assessments")}
                          action={
                            <button
                              className="portal-link"
                              onClick={() => setTab("Assessments")}
                            >
                              {t("View all")}
                            </button>
                          }
                        >
                          <AssessmentTable
                            records={assessments.slice(0, 4)}
                            t={t}
                            language={language}
                          />
                        </Card>
                        <div>
                          <Card title={t("Latest announcement")}>
                            {announcement ? (
                              <div className="announcement">
                                <p className="portal-caption">
                                  {date(announcement.date, language)}
                                </p>
                                <h3>{announcement.title}</h3>
                                <p>{announcement.feedback}</p>
                              </div>
                            ) : (
                              <Empty t={t} />
                            )}
                          </Card>
                          <Card title={t("Next lesson")}>
                            {upcoming ? (
                              <div className="announcement">
                                <h3>{upcoming.title}</h3>
                                <p>
                                  {date(upcoming.date, language)} ·{" "}
                                  {upcoming.time}
                                </p>
                                <p>{upcoming.teacher}</p>
                              </div>
                            ) : (
                              <Empty t={t} />
                            )}
                          </Card>
                        </div>
                      </div>
                    </>
                  )}
                  {tab === "Attendance" && (
                    <Attendance
                      key={recordKey}
                      records={data.records}
                      t={t}
                      language={language}
                    />
                  )}
                  {tab === "Assessments" && (
                    <Assessments
                      key={recordKey}
                      records={assessments}
                      t={t}
                      language={language}
                    />
                  )}
                  {tab === "Growth" && (
                    <Growth
                      key={recordKey}
                      records={data.records}
                      t={t}
                      language={language}
                    />
                  )}
                  {tab === "Resources" && (
                    <>
                      {[
                        ["Timetable & upcoming lessons", "lesson"],
                        ["Homework", "homework"],
                        ["Downloads", "resource"],
                      ].map(([title, kind]) => (
                        <Card key={kind} title={t(title)}>
                          <RecordCards
                            records={data.records
                              .filter((r) => r.kind === kind)
                              .sort((a, b) =>
                                kind === "lesson"
                                  ? a.date.localeCompare(b.date)
                                  : b.date.localeCompare(a.date),
                              )}
                            t={t}
                            language={language}
                            download={download}
                          />
                        </Card>
                      ))}
                    </>
                  )}
                  {tab === "Reports" && (
                    <>
                      {[
                        ["Monthly & term reports", "report"],
                        ["Certificates", "certificate"],
                      ].map(([title, kind]) => (
                        <Card key={kind} title={t(title)}>
                          <RecordCards
                            records={data.records.filter(
                              (r) => r.kind === kind,
                            )}
                            t={t}
                            language={language}
                            download={download}
                          />
                        </Card>
                      ))}
                    </>
                  )}
                  {tab === "Tournaments" && enrolment.division === "chess" && (
                    <Card title={t("Tournaments")}>
                      {data.records.some((r) => r.kind === "tournament") ? (
                        <Table
                          headings={[
                            t("Date"),
                            t("Tournaments"),
                            t("Category"),
                            t("Rounds"),
                            t("Score"),
                            t("Placing"),
                            t("Verified rating"),
                          ]}
                        >
                          {data.records
                            .filter((r) => r.kind === "tournament")
                            .map((r) => (
                              <tr key={r.id}>
                                <td>{date(r.date, language)}</td>
                                <td>
                                  {r.title}
                                  {r.hasFile && (
                                    <button
                                      className="portal-link"
                                      onClick={() => download(r)}
                                    >
                                      {t("Download")}
                                    </button>
                                  )}
                                </td>
                                <td>{r.category || "—"}</td>
                                <td>{r.rounds || "—"}</td>
                                <td>{r.score ?? "—"}</td>
                                <td>{r.placing || "—"}</td>
                                <td>{r.rating || "—"}</td>
                              </tr>
                            ))}
                        </Table>
                      ) : (
                        <Empty t={t} />
                      )}
                    </Card>
                  )}
                </>
              )}
            </>
          )}
          {notice && (
            <p className="portal-notice" role="status">
              {notice}
            </p>
          )}
        </main>
        <div className="portal-footer">
          D4 Chess Academy & Education Center · {t("Read-only access")}
        </div>
      </div>
    </div>
  );
}
function Assessments({
  records,
  t,
  language,
}: {
  records: LearningRecord[];
  t: Translate;
  language: string;
}) {
  const [group, setGroup] = useState("");
  const groups = [...new Set(records.map(assessmentGroup))];
  return (
    <>
      <div className="portal-filter">
        <label>
          {t("Subject / skill")}
          <select value={group} onChange={(e) => setGroup(e.target.value)}>
            <option value="">{t("All subjects / skills")}</option>
            {groups.map((g) => (
              <option key={g} value={g}>
                {t(g)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <Card title={t("Assessment history")}>
        <AssessmentTable
          records={records.filter(
            (r) => !group || assessmentGroup(r) === group,
          )}
          t={t}
          language={language}
        />
      </Card>
    </>
  );
}
