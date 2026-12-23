"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import { useRouter } from "next/navigation";
import {
  browserSessionPersistence,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  getMultiFactorResolver,
  TotpMultiFactorGenerator,
  MultiFactorResolver,
  MultiFactorError,
} from "firebase/auth";
import { configured, firebase } from "@/lib/firebase";
import { useLanguage } from "@/lib/portal-language";
import { useAccount } from "@/components/portal-auth";
export function StudentLogin() {
  const router = useRouter();
  const { user, owner, ready } = useAccount();
  const { language, setLanguage, t } = useLanguage();
  const [resolver, setResolver] = useState<MultiFactorResolver | null>(null);
  const [reset, setReset] = useState(false),
    [show, setShow] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  useEffect(() => {
    if (ready && user) router.replace(owner ? "/admin" : "/portal");
  }, [ready, user, owner, router]);
  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email")).trim();
    try {
      if (resolver) {
        const factor = resolver.hints.find(
          (h) => h.factorId === TotpMultiFactorGenerator.FACTOR_ID,
        );
        if (!factor) throw new Error("Unsupported second factor");
        await resolver.resolveSignIn(
          TotpMultiFactorGenerator.assertionForSignIn(
            factor.uid,
            String(data.get("code")),
          ),
        );
        setResolver(null);
      } else if (reset) {
        await sendPasswordResetEmail(firebase().auth, email);
        setMessage(
          "If an account exists, password reset instructions will be sent to that email.",
        );
      } else {
        await setPersistence(firebase().auth, browserSessionPersistence);
        await signInWithEmailAndPassword(
          firebase().auth,
          email,
          String(data.get("password")),
        );
      }
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code === "auth/multi-factor-auth-required") {
        setResolver(
          getMultiFactorResolver(firebase().auth, error as MultiFactorError),
        );
        return;
      }
      if (resolver) {
        setMessage("Invalid or expired authenticator code. Please try again.");
        return;
      }
      setMessage(
        reset &&
          ["auth/user-not-found", "auth/invalid-email"].includes(code || "")
          ? "If an account exists, password reset instructions will be sent to that email."
          : reset
            ? "Unable to send reset instructions. Please try again later."
            : "Could not sign in. Check your details and try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <main id="main" className="student-login">
      <aside className="login-story">
        <Link href="/" className="portal-brand">
          <BrandLogo variant="login" />
        </Link>
        <div>
          <p className="eyebrow">{t("Student portal")}</p>
          <h1>{t("Your records, together.")}</h1>
          <p>{t("A clearer picture of every step forward.")}</p>
          <div className="login-knight" aria-hidden="true">
            ♞
          </div>
        </div>
        <p>
          {t(
            "Attendance, assessments, feedback and resources in one private space.",
          )}
        </p>
      </aside>
      <div className="login-content">
        <div className="login-top">
          <Link href="/">{t("Back to website")}</Link>
          <select
            aria-label="Language / භාෂාව"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            <option value="en">English</option>
            <option value="si">සිංහල</option>
          </select>
        </div>
        <div className="login-box">
          <span className="login-badge">
            D4 / {t("Student & parent login")}
          </span>
          <h2>
            {t(
              resolver
                ? "Verify your sign-in"
                : reset
                  ? "Reset password"
                  : "Welcome back.",
            )}
          </h2>
          <p>
            {t(
              "Use the account email provided by the academy as your login username.",
            )}
          </p>
          {!configured ? (
            <div className="portal-notice">
              {t("Firebase is not configured yet.")}
            </div>
          ) : !ready || user ? (
            <p role="status">{t("Loading your records…")}</p>
          ) : (
            <form onSubmit={submit}>
              {!resolver && (
                <label>
                  {t("Email")}
                  <input
                    name="email"
                    type="email"
                    autoComplete="username"
                    required
                    maxLength={254}
                    placeholder="you@example.com"
                  />
                </label>
              )}
              {resolver && (
                <label>
                  Authenticator code
                  <input
                    name="code"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    autoComplete="one-time-code"
                    required
                    autoFocus
                  />
                </label>
              )}
              {!reset && !resolver && (
                <label>
                  {t("Password")}
                  <div className="password">
                    <input
                      name="password"
                      type={show ? "text" : "password"}
                      autoComplete="current-password"
                      required
                    />
                    <button
                      type="button"
                      aria-pressed={show}
                      onClick={() => setShow(!show)}
                    >
                      {t(show ? "Hide" : "Show")}
                    </button>
                  </div>
                </label>
              )}
              <button type="submit" className="portal-primary" disabled={busy}>
                {t(
                  busy
                    ? "Signing in…"
                    : resolver
                      ? "Verify and sign in"
                      : reset
                        ? "Send reset instructions"
                        : "Sign in",
                )}
              </button>
              <button
                className="portal-link"
                type="button"
                disabled={busy}
                onClick={() => {
                  if (resolver) {
                    setResolver(null);
                    setMessage("");
                    return;
                  }
                  setReset(!reset);
                  setMessage("");
                }}
              >
                {t(reset || resolver ? "Back to sign in" : "Forgot password?")}
              </button>
              {message && (
                <p className="portal-notice" role="status">
                  {t(message)}
                </p>
              )}
            </form>
          )}
          <div className="login-help">
            <p>
              {t(
                "Accounts are created by the academy after admission. Parents use their own verified linked accounts.",
              )}
            </p>
            <Link href="/join">{t("Enquire about admission")}</Link>
          </div>
        </div>
        <p className="login-bottom">D4 Chess Academy & Education Center</p>
      </div>
    </main>
  );
}
