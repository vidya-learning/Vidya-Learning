import { describe, expect, it } from "vitest";
import { gradeForPercentage } from "../src/modules/results/results.service";
import {
  createExamResultSchema,
  publishResultsSchema,
} from "../src/modules/results/dto/results.schemas";
import { createAnnouncementSchema } from "../src/modules/announcements/dto/announcements.schemas";
import {
  answerDoubtSchema,
  createTaskSchema,
  facultyDoubtListQuerySchema,
  facultyTaskListQuerySchema,
  gradeSubmissionSchema,
  updateTaskSchema,
} from "../src/modules/learning/dto/learning.schemas";
import {
  facultyListMaterialsQuerySchema,
  facultyUpdateMaterialSchema,
  facultyUploadMaterialSchema,
} from "../src/modules/study-materials/dto/study-materials.schemas";

describe("gradeForPercentage", () => {
  it.each([
    [100, "A+"],
    [90, "A+"],
    [89.9, "A"],
    [80, "A"],
    [79, "B"],
    [70, "B"],
    [69, "C"],
    [60, "C"],
    [59, "D"],
    [50, "D"],
    [49, "E"],
    [40, "E"],
    [39.9, "F"],
    [0, "F"],
  ])("maps %s%% to %s", (percentage, expected) => {
    expect(gradeForPercentage(percentage)).toBe(expected);
  });
});

describe("exam result schema", () => {
  const valid = {
    studentId: "student-1",
    subjectId: "c10-maths",
    examTitle: "Mid-Term 2026",
    examDate: "2026-03-12",
    marksObtained: 86,
    maxMarks: 100,
  };

  it("coerces numbers and defaults", () => {
    const out = createExamResultSchema.parse({
      ...valid,
      marksObtained: "86",
      maxMarks: "100",
    });
    expect(out).toMatchObject({
      marksObtained: 86,
      maxMarks: 100,
      publish: false,
      remarks: "",
    });
  });

  it("rejects marks above the maximum", () => {
    expect(
      createExamResultSchema.safeParse({ ...valid, marksObtained: 101 }).success
    ).toBe(false);
  });

  it("rejects a malformed exam date", () => {
    expect(
      createExamResultSchema.safeParse({ ...valid, examDate: "12-03-2026" }).success
    ).toBe(false);
  });

  it("requires an exam title when publishing", () => {
    expect(publishResultsSchema.safeParse({ examTitle: "" }).success).toBe(false);
    expect(publishResultsSchema.safeParse({ examTitle: "Mid-Term 2026" }).success).toBe(true);
  });
});

describe("announcement schema", () => {
  it("defaults audience, category and pin state", () => {
    const out = createAnnouncementSchema.parse({
      title: "Holiday notice",
      body: "School remains closed on Friday.",
    });
    expect(out).toMatchObject({
      audience: "all",
      category: "general",
      pinned: false,
    });
  });

  it("rejects an unknown category", () => {
    expect(
      createAnnouncementSchema.safeParse({
        title: "Notice",
        body: "Body",
        category: "sports",
      }).success
    ).toBe(false);
  });
});

describe("faculty doubt schemas", () => {
  it("accepts a plain answer and defaults resolve to false", () => {
    expect(answerDoubtSchema.parse({ answer: "Multiply both sides by 2." })).toMatchObject({
      answer: "Multiply both sides by 2.",
      resolve: false,
    });
  });

  it("rejects an empty answer", () => {
    expect(answerDoubtSchema.safeParse({ answer: " " }).success).toBe(false);
  });

  it("only allows known doubt statuses in the queue filter", () => {
    expect(facultyDoubtListQuerySchema.safeParse({ status: "escalated" }).success).toBe(true);
    expect(facultyDoubtListQuerySchema.safeParse({ status: "closed" }).success).toBe(false);
  });
});

describe("faculty class activity schemas", () => {
  const valid = {
    title: "Weekend test · Fractions",
    classId: "class-8",
    dueAt: "2026-03-14T23:59:00.000Z",
  };

  it("defaults kind, status and instructions", () => {
    const out = createTaskSchema.parse(valid);
    expect(out).toMatchObject({
      kind: "activity",
      status: "published",
      description: "",
    });
  });

  it("accepts quizzes and tests", () => {
    expect(createTaskSchema.parse({ ...valid, kind: "quiz" }).kind).toBe("quiz");
    expect(createTaskSchema.parse({ ...valid, kind: "test" }).kind).toBe("test");
  });

  it("rejects an unknown activity kind", () => {
    expect(createTaskSchema.safeParse({ ...valid, kind: "exam" }).success).toBe(false);
  });

  it("rejects a malformed due date and blank title", () => {
    expect(createTaskSchema.safeParse({ ...valid, dueAt: "next friday" }).success).toBe(false);
    expect(createTaskSchema.safeParse({ ...valid, title: " " }).success).toBe(false);
  });

  it("requires at least one update field", () => {
    expect(updateTaskSchema.safeParse({}).success).toBe(false);
    expect(updateTaskSchema.safeParse({ status: "archived" }).success).toBe(true);
  });

  it("limits the task filter to known statuses", () => {
    expect(facultyTaskListQuerySchema.safeParse({ status: "draft" }).success).toBe(true);
    expect(facultyTaskListQuerySchema.safeParse({ status: "closed" }).success).toBe(false);
  });

  it("grades between 0 and 100 with optional feedback", () => {
    expect(gradeSubmissionSchema.parse({ score: "88" })).toMatchObject({
      score: 88,
      feedback: "",
    });
    expect(gradeSubmissionSchema.safeParse({ score: 101 }).success).toBe(false);
    expect(gradeSubmissionSchema.safeParse({ score: -1 }).success).toBe(false);
  });
});

describe("faculty study material schemas", () => {
  it("accepts an upload with an optional description", () => {
    const out = facultyUploadMaterialSchema.parse({
      subject_id: "c8-maths",
      title: "Algebra practice sheets",
    });
    expect(out).toMatchObject({ subject_id: "c8-maths", description: "" });
  });

  it("rejects an upload without a subject or title", () => {
    expect(facultyUploadMaterialSchema.safeParse({ title: "Notes" }).success).toBe(false);
    expect(facultyUploadMaterialSchema.safeParse({ subject_id: "c8-maths" }).success).toBe(false);
  });

  it("requires at least one material update field", () => {
    expect(facultyUpdateMaterialSchema.safeParse({}).success).toBe(false);
    expect(facultyUpdateMaterialSchema.safeParse({ is_active: "false" }).success).toBe(true);
  });

  it("accepts list filters but no unknown status field", () => {
    expect(facultyListMaterialsQuerySchema.safeParse({ classId: "class-8" }).success).toBe(true);
    expect(facultyListMaterialsQuerySchema.safeParse({ subjectId: "c8-maths" }).success).toBe(true);
  });
});
