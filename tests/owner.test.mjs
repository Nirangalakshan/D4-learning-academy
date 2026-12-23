import { test } from "node:test";
import assert from "node:assert/strict";
import {
  studentSchema,
  accountSchema,
  recordSchema,
  attendanceSchema,
  ownerAllowed,
  privateFilePath,
  safeCsv,
} from "../src/lib/owner-model.ts";
const enrolment = {
  id: "chess-1",
  division: "chess",
  level: "Beginner",
  classGroup: "Saturday",
  enrolmentDate: "2026-12-01",
  active: true,
};
const student = {
  name: "Test Learner",
  dob: "2015-01-01",
  school: "Test School",
  grade: "6",
  town: "Test Town",
  guardian: "Test Guardian",
  phone: "0771234567",
  active: true,
  photoPath: "",
  enrolments: [enrolment],
};
const account = {
  email: "test@example.com",
  name: "Test Guardian",
  role: "guardian",
  studentId: "student-a",
  relationship: "Parent",
  verifiedGuardian: true,
};
const record = {
  kind: "assessment",
  division: "chess",
  enrolmentId: "chess-1",
  date: "2026-12-01",
  title: "Tactics practice",
  skill: "Tactics",
  score: 8,
  maximum: 10,
};
test("owner access requires token, fresh claim and the pinned owner identity", () => {
  assert.equal(
    ownerAllowed("owner", { owner: true }, { owner: true }, "owner"),
    true,
  );
  assert.equal(
    ownerAllowed("owner", { owner: true }, { owner: false }, "owner"),
    false,
  );
  assert.equal(
    ownerAllowed("other", { owner: true }, { owner: true }, "owner"),
    false,
  );
  assert.equal(ownerAllowed("owner", {}, { owner: true }, "owner"), false);
  assert.equal(
    ownerAllowed("owner", { owner: true }, { owner: true }, ""),
    false,
  );
});
test("the pinned owner can use an email/password session without MFA", () => {
  assert.equal(
    ownerAllowed("owner", { owner: true }, { owner: true }, "owner"),
    true,
  );
  assert.equal(
    ownerAllowed("student", { role: "student" }, { role: "student" }, "owner"),
    false,
  );
});
test("account creation cannot grant an owner role or inject claims", () => {
  assert.equal(
    accountSchema.safeParse({ ...account, role: "owner" }).success,
    false,
  );
  assert.equal(
    accountSchema.safeParse({ ...account, owner: true }).success,
    false,
  );
  assert.equal(
    accountSchema.safeParse({ ...account, customClaims: { owner: true } })
      .success,
    false,
  );
});
test("guardian linking requires explicit identity verification", () => {
  assert.equal(
    accountSchema.safeParse({ ...account, verifiedGuardian: false }).success,
    false,
  );
  assert.equal(accountSchema.safeParse(account).success, true);
});
test("student creation cannot inject viewer UIDs or access links", () => {
  assert.equal(studentSchema.safeParse(student).success, true);
  assert.equal(
    studentSchema.safeParse({ ...student, viewerUids: ["attacker"] }).success,
    false,
  );
});
test("enrolments require unique stable IDs", () =>
  assert.equal(
    studentSchema.safeParse({ ...student, enrolments: [enrolment, enrolment] })
      .success,
    false,
  ));
test("a student can enrol in both divisions", () =>
  assert.equal(
    studentSchema.safeParse({
      ...student,
      enrolments: [
        enrolment,
        { ...enrolment, id: "education-1", division: "education" },
      ],
    }).success,
    true,
  ));
test("new learning records are drafts by default", () =>
  assert.equal(recordSchema.parse(record).published, false));
test("invalid assessment scores and missing grouping are rejected", () => {
  assert.equal(recordSchema.safeParse({ ...record, score: 11 }).success, false);
  assert.equal(
    recordSchema.safeParse({ ...record, maximum: 0 }).success,
    false,
  );
  assert.equal(recordSchema.safeParse({ ...record, skill: "" }).success, false);
});
test("missing assessment results remain null", () => {
  const result = recordSchema.parse({ ...record, score: null, maximum: null });
  assert.equal(result.score, null);
});
test("education records cannot become chess tournaments", () =>
  assert.equal(
    recordSchema.safeParse({
      ...record,
      kind: "tournament",
      division: "education",
    }).success,
    false,
  ));
test("attendance rejects duplicate students and invalid statuses", () => {
  const session = {
    division: "chess",
    group: "Saturday",
    sessionDate: "2026-12-01",
    sessionKey: "0900",
    sessionName: "Beginner",
    rows: [
      { studentId: "student-a", enrolmentId: "chess-1", status: "present" },
    ],
  };
  assert.equal(attendanceSchema.safeParse(session).success, true);
  assert.equal(
    attendanceSchema.safeParse({
      ...session,
      rows: [...session.rows, ...session.rows],
    }).success,
    false,
  );
  assert.equal(
    attendanceSchema.safeParse({
      ...session,
      rows: [{ ...session.rows[0], status: "unknown" }],
    }).success,
    false,
  );
});
test("private file references cannot cross student boundaries", () => {
  assert.equal(
    privateFilePath("student-a", "students/student-a/test.pdf"),
    true,
  );
  assert.equal(
    privateFilePath("student-a", "students/student-b/test.pdf"),
    false,
  );
  assert.equal(
    privateFilePath("student-a", "students/student-a/../test.pdf"),
    false,
  );
  assert.equal(
    privateFilePath("student-a", "https://example.com/file.pdf"),
    false,
  );
});
test("CSV exports escape quotes, formula cells and use real line breaks", () => {
  const output = safeCsv([
    ["Title", "Value"],
    ['Quoted "name"', "=1+1"],
  ]);
  assert.ok(output.includes('"Quoted ""name"""'));
  assert.ok(output.includes('"\'=1+1"'));
  assert.ok(output.includes("\r\n"));
  assert.equal(output.includes("\\r\\n"), false);
});
