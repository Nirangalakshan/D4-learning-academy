import { NextResponse } from "next/server";
import { admin } from "@/lib/admin";
import {
  linkedStudent,
  visibleRecord,
  privateHeaders,
  portalError,
  PortalError,
} from "@/lib/portal-server";
import { text } from "@/lib/portal-model";
export async function GET(
  req: Request,
  { params }: { params: Promise<{ studentId: string; recordId: string }> },
) {
  try {
    const { studentId, recordId } = await params;
    const { data, ref } = await linkedStudent(req, studentId);
    const record =
      recordId === "photo"
        ? null
        : await visibleRecord(
            ref,
            recordId,
            new URL(req.url).searchParams.get("enrolment") || "",
            data,
          );
    const path = text(record ? record.filePath : data.photoPath);
    if (!path.startsWith(`students/${studentId}/`) || path.includes(".."))
      throw new PortalError(404, "File not found.");
    const file = admin().bucket.file(path);
    const [metadata] = await file.getMetadata();
    const type = metadata.contentType || "application/octet-stream";
    if (Number(metadata.size) > 15 * 1024 * 1024)
      throw new PortalError(
        413,
        "This file is too large to download here. Contact the academy.",
      );
    if (recordId === "photo" && !/^image\/(jpeg|png|webp)$/.test(type))
      throw new PortalError(404, "Photo not found.");
    if (!/^(application\/pdf|image\/(jpeg|png|webp))$/.test(type))
      throw new PortalError(415, "Unsupported file type. Contact the academy.");
    const [buffer] = await file.download();
    const name = path
      .split("/")
      .pop()!
      .replace(/[^a-zA-Z0-9._-]/g, "_");
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        ...privateHeaders,
        "Content-Type": type,
        "Content-Disposition": `${recordId === "photo" ? "inline" : "attachment"}; filename="${name}"`,
      },
    });
  } catch (error) {
    return portalError(error);
  }
}
