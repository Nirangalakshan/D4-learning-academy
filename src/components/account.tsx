"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  User,
} from "firebase/auth";
import {
  collection,
  getDocs,
  query,
  where,
  updateDoc,
  doc,
} from "firebase/firestore";
import { firebase, configured } from "@/lib/firebase";
type Row = { id: string; [key: string]: unknown };
export function Account({ mode }: { mode: "login" | "portal" | "admin" }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null),
    [ready, setReady] = useState(!configured),
    [owner, setOwner] = useState(false),
    [message, setMessage] = useState(""),
    [show, setShow] = useState(false),
    [busy, setBusy] = useState(false),
    [rows, setRows] = useState<Row[]>([]);
  useEffect(() => {
    if (!configured) return;
    return onAuthStateChanged(firebase().auth, async (current) => {
      setUser(current);
      setMessage("");
      setRows([]);
      try {
        const claims = current ? await current.getIdTokenResult() : null;
        if (firebase().auth.currentUser?.uid !== current?.uid) return;
        const isOwner = claims?.claims.owner === true;
        setOwner(isOwner);
        if (current && mode !== "login") {
          if (mode === "admin" && !isOwner) {
            setMessage("This area is available only to the academy owner.");
            return;
          }
          const db = firebase().db;
          const source =
            mode === "admin"
              ? query(collection(db, "applications"))
              : query(
                  collection(db, "students"),
                  where("viewerUids", "array-contains", current.uid),
                );
          const result = await getDocs(source);
          if (firebase().auth.currentUser?.uid === current.uid)
            setRows(result.docs.map((d) => ({ id: d.id, ...d.data() })));
        }
      } catch {
        setMessage(
          "We could not load your records. Please contact the academy.",
        );
      } finally {
        setReady(true);
      }
    });
  }, [mode]);
  async function login(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    const data = new FormData(e.currentTarget);
    try {
      const result = await signInWithEmailAndPassword(
        firebase().auth,
        String(data.get("email")),
        String(data.get("password")),
      );
      const token = await result.user.getIdTokenResult();
      router.push(token.claims.owner === true ? "/admin" : "/portal");
    } catch {
      setMessage("Unable to sign in. Check your details and try again.");
    } finally {
      setBusy(false);
    }
  }
  async function reset(e: React.MouseEvent<HTMLButtonElement>) {
    const input = e.currentTarget.form?.querySelector<HTMLInputElement>(
      'input[name="email"]',
    );
    if (!input?.value || !input.validity.valid) {
      setMessage("Enter your account email first.");
      return;
    }
    setBusy(true);
    try {
      await sendPasswordResetEmail(firebase().auth, input.value);
    } catch {
    } finally {
      setMessage(
        "If an account exists for this email, reset instructions will be sent.",
      );
      setBusy(false);
    }
  }
  async function status(id: string, value: string) {
    setBusy(true);
    try {
      await updateDoc(doc(firebase().db, "applications", id), {
        status: value,
      });
      setRows((old) =>
        old.map((r) => (r.id === id ? { ...r, status: value } : r)),
      );
      setMessage("Application status updated.");
    } catch {
      setMessage("Unable to update application status.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="inner">
      <p className="eyebrow">
        {mode === "admin" ? "OWNER WORKSPACE" : "YOUR D4 SPACE"}
      </p>
      <h1>
        {mode === "login"
          ? "Welcome back."
          : mode === "admin"
            ? "Admission enquiries."
            : "Your learning journey."}
      </h1>
      <p className="lead">
        {mode === "login"
          ? "Sign in with the email and password for your academy-created account."
          : "Private records are available only to authorized accounts."}
      </p>
      {!configured ? (
        <p className="notice">
          The portal is awaiting Firebase configuration. No student records are
          connected.
        </p>
      ) : !ready ? (
        <p role="status">Loading your account…</p>
      ) : mode === "login" || !user ? (
        <form className="panel login" onSubmit={login}>
          <label>
            Email
            <input name="email" type="email" required autoComplete="username" />
          </label>
          <label>
            Password
            <div className="password">
              <input
                name="password"
                type={show ? "text" : "password"}
                required
                autoComplete="current-password"
              />
              <button
                type="button"
                aria-pressed={show}
                onClick={() => setShow(!show)}
              >
                {show ? "Hide" : "Show"}
              </button>
            </div>
          </label>
          <button className="button" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
          <button
            type="button"
            className="plain"
            onClick={reset}
            disabled={busy}
          >
            Forgot password?
          </button>
          <p>
            New to D4? <Link href="/join">Enquire about admission</Link>.
            Accounts are created after acceptance.
          </p>
        </form>
      ) : (
        <>
          <div className="account-bar">
            <span>{user.email}</span>
            <div>
              {owner && (
                <Link href={mode === "admin" ? "/portal" : "/admin"}>
                  {mode === "admin" ? "Student portal" : "Owner workspace"}
                </Link>
              )}
              <button
                className="button outline"
                onClick={async () => {
                  await signOut(firebase().auth);
                  router.push("/login");
                }}
              >
                Log out
              </button>
            </div>
          </div>
          {mode === "admin" && !owner ? null : rows.length === 0 ? (
            <div className="panel">
              <h2>
                {mode === "admin"
                  ? "No enquiries yet."
                  : "No linked student profiles yet."}
              </h2>
              <p>
                {mode === "admin"
                  ? "Saved admission enquiries will appear here."
                  : "Contact the academy to verify and link your student profile."}
              </p>
            </div>
          ) : (
            <div className="record-grid">
              {rows.map((row) => (
                <article className="panel" key={row.id}>
                  <p className="eyebrow">
                    {String(row.division || "STUDENT PROFILE")}
                  </p>
                  <h2>{String(row.name || "Student")}</h2>
                  {mode === "admin" ? (
                    <>
                      <p>Reference: {String(row.reference)}</p>
                      <p>Guardian: {String(row.guardian)}</p>
                      <p>Phone: {String(row.phone)}</p>
                      <p>Email: {String(row.email || "Not provided")}</p>
                      <p>Interest: {String(row.interest)}</p>
                      <label>
                        Status
                        <select
                          value={String(row.status)}
                          disabled={busy}
                          onChange={(e) => status(row.id, e.target.value)}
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
                      </label>
                      <p className="muted">
                        Changing status does not create an account or enrolment.
                      </p>
                    </>
                  ) : (
                    <>
                      <p>Student ID: {String(row.studentId || row.id)}</p>
                      <p>
                        Grade / level: {String(row.level || "Not assigned")}
                      </p>
                      <p>
                        Detailed progress displays are pending implementation.
                      </p>
                    </>
                  )}
                </article>
              ))}
            </div>
          )}
        </>
      )}
      {message && (
        <p className="notice" role="status">
          {message}
        </p>
      )}
    </section>
  );
}
