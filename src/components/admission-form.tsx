"use client";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import Link from "next/link";
import { applicationToken, configured } from "@/lib/firebase";
const fields = [
  ["name", "Student full name", "text"],
  ["dob", "Date of birth", "date"],
  ["school", "School (or not enrolled)", "text"],
  ["grade", "Current grade (or other)", "text"],
  ["guardian", "Guardian name", "text"],
  ["relationship", "Relationship to student", "text"],
  ["phone", "Contact number", "tel"],
  ["email", "Email (optional)", "email"],
  ["town", "Town", "text"],
  ["interest", "Preferred class / subject / chess experience", "text"],
  ["preferredTime", "Preferred time (optional)", "text"],
];
export function AdmissionForm() {
  const search = useSearchParams();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [reference, setReference] = useState("");
  async function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const data = new FormData(e.currentTarget);
    try {
      const token = await applicationToken();
      const res = await fetch("/api/admissions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Firebase-AppCheck": token,
        },
        body: JSON.stringify({
          ...Object.fromEntries(data),
          consent: data.get("consent") === "on",
        }),
      });
      const result = await res.json();
      if (!res.ok)
        throw new Error(result.error || "Unable to save application.");
      setReference(result.reference);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to send application.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (reference)
    return (
      <div className="panel" role="status">
        <h2>Thank you for your interest in D4.</h2>
        <p>
          We have received your application. Our academy will contact you soon.
        </p>
        <p>
          Reference: <strong>{reference}</strong>
        </p>
        <Link href="/" className="button">
          Back to home
        </Link>
      </div>
    );
  return (
    <form className="panel" onSubmit={submit}>
      {!configured && (
        <p className="notice">
          Admissions are not open yet. Firebase setup and the final privacy
          notice are pending.
        </p>
      )}
      <h2>Admission enquiry</h2>
      <div className="form-grid">
        <label>
          Division
          <select
            name="division"
            defaultValue={
              search.get("division") === "education" ? "education" : "chess"
            }
          >
            <option value="chess">Chess Academy</option>
            <option value="education">Education Center</option>
          </select>
        </label>
        {fields.map(([name, label, type]) => (
          <label key={name}>
            {label}
            <input
              name={name}
              type={type}
              required={name !== "email" && name !== "preferredTime"}
              maxLength={name === "phone" ? 20 : 150}
              max={
                name === "dob"
                  ? new Date().toISOString().slice(0, 10)
                  : undefined
              }
            />
          </label>
        ))}
      </div>
      <label>
        Notes (optional — avoid sensitive information)
        <textarea name="notes" rows={4} maxLength={1000} />
      </label>
      <div className="honeypot" aria-hidden="true">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <label className="checkbox">
        <input type="checkbox" name="consent" required />
        <span>
          I am a guardian or adult applicant and acknowledge the{" "}
          <Link href="/privacy">privacy notice</Link>. Photo publicity
          permission is separate.
        </span>
      </label>
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
      <button className="button" disabled={busy || !configured}>
        {busy ? "Sending application…" : "Send application"}
      </button>
    </form>
  );
}
