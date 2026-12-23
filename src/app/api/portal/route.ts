import { NextResponse } from "next/server";
import { admin } from "@/lib/admin";
import { identity, privateHeaders, portalError } from "@/lib/portal-server";
import { canViewStudent, studentView } from "@/lib/portal-model";
export async function GET(req: Request) {
  try {
    const user = await identity(req);
    const snapshot = await admin()
      .db.collection("students")
      .where("viewerUids", "array-contains", user.uid)
      .get();
    const students = snapshot.docs
      .filter((d) => canViewStudent(user.uid, d.data()))
      .map((d) => studentView(d.id, d.data()));
    return NextResponse.json({ students }, { headers: privateHeaders });
  } catch (error) {
    return portalError(error);
  }
}
