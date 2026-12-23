import { z } from "zod";
export const idSchema = z.string().regex(/^[a-zA-Z0-9_-]{1,128}$/);
const short = z.string().trim().max(150),
  paragraph = z.string().trim().max(4000),
  date = z.iso.date();
export const enrolmentSchema = z
  .object({
    id: idSchema,
    division: z.enum(["chess", "education"]),
    level: short,
    classGroup: short,
    enrolmentDate: date,
    active: z.boolean().default(true),
  })
  .strict();
export const studentSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    dob: date.refine(
      (v) => v <= new Date().toISOString().slice(0, 10),
      "Date of birth cannot be in the future",
    ),
    school: short,
    grade: short,
    town: short,
    guardian: short,
    phone: z.string().trim().max(30),
    active: z.boolean().default(true),
    photoPath: z.string().max(400).default(""),
    enrolments: z.array(enrolmentSchema).min(1).max(10),
  })
  .strict()
  .refine(
    (data) =>
      new Set(data.enrolments.map((e) => e.id)).size === data.enrolments.length,
    "Enrolment IDs must be unique",
  );
export const accountSchema = z
  .object({
    email: z.email(),
    name: z.string().trim().min(2).max(100),
    role: z.enum(["student", "guardian"]),
    studentId: idSchema,
    verifiedGuardian: z.boolean().default(false),
    relationship: short,
    existing: z.boolean().default(false),
  })
  .strict()
  .refine(
    (d) => d.role !== "guardian" || d.verifiedGuardian,
    "Verify the guardian before linking their account",
  );
export const linkSchema = z
  .object({
    uid: idSchema,
    verifiedGuardian: z.boolean().default(false),
    relationship: short,
    remove: z.boolean().default(false),
  })
  .strict();
export const admissionStatusSchema = z
  .object({
    status: z.enum(["New", "Contacted", "Accepted", "Declined", "Archived"]),
  })
  .strict();
export const recordSchema = z
  .object({
    kind: z.enum([
      "assessment",
      "milestone",
      "lesson",
      "homework",
      "resource",
      "report",
      "certificate",
      "announcement",
      "tournament",
      "attendance",
    ]),
    division: z.enum(["chess", "education"]),
    enrolmentId: idSchema,
    date,
    title: z.string().trim().min(1).max(200),
    subject: short.default(""),
    skill: short.default(""),
    score: z.number().finite().nonnegative().nullable().default(null),
    maximum: z.number().finite().positive().nullable().default(null),
    feedback: paragraph.default(""),
    goals: paragraph.default(""),
    status: short.default(""),
    dueDate: z.union([date, z.literal("")]).default(""),
    time: short.default(""),
    teacher: short.default(""),
    category: short.default(""),
    rounds: z.string().max(30).default(""),
    placing: z.string().max(50).default(""),
    rating: z.string().max(30).default(""),
    ratingVerified: z.boolean().default(false),
    period: short.default(""),
    filePath: z.string().max(400).default(""),
    published: z.boolean().default(false),
  })
  .strict()
  .superRefine((d, ctx) => {
    if (
      d.score !== null &&
      ((d.maximum === null && d.kind !== "tournament") ||
        (d.maximum !== null && d.score > d.maximum))
    )
      ctx.addIssue({
        code: "custom",
        message: "Assessment score must be between zero and the maximum",
        path: ["score"],
      });
    if (
      d.kind === "assessment" &&
      !(d.division === "education" ? d.subject : d.skill)
    )
      ctx.addIssue({
        code: "custom",
        message: "Choose a subject or chess skill",
        path: ["subject"],
      });
    if (d.kind === "tournament" && d.division !== "chess")
      ctx.addIssue({
        code: "custom",
        message: "Tournaments belong to Chess Academy",
        path: ["division"],
      });
    if (
      d.kind === "attendance" &&
      !["present", "late", "absent", "excused"].includes(d.status)
    )
      ctx.addIssue({
        code: "custom",
        message: "Choose an attendance status",
        path: ["status"],
      });
  });
export const attendanceSchema = z
  .object({
    division: z.enum(["chess", "education"]),
    group: short,
    sessionDate: date.refine(
      (v) => v <= new Date().toISOString().slice(0, 10),
      "Cannot mark future attendance",
    ),
    sessionKey: z.string().trim().min(1).max(80),
    sessionName: z.string().trim().min(1).max(150),
    rows: z
      .array(
        z
          .object({
            studentId: idSchema,
            enrolmentId: idSchema,
            status: z.enum(["present", "late", "absent", "excused"]),
          })
          .strict(),
      )
      .min(1)
      .max(200),
  })
  .strict()
  .refine(
    (d) =>
      new Set(d.rows.map((r) => `${r.studentId}:${r.enrolmentId}`)).size ===
      d.rows.length,
    "Duplicate roster entries are not allowed",
  );
export function ownerAllowed(
  uid: string,
  tokenClaims: Record<string, unknown>,
  freshClaims: Record<string, unknown> | undefined,
  pinnedUid: string,
) {
  return (
    tokenClaims.owner === true &&
    freshClaims?.owner === true &&
    uid === pinnedUid
  );
}
export function privateFilePath(studentId: string, path: string) {
  return (
    path === "" ||
    (path.startsWith(`students/${studentId}/`) &&
      !path.includes("..") &&
      !path.includes("\\"))
  );
}
export type OwnerStudent = z.infer<typeof studentSchema> & {
  id: string;
  studentId: string;
  viewerUids: string[];
  createdAt: string;
  accountLinks: { uid: string; role: string; relationship: string }[];
};
export type OwnerRecord = z.infer<typeof recordSchema> & {
  id: string;
  updatedAt: string;
};
export type OwnerAccount = {
  uid: string;
  email: string;
  name: string;
  role: string;
  disabled: boolean;
  emailVerified: boolean;
  studentIds: string[];
};
export type OwnerApplication = {
  id: string;
  name: string;
  division: "chess" | "education";
  reference: string;
  status: string;
  guardian: string;
  phone: string;
  email: string;
  dob: string;
  school: string;
  grade: string;
  town: string;
  interest: string;
  createdAt: string;
  admittedStudentId?: string;
};
export type AuditEntry = {
  id: string;
  action: string;
  target: string;
  actor: string;
  at: string;
};

export function safeCsv(rows: unknown[][]) {
  return rows
    .map((row) =>
      row
        .map((value) => {
          let cell = String(value ?? "");
          if (/^\s*[=+@-]|^[\t\r]/.test(cell)) cell = "'" + cell;
          return '"' + cell.replace(/"/g, '""') + '"';
        })
        .join(","),
    )
    .join("\r\n");
}
