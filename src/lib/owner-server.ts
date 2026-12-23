import "server-only";
import { z } from "zod";
import { NextResponse } from "next/server";
import { FieldValue, FieldPath } from "firebase-admin/firestore";
import { randomBytes, createHash } from "node:crypto";
import { admin } from "@/lib/admin";
import { identity, privateHeaders, PortalError } from "@/lib/portal-server";
import { dateText, enrolments } from "@/lib/portal-model";
import {
  idSchema,
  studentSchema,
  accountSchema,
  linkSchema,
  admissionStatusSchema,
  recordSchema,
  attendanceSchema,
  ownerAllowed,
  privateFilePath,
} from "@/lib/owner-model";
import type { DecodedIdToken } from "firebase-admin/auth";
export async function ownerIdentity(req: Request) {
  const token = await identity(req);
  const { auth, db } = admin();
  const [account, pin] = await Promise.all([
    auth.getUser(token.uid),
    db.doc("system/owner").get(),
  ]);
  if (
    !ownerAllowed(
      token.uid,
      token,
      account.customClaims,
      pin.data()?.uid || process.env.OWNER_UID || "",
    )
  )
    throw new PortalError(
      403,
      "This area is available only to the academy owner.",
    );
  return { token, account };
}
export function sameOrigin(req: Request) {
  if (req.headers.get("origin") !== new URL(req.url).origin)
    throw new PortalError(403, "Invalid request origin.");
}
export async function body(req: Request) {
  if (Number(req.headers.get("content-length") || 0) > 64000)
    throw new PortalError(413, "Request is too large.");
  const raw = await req.text();
  if (Buffer.byteLength(raw) > 64000)
    throw new PortalError(413, "Request is too large.");
  try {
    return JSON.parse(raw);
  } catch {
    throw new PortalError(400, "Invalid request.");
  }
}
function ident(id: string) {
  return idSchema.parse(id);
}
function row(snapshot: FirebaseFirestore.DocumentSnapshot) {
  const data = snapshot.data() || {};
  return {
    ...data,
    id: snapshot.id,
    createdAt: dateText(data.createdAt),
    updatedAt: dateText(data.updatedAt),
    at: dateText(data.at),
  };
}
function audit(actor: DecodedIdToken, action: string, target: string) {
  return { actor: actor.uid, action, target, at: FieldValue.serverTimestamp() };
}
async function student(id: string) {
  const ref = admin().db.collection("students").doc(ident(id));
  const snap = await ref.get();
  if (!snap.exists) throw new PortalError(404, "Student profile not found.");
  return { ref, data: snap.data()! };
}
async function filePath(id: string, path: string) {
  if (!privateFilePath(id, path))
    throw new PortalError(400, "File must belong to this student.");
  if (path) {
    const [exists] = await admin().bucket.file(path).exists();
    if (!exists)
      throw new PortalError(400, "The selected file no longer exists.");
  }
}
export async function ownerGet(req: Request, path: string[]) {
  if (path.join("/") === "status") {
    const { token, account } = await ownerIdentity(req);
    return {
      uid: token.uid,
      email: account.email,
    };
  }
  const { db, auth } = admin();
  await ownerIdentity(req);
  const url = new URL(req.url);
  if (path[0] === "summary" && path.length === 1) {
    const [students, chess, education, applications, accounts, history] =
      await Promise.all([
        db.collection("students").count().get(),
        db
          .collection("students")
          .where("divisions", "array-contains", "chess")
          .count()
          .get(),
        db
          .collection("students")
          .where("divisions", "array-contains", "education")
          .count()
          .get(),
        db
          .collection("applications")
          .where("status", "==", "New")
          .count()
          .get(),
        db.collection("accounts").count().get(),
        db.collection("audit").orderBy("at", "desc").limit(8).get(),
      ]);
    return {
      students: students.data().count,
      chess: chess.data().count,
      education: education.data().count,
      newApplications: applications.data().count,
      accounts: accounts.data().count,
      recent: history.docs.map(row),
    };
  }
  if (
    ["students", "applications", "accounts", "audit"].includes(path[0]) &&
    path.length === 1
  ) {
    const name = path[0];
    let query: FirebaseFirestore.Query = db
      .collection(name)
      .orderBy(
        name === "audit" ? "at" : FieldPath.documentId(),
        name === "audit" ? "desc" : "asc",
      );
    const cursor = url.searchParams.get("cursor");
    if (cursor && name !== "audit") query = query.startAfter(ident(cursor));
    const result = await query.limit(name === "audit" ? 100 : 101).get();
    const docs = result.docs.slice(0, 100);
    if (name === "accounts") {
      const users = docs.length
        ? await auth.getUsers(docs.map((d) => ({ uid: d.id })))
        : { users: [] };
      const byUid = new Map(users.users.map((u) => [u.uid, u]));
      return {
        items: docs.map((d) => {
          const u = byUid.get(d.id);
          return {
            uid: d.id,
            ...d.data(),
            email: u?.email || d.data().email,
            disabled: u?.disabled ?? true,
            emailVerified: u?.emailVerified ?? false,
            createdAt: dateText(d.data().createdAt),
          };
        }),
        hasMore: result.size > 100,
        cursor: docs.at(-1)?.id || "",
      };
    }
    return {
      items: docs.map(row),
      hasMore: result.size > 100,
      cursor: docs.at(-1)?.id || "",
    };
  }
  if (path[0] === "students" && path.length === 2) {
    const { ref } = await student(path[1]);
    return row(await ref.get());
  }
  if (path[0] === "students" && path[2] === "records" && path.length === 3) {
    const { ref } = await student(path[1]);
    const records = await ref.collection("records").get();
    return {
      items: records.docs
        .map(row)
        .sort((a, b) =>
          String((b as Record<string, unknown>).date).localeCompare(
            String((a as Record<string, unknown>).date),
          ),
        ),
    };
  }
  throw new PortalError(404, "Owner resource not found.");
}
export async function ownerPost(req: Request, path: string[]) {
  const { token } = await ownerIdentity(req);
  sameOrigin(req);
  const { db, auth } = admin();
  if (path[0] === "students" && path[2] === "upload" && path.length === 3) {
    await student(path[1]);
    return upload(req, path[1], token);
  }
  const input = await body(req);
  if (
    (path[0] === "students" && path.length === 1) ||
    (path[0] === "applications" && path[2] === "enrol" && path.length === 3)
  ) {
    const data = studentSchema.parse(input);
    const ref = db.collection("students").doc();
    await filePath(ref.id, data.photoPath);
    const application =
      path[0] === "applications"
        ? db.collection("applications").doc(ident(path[1]))
        : null;
    const id = await db.runTransaction(async (tx) => {
      if (application) {
        const snap = await tx.get(application);
        if (!snap.exists) throw new PortalError(404, "Application not found.");
        if (snap.data()?.admittedStudentId)
          return snap.data()!.admittedStudentId as string;
        if (["Declined", "Archived"].includes(snap.data()?.status))
          throw new PortalError(
            409,
            "Reopen this application before enrolling the student.",
          );
      }
      tx.create(ref, {
        ...data,
        studentId: `D4-${ref.id}`,
        viewerUids: [],
        accountLinks: [],
        divisions: data.enrolments
          .filter((e) => e.active)
          .map((e) => e.division),
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      if (application)
        tx.update(application, {
          status: "Accepted",
          admittedStudentId: ref.id,
          updatedAt: FieldValue.serverTimestamp(),
        });
      tx.create(
        db.collection("audit").doc(),
        audit(token, "student.created", ref.id),
      );
      return ref.id;
    });
    return { id };
  }
  if (path[0] === "accounts" && path.length === 1) {
    const data = accountSchema.parse(input);
    await student(data.studentId);
    let createdUid = "";
    try {
      const account = data.existing
        ? await auth.getUserByEmail(data.email)
        : await auth.createUser({
            email: data.email,
            displayName: data.name,
            password: randomBytes(48).toString("base64url"),
            emailVerified: false,
            disabled: false,
          });
      if (!data.existing) createdUid = account.uid;
      if (account.customClaims?.owner === true)
        throw new PortalError(
          403,
          "Owner accounts cannot be registered as student or guardian accounts.",
        );
      if (account.disabled)
        throw new PortalError(
          409,
          "Reactivate this Firebase account before registering it.",
        );
      if ((await db.collection("accounts").doc(account.uid).get()).exists)
        throw new PortalError(
          409,
          "This account is already managed. Link it from the student profile.",
        );
      if (!data.existing)
        await auth.setCustomUserClaims(account.uid, { role: data.role });
      const ref = db.collection("students").doc(data.studentId);
      await db.runTransaction(async (tx) => {
        const snapshot = await tx.get(ref);
        if (!snapshot.exists)
          throw new PortalError(404, "Student profile not found.");
        tx.create(db.collection("accounts").doc(account.uid), {
          email: data.email,
          name: data.name,
          role: data.role,
          studentIds: [data.studentId],
          disabled: false,
          createdAt: FieldValue.serverTimestamp(),
        });
        tx.update(ref, {
          viewerUids: FieldValue.arrayUnion(account.uid),
          accountLinks: FieldValue.arrayUnion({
            uid: account.uid,
            role: data.role,
            relationship: data.relationship,
            verifiedBy: token.uid,
            verifiedAt: new Date().toISOString(),
          }),
          updatedAt: FieldValue.serverTimestamp(),
        });
        tx.create(
          db.collection("audit").doc(),
          audit(token, "account.created_and_linked", account.uid),
        );
      });
      return {
        uid: account.uid,
        message:
          "Account created and linked. Generate a secure setup link to activate it.",
      };
    } catch (error) {
      if (createdUid) await auth.deleteUser(createdUid).catch(() => {});
      throw error;
    }
  }
  if (path[0] === "accounts" && path[2] === "activation" && path.length === 3) {
    const account = await auth.getUser(ident(path[1]));
    if (account.customClaims?.owner === true)
      throw new PortalError(
        403,
        "Use the owner password reset flow for this account.",
      );
    if (account.disabled || !account.email)
      throw new PortalError(
        409,
        "This account cannot be activated while disabled.",
      );
    const link = await auth.generatePasswordResetLink(account.email);
    await db
      .collection("audit")
      .add(audit(token, "account.activation_link_generated", account.uid));
    return {
      link,
      email: account.email,
      message:
        "Share privately with the verified account holder. No email has been sent.",
    };
  }
  if (path[0] === "students" && path[2] === "accounts" && path.length === 3) {
    const data = linkSchema.parse(input);
    const { ref } = await student(path[1]);
    const account = await auth.getUser(data.uid);
    const accountRef = db.collection("accounts").doc(account.uid);
    await db.runTransaction(async (tx) => {
      const [s, a] = await Promise.all([tx.get(ref), tx.get(accountRef)]);
      if (!s.exists || !a.exists)
        throw new PortalError(
          404,
          "Create this account through the owner dashboard first.",
        );
      if (account.customClaims?.owner === true)
        throw new PortalError(403, "Owner access is managed separately.");
      if (
        a.data()?.role === "guardian" &&
        !data.verifiedGuardian &&
        !data.remove
      )
        throw new PortalError(
          400,
          "Verify the guardian before linking their account.",
        );
      if (account.disabled && !data.remove)
        throw new PortalError(409, "Reactivate the account before linking it.");
      const links = (s.data()!.accountLinks || []).filter(
        (l: { uid: string }) => l.uid !== account.uid,
      );
      if (!data.remove)
        links.push({
          uid: account.uid,
          role: a.data()!.role,
          relationship: data.relationship,
          verifiedBy: token.uid,
          verifiedAt: new Date().toISOString(),
        });
      tx.update(ref, {
        viewerUids: data.remove
          ? FieldValue.arrayRemove(account.uid)
          : FieldValue.arrayUnion(account.uid),
        accountLinks: links,
        updatedAt: FieldValue.serverTimestamp(),
      });
      tx.update(accountRef, {
        studentIds: data.remove
          ? FieldValue.arrayRemove(ref.id)
          : FieldValue.arrayUnion(ref.id),
      });
      tx.create(
        db.collection("audit").doc(),
        audit(
          token,
          data.remove ? "account.unlinked" : "account.linked",
          `${ref.id}/${account.uid}`,
        ),
      );
    });
    return { ok: true };
  }
  if (path[0] === "students" && path[2] === "records" && path.length === 3) {
    const { ref, data: profile } = await student(path[1]);
    const data = recordSchema.parse(input);
    await validRecord(ref.id, profile, data);
    const record = ref.collection("records").doc();
    const batch = db.batch();
    batch.create(record, {
      ...data,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    batch.create(
      db.collection("audit").doc(),
      audit(
        token,
        data.published ? "record.published" : "record.drafted",
        `${ref.id}/${record.id}`,
      ),
    );
    await batch.commit();
    return { id: record.id };
  }
  if (path[0] === "attendance" && path.length === 1) {
    const data = attendanceSchema.parse(input);
    await db.runTransaction(async (tx) => {
      const refs = data.rows.map((r) =>
        db.collection("students").doc(r.studentId),
      );
      const uniqueRefs = [
        ...new Map(refs.map((ref) => [ref.id, ref])).values(),
      ];
      const profiles = new Map(
        (await tx.getAll(...uniqueRefs)).map((snapshot) => [
          snapshot.id,
          snapshot.data(),
        ]),
      );
      for (let i = 0; i < data.rows.length; i++) {
        const r = data.rows[i],
          p = profiles.get(r.studentId);
        const e = p && enrolments(p).find((e) => e.id === r.enrolmentId);
        if (
          !p ||
          p.active === false ||
          !e ||
          e.division !== data.division ||
          e.classGroup !== data.group
        )
          throw new PortalError(
            409,
            "The roster changed. Reload students before saving attendance.",
          );
        const id = `att_${createHash("sha256").update(`${r.enrolmentId}|${data.sessionDate}|${data.sessionKey}`).digest("hex").slice(0, 32)}`;
        tx.set(refs[i].collection("records").doc(id), {
          kind: "attendance",
          division: data.division,
          enrolmentId: r.enrolmentId,
          date: data.sessionDate,
          title: data.sessionName,
          status: r.status,
          published: true,
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
      tx.create(
        db.collection("audit").doc(),
        audit(
          token,
          "attendance.saved",
          `${data.division}/${data.sessionDate}/${data.rows.length}`,
        ),
      );
    });
    return { saved: data.rows.length };
  }
  throw new PortalError(404, "Owner action not found.");
}
async function validRecord(
  id: string,
  profile: Record<string, unknown>,
  record: ReturnType<typeof recordSchema.parse>,
) {
  const all = Array.isArray(profile.enrolments)
    ? profile.enrolments
    : enrolments(profile);
  const entry = all.find(
    (e: { id: string; division: string; active?: boolean }) =>
      e.id === record.enrolmentId,
  );
  if (
    !entry ||
    entry.division !== record.division ||
    (record.published && entry.active === false)
  )
    throw new PortalError(
      400,
      "Record must match an active student enrolment.",
    );
  await filePath(id, record.filePath);
}
export async function ownerPatch(req: Request, path: string[]) {
  const { token } = await ownerIdentity(req);
  sameOrigin(req);
  const input = await body(req);
  const { db, auth } = admin();
  if (path[0] === "applications" && path.length === 2) {
    const data = admissionStatusSchema.parse(input);
    const ref = db.collection("applications").doc(ident(path[1]));
    const batch = db.batch();
    batch.update(ref, { ...data, updatedAt: FieldValue.serverTimestamp() });
    batch.create(
      db.collection("audit").doc(),
      audit(token, "application.status_changed", ref.id),
    );
    await batch.commit();
    return { ok: true };
  }
  if (path[0] === "students" && path.length === 2) {
    const data = studentSchema.parse(input);
    const { ref } = await student(path[1]);
    await filePath(ref.id, data.photoPath);
    const batch = db.batch();
    batch.update(ref, {
      ...data,
      divisions: data.enrolments.filter((e) => e.active).map((e) => e.division),
      updatedAt: FieldValue.serverTimestamp(),
    });
    batch.create(
      db.collection("audit").doc(),
      audit(token, "student.updated", ref.id),
    );
    await batch.commit();
    return { ok: true };
  }
  if (path[0] === "accounts" && path.length === 2) {
    const data = z.object({ disabled: z.boolean() }).strict().parse(input);
    const account = await auth.getUser(ident(path[1]));
    if (account.customClaims?.owner === true || account.uid === token.uid)
      throw new PortalError(403, "The owner account cannot be changed here.");
    const ref = db.collection("accounts").doc(account.uid);
    if (!(await ref.get()).exists)
      throw new PortalError(404, "Managed account not found.");
    await auth.updateUser(account.uid, { disabled: data.disabled });
    if (data.disabled) await auth.revokeRefreshTokens(account.uid);
    const batch = db.batch();
    batch.update(ref, {
      disabled: data.disabled,
      updatedAt: FieldValue.serverTimestamp(),
    });
    batch.create(
      db.collection("audit").doc(),
      audit(
        token,
        data.disabled ? "account.deactivated" : "account.reactivated",
        account.uid,
      ),
    );
    await batch.commit();
    return { ok: true };
  }
  if (path[0] === "students" && path[2] === "records" && path.length === 4) {
    const { ref, data: profile } = await student(path[1]);
    const record = ref.collection("records").doc(ident(path[3]));
    const old = await record.get();
    if (!old.exists) throw new PortalError(404, "Record not found.");
    const clean = { ...old.data() };
    delete clean.createdAt;
    delete clean.updatedAt;
    const data = recordSchema.parse({ ...clean, ...input });
    await validRecord(ref.id, profile, data);
    const batch = db.batch();
    batch.set(record, {
      ...data,
      createdAt: old.data()!.createdAt || FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    batch.create(
      db.collection("audit").doc(),
      audit(
        token,
        data.published ? "record.published" : "record.updated",
        `${ref.id}/${record.id}`,
      ),
    );
    await batch.commit();
    return { ok: true };
  }
  throw new PortalError(404, "Owner action not found.");
}
async function upload(req: Request, id: string, token: DecodedIdToken) {
  if (Number(req.headers.get("content-length") || 0) > 6 * 1024 * 1024)
    throw new PortalError(413, "Maximum upload size is 5 MiB.");
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0 || file.size > 5 * 1024 * 1024)
    throw new PortalError(400, "Choose a PDF, JPEG, PNG or WebP up to 5 MiB.");
  let bytes = Buffer.from(await file.arrayBuffer());
  let type = "application/pdf",
    extension = "pdf";
  if (bytes.subarray(0, 5).toString() !== "%PDF-") {
    const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    const png = bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a";
    const webp =
      bytes.subarray(0, 4).toString() === "RIFF" &&
      bytes.subarray(8, 12).toString() === "WEBP";
    if (!jpeg && !png && !webp)
      throw new PortalError(400, "Choose a PDF, JPEG, PNG or WebP file.");
    try {
      const sharp = (await import("sharp")).default;
      bytes = await sharp(bytes, { limitInputPixels: 16_000_000 })
        .rotate()
        .resize({
          width: 1800,
          height: 1800,
          fit: "inside",
          withoutEnlargement: true,
        })
        .webp({ quality: 85 })
        .toBuffer();
      type = "image/webp";
      extension = "webp";
    } catch {
      throw new PortalError(400, "Unsupported or invalid file.");
    }
  }
  const name = `students/${id}/${randomBytes(16).toString("hex")}.${extension}`;
  await admin()
    .bucket.file(name)
    .save(bytes, {
      resumable: false,
      metadata: { contentType: type, cacheControl: "private, no-store" },
    });
  await admin()
    .db.collection("audit")
    .add(audit(token, "file.uploaded", id));
  return { path: name, type };
}
export function ownerError(error: unknown) {
  if (error && typeof error === "object" && "issues" in error) {
    const issues = (error as { issues: { path: unknown[]; message: string }[] })
      .issues;
    return NextResponse.json(
      {
        error: issues
          .map((i) => `${i.path.join(".")}: ${i.message}`)
          .join("; "),
      },
      { status: 400, headers: privateHeaders },
    );
  }
  if (error instanceof PortalError)
    return NextResponse.json(
      { error: error.message },
      { status: error.status, headers: privateHeaders },
    );
  const code = (error as { code?: string })?.code;
  if (code === "auth/email-already-exists")
    return NextResponse.json(
      {
        error:
          "This email already has an account. Manage or link the existing account instead.",
      },
      { status: 409, headers: privateHeaders },
    );
  console.error("Owner action failed", code || "UnknownError");
  return NextResponse.json(
    {
      error:
        "The action could not be completed. Refresh the list before retrying.",
    },
    { status: 503, headers: privateHeaders },
  );
}
