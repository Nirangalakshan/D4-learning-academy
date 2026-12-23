import { NextResponse } from "next/server";
import { ownerIdentity, ownerError } from "@/lib/owner-server";
import { admin } from "@/lib/admin";
import { privateHeaders, PortalError } from "@/lib/portal-server";
import { idSchema, privateFilePath } from "@/lib/owner-model";
export async function GET(
  req: Request,
  { params }: { params: Promise<{ studentId: string; recordId: string }> },
) {
  try {
    await ownerIdentity(req);
    const { studentId, recordId } = await params;
    idSchema.parse(studentId);
    idSchema.parse(recordId);
    const profile = admin().db.collection("students").doc(studentId);
    const data =
      recordId === "photo"
        ? (await profile.get()).data()
        : (await profile.collection("records").doc(recordId).get()).data();
    const path = recordId === "photo" ? data?.photoPath : data?.filePath;
    if (!path || !privateFilePath(studentId, path))
      throw new PortalError(404, "File not found.");
    const file = admin().bucket.file(path);
    const [metadata] = await file.getMetadata();
    if (Number(metadata.size) > 15 * 1024 * 1024)
      throw new PortalError(413, "File is too large.");
    const type = metadata.contentType || "application/octet-stream";
    if (!/^(application\/pdf|image\/(jpeg|png|webp))$/.test(type))
      throw new PortalError(415, "Unsupported file type.");
    const [bytes] = await file.download();
    const name = path
      .split("/")
      .pop()!
      .replace(/[^a-zA-Z0-9._-]/g, "_");
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        ...privateHeaders,
        "Content-Type": type,
        "Content-Disposition": `attachment; filename="${name}"`,
      },
    });
  } catch (error) {
    return ownerError(error);
  }
}
