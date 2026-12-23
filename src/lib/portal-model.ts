export type Division = "chess" | "education";
export type Enrolment = {
  id: string;
  division: Division;
  level: string;
  classGroup: string;
  enrolmentDate: string;
};
export type Student = {
  id: string;
  studentId: string;
  name: string;
  grade: string;
  hasPhoto: boolean;
  enrolments: Enrolment[];
};
export type LearningRecord = {
  id: string;
  kind: string;
  division: Division;
  enrolmentId: string;
  date: string;
  title: string;
  subject: string;
  skill: string;
  status: string;
  score: number | null;
  maximum: number | null;
  feedback: string;
  goals: string;
  updatedAt: string;
  dueDate: string;
  time: string;
  teacher: string;
  category: string;
  placing: string;
  rounds: string;
  rating: string;
  period: string;
  hasFile: boolean;
};
export type DashboardData = {
  student: Student;
  enrolment: Enrolment;
  records: LearningRecord[];
};
export function text(value: unknown): string {
  return typeof value === "string"
    ? value
    : typeof value === "number"
      ? String(value)
      : "";
}
export function dateText(value: unknown): string {
  if (typeof value === "string") return value;
  if (
    value &&
    typeof value === "object" &&
    "toDate" in value &&
    typeof value.toDate === "function"
  )
    return value.toDate().toISOString();
  return "";
}
export function enrolments(data: Record<string, unknown>): Enrolment[] {
  const source = Array.isArray(data.enrolments)
    ? data.enrolments
    : data.division
      ? [
          {
            id: data.division,
            division: data.division,
            level: data.level,
            classGroup: data.classGroup,
            enrolmentDate: data.enrolmentDate,
          },
        ]
      : [];
  return source
    .filter(
      (e): e is Record<string, unknown> =>
        !!e &&
        typeof e === "object" &&
        (e.division === "chess" || e.division === "education") &&
        e.active !== false,
    )
    .map((e) => ({
      id: text(e.id) || text(e.division),
      division: e.division as Division,
      level: text(e.level),
      classGroup: text(e.classGroup),
      enrolmentDate: dateText(e.enrolmentDate),
    }));
}
export function studentView(
  id: string,
  data: Record<string, unknown>,
): Student {
  return {
    id,
    studentId: text(data.studentId) || id,
    name: text(data.name),
    grade: text(data.grade),
    hasPhoto: !!text(data.photoPath),
    enrolments: enrolments(data),
  };
}
export function recordView(
  id: string,
  data: Record<string, unknown>,
): LearningRecord {
  const result = {
    id,
    kind: text(data.kind),
    division: data.division as Division,
    enrolmentId: text(data.enrolmentId),
    date: dateText(data.date),
    score:
      typeof data.score === "number" && Number.isFinite(data.score)
        ? data.score
        : null,
    maximum:
      typeof data.maximum === "number" && Number.isFinite(data.maximum)
        ? data.maximum
        : null,
    updatedAt: dateText(data.updatedAt),
    hasFile: !!text(data.filePath),
  };
  const strings = [
    "title",
    "subject",
    "skill",
    "status",
    "feedback",
    "goals",
    "dueDate",
    "time",
    "teacher",
    "category",
    "placing",
    "rounds",
    "rating",
    "period",
  ] as const;
  return {
    ...result,
    ...Object.fromEntries(strings.map((key) => [key, text(data[key])])),
    title: text(data.title) || text(data.topic),
    dueDate: dateText(data.dueDate),
    rating: data.ratingVerified === true ? text(data.rating) : "",
  } as LearningRecord;
}
export function canViewStudent(
  uid: string,
  data: Record<string, unknown>,
): boolean {
  return (
    data.active !== false &&
    Array.isArray(data.viewerUids) &&
    data.viewerUids.includes(uid)
  );
}
export function publishedFor(
  record: Record<string, unknown>,
  enrolment: Enrolment,
): boolean {
  return (
    record.published === true &&
    record.division === enrolment.division &&
    (!record.enrolmentId || record.enrolmentId === enrolment.id)
  );
}
export function percentage(
  record: Pick<LearningRecord, "score" | "maximum">,
): number | null {
  const { score, maximum } = record;
  return score !== null &&
    maximum !== null &&
    Number.isFinite(score) &&
    Number.isFinite(maximum) &&
    maximum > 0 &&
    score >= 0 &&
    score <= maximum
    ? (score / maximum) * 100
    : null;
}
export function attendanceSummary(records: LearningRecord[]) {
  const counts = { present: 0, late: 0, absent: 0, excused: 0 };
  for (const r of records)
    if (r.kind === "attendance" && Object.hasOwn(counts, r.status))
      counts[r.status as keyof typeof counts]++;
  const denominator = counts.present + counts.late + counts.absent;
  return {
    ...counts,
    denominator,
    rate: denominator
      ? ((counts.present + counts.late) / denominator) * 100
      : null,
  };
}
export function assessmentGroup(record: LearningRecord) {
  return record.division === "education"
    ? record.subject || "General"
    : record.skill || "General";
}
