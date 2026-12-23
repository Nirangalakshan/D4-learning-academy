import { NextRequest, NextResponse } from "next/server";
import { createHash, randomUUID } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { admin } from "@/lib/admin";
import { admissionSchema } from "@/lib/admission";
export const runtime = "nodejs";
export async function POST(req: NextRequest) {
  if (process.env.ADMISSIONS_ENABLED !== "true")
    return NextResponse.json(
      { error: "Admissions are not open yet." },
      { status: 503 },
    );
  if (req.headers.get("origin") !== req.nextUrl.origin)
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403 },
    );
  if (Number(req.headers.get("content-length") || 0) > 12000)
    return NextResponse.json(
      { error: "Application too large." },
      { status: 413 },
    );
  const token = req.headers.get("X-Firebase-AppCheck");
  if (!token)
    return NextResponse.json(
      { error: "Verification is required." },
      { status: 403 },
    );
  try {
    const { db, check } = admin();
    try {
      await check.verifyToken(token);
    } catch {
      return NextResponse.json(
        { error: "Verification failed. Please reload." },
        { status: 403 },
      );
    }
    const body = await req.text();
    if (Buffer.byteLength(body) > 12000)
      return NextResponse.json(
        { error: "Application too large." },
        { status: 413 },
      );
    let raw;
    try {
      raw = JSON.parse(body);
    } catch {
      return NextResponse.json(
        { error: "Invalid application." },
        { status: 400 },
      );
    }
    const parsed = admissionSchema.safeParse(raw);
    if (!parsed.success)
      return NextResponse.json(
        {
          error: parsed.error.issues
            .map((i) => `${i.path.join(".")}: ${i.message}`)
            .join("; "),
        },
        { status: 400 },
      );
    const data = parsed.data;
    const key = createHash("sha256")
      .update(
        `${data.division}|${data.name.toLowerCase()}|${data.dob}|${data.phone.replace(/\D/g, "")}|${new Date().toISOString().slice(0, 10)}`,
      )
      .digest("hex");
    const ref = db.collection("applications").doc(key);
    const reference = await db.runTransaction(async (tx) => {
      const old = await tx.get(ref);
      if (old.exists) return old.data()!.reference as string;
      const reference = `D4-${randomUUID().slice(0, 8).toUpperCase()}`;
      const { website, ...application } = data;
      void website;
      tx.create(ref, {
        ...application,
        reference,
        status: "New",
        createdAt: FieldValue.serverTimestamp(),
      });
      return reference;
    });
    return NextResponse.json({ reference }, { status: 201 });
  } catch (error) {
    console.error(
      "Admission save failed",
      error instanceof Error ? error.name : "UnknownError",
    );
    return NextResponse.json(
      { error: "Could not save your application. Please try again later." },
      { status: 503 },
    );
  }
}
