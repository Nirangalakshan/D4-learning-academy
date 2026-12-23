import { test } from "node:test";
import assert from "node:assert/strict";
import {
  attendanceSummary,
  percentage,
  canViewStudent,
  publishedFor,
  enrolments,
  recordView,
  studentView,
  assessmentGroup,
} from "../src/lib/portal-model.ts";
const enrolment = {
  id: "chess-1",
  division: "chess",
  level: "Beginner",
  classGroup: "A",
  enrolmentDate: "2026-01-01",
};
const record = (status) => ({ kind: "attendance", status });
test("attendance counts present and late and excludes excused", () => {
  const result = attendanceSummary([
    record("present"),
    record("late"),
    record("absent"),
    record("excused"),
  ]);
  assert.equal(result.denominator, 3);
  assert.equal(result.excused, 1);
  assert.ok(Math.abs(result.rate - 200 / 3) < 0.001);
});
test("all excused sessions yield no percentage, not zero", () =>
  assert.equal(attendanceSummary([record("excused")]).rate, null));
test("zero earned marks are assessed while missing marks are not", () => {
  assert.equal(percentage({ score: 0, maximum: 10 }), 0);
  assert.equal(percentage({ score: null, maximum: 10 }), null);
});
test("invalid or impossible marks are not plotted", () => {
  for (const pair of [
    { score: 10, maximum: 0 },
    { score: 11, maximum: 10 },
    { score: -1, maximum: 10 },
    { score: NaN, maximum: 10 },
  ])
    assert.equal(percentage(pair), null);
});
test("parents can only view linked active students", () => {
  const data = { viewerUids: ["parent-a"], active: true };
  assert.equal(canViewStudent("parent-a", data), true);
  assert.equal(canViewStudent("parent-b", data), false);
  assert.equal(canViewStudent("parent-a", { ...data, active: false }), false);
  assert.equal(canViewStudent("parent-a", {}), false);
});
test("drafts and education results never enter a chess enrolment", () => {
  assert.equal(
    publishedFor({ published: false, division: "chess" }, enrolment),
    false,
  );
  assert.equal(
    publishedFor({ published: true, division: "education" }, enrolment),
    false,
  );
  assert.equal(
    publishedFor(
      { published: true, division: "chess", enrolmentId: "other" },
      enrolment,
    ),
    false,
  );
  assert.equal(
    publishedFor(
      { published: true, division: "chess", enrolmentId: "chess-1" },
      enrolment,
    ),
    true,
  );
});
test("one identity supports two separate active enrolments", () => {
  const values = enrolments({
    enrolments: [
      enrolment,
      { id: "education-1", division: "education" },
      { id: "inactive", division: "chess", active: false },
    ],
  });
  assert.equal(values.length, 2);
  assert.deepEqual(
    values.map((e) => e.division),
    ["chess", "education"],
  );
});
test("existing single-division profiles remain compatible", () =>
  assert.equal(
    enrolments({ division: "chess", level: "Beginner" })[0].id,
    "chess",
  ));
test("profile payload excludes guardian contact and internal access lists", () => {
  const result = studentView("student-a", {
    name: "Test Learner",
    guardianPhone: "private",
    viewerUids: ["private"],
    photoPath: "students/student-a/photo.webp",
    division: "chess",
  });
  assert.equal(result.hasPhoto, true);
  assert.equal("viewerUids" in result, false);
  assert.equal("guardianPhone" in result, false);
  assert.equal("photoPath" in result, false);
});
test("record payload exposes a file flag but never its storage path", () => {
  const result = recordView("r", {
    kind: "report",
    division: "chess",
    filePath: "students/a/report.pdf",
    internalNote: "private",
    score: 8,
    maximum: 10,
  });
  assert.equal(result.hasFile, true);
  assert.equal("filePath" in result, false);
  assert.equal("internalNote" in result, false);
  assert.equal(percentage(result), 80);
});
test("progress grouping separates subjects and chess skills", () => {
  assert.equal(
    assessmentGroup({
      division: "education",
      subject: "Maths",
      skill: "Tactics",
    }),
    "Maths",
  );
  assert.equal(
    assessmentGroup({ division: "chess", subject: "Maths", skill: "Tactics" }),
    "Tactics",
  );
});

test("unverified chess ratings are hidden", () => {
  assert.equal(recordView("r", { rating: 1500 }).rating, "");
  assert.equal(
    recordView("r", { rating: 1500, ratingVerified: true }).rating,
    "1500",
  );
});
test("legacy assessment topic and timestamp fields remain usable", () => {
  const result = recordView("r", {
    topic: "Endgames",
    dueDate: { toDate: () => new Date("2026-12-06T00:00:00Z") },
  });
  assert.equal(result.title, "Endgames");
  assert.equal(result.dueDate, "2026-12-06T00:00:00.000Z");
});
