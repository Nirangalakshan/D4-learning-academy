import { NextResponse } from "next/server";
import {
  linkedStudent,
  selectedEnrolment,
  privateHeaders,
  portalError,
} from "@/lib/portal-server";
import { studentView, publishedFor, recordView } from "@/lib/portal-model";
export async function GET(
  req: Request,
  { params }: { params: Promise<{ studentId: string }> },
) {
  try {
    const { studentId } = await params;
    const { data, ref } = await linkedStudent(req, studentId);
    const enrolment = selectedEnrolment(
      data,
      new URL(req.url).searchParams.get("enrolment"),
    );
    const snapshot = await ref
      .collection("records")
      .where("published", "==", true)
      .get();
    const records = snapshot.docs
      .filter((d) => publishedFor(d.data(), enrolment))
      .map((d) => recordView(d.id, d.data()))
      .sort((a, b) => b.date.localeCompare(a.date));
    return NextResponse.json(
      { student: studentView(studentId, data), enrolment, records },
      { headers: privateHeaders },
    );
  } catch (error) {
    return portalError(error);
  }
}
