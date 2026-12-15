import { describe, expect, it } from "vitest";
import { gradeForPercentage } from "../src/modules/results/results.service";
import {
  createExamResultSchema,
  publishResultsSchema,
} from "../src/modules/results/dto/results.schemas";
import { createAnnouncementSchema } from "../src/modules/announcements/dto/announcements.schemas";
import {
  answerDoubtSchema,
  facultyDoubtListQuerySchema,
} from "../src/modules/learning/dto/learning.schemas";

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
