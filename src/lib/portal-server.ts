import "server-only";
import { NextResponse } from "next/server";
import { admin } from "@/lib/admin";
import { canViewStudent, enrolments, publishedFor } from "@/lib/portal-model";
export class PortalError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export const privateHeaders = {
  "Cache-Control": "private, no-store, max-age=0",
  Vary: "Authorization",
  "X-Content-Type-Options": "nosniff",
};
export async function identity(req: Request) {
  const token = req.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (!token) throw new PortalError(401, "Please sign in to continue.");
  try {
    return await admin().auth.verifyIdToken(token, true);
  } catch {
    throw new PortalError(
      401,
      "Your session has expired. Please sign in again.",
    );
  }
}
export async function linkedStudent(req: Request, id: string) {
  const user = await identity(req);
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id))
    throw new PortalError(404, "Student profile not found.");
  const snapshot = await admin().db.collection("students").doc(id).get();
  const data = snapshot.data();
  if (!data || !canViewStudent(user.uid, data))
    throw new PortalError(404, "Student profile not found.");
  return { data, ref: snapshot.ref, user };
}
export function selectedEnrolment(
  data: Record<string, unknown>,
  id: string | null,
) {
  const list = enrolments(data);
  const entry = list.find((e) => e.id === id);
  if (!entry) throw new PortalError(404, "Enrolment not found.");
  return entry;
}
export async function visibleRecord(
  ref: FirebaseFirestore.DocumentReference,
  recordId: string,
  enrolmentId: string,
  data: Record<string, unknown>,
) {
  const entry = selectedEnrolment(data, enrolmentId);
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(recordId))
    throw new PortalError(404, "File not found.");
  const record = (await ref.collection("records").doc(recordId).get()).data();
  if (!record || !publishedFor(record, entry))
    throw new PortalError(404, "File not found.");
  return record;
}
export function portalError(error: unknown) {
  if (error instanceof PortalError)
    return NextResponse.json(
      { error: error.message },
      { status: error.status, headers: privateHeaders },
    );
  console.error(
    "Portal request failed",
    error instanceof Error ? error.name : "UnknownError",
  );
  return NextResponse.json(
    { error: "Unable to load your records. Please try again." },
    { status: 503, headers: privateHeaders },
  );
}
