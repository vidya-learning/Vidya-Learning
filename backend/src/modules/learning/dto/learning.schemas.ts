import { z } from "zod";

export const DOUBT_STATUSES = ["open", "escalated", "answered", "resolved"] as const;
export const TASK_SUBMISSION_STATUSES = ["pending", "submitted", "late", "graded"] as const;
export const ASSIGNMENT_STATUSES = ["draft", "published", "archived"] as const;

export type DoubtStatus = (typeof DOUBT_STATUSES)[number];
export type TaskSubmissionStatus = (typeof TASK_SUBMISSION_STATUSES)[number];
export type AssignmentStatus = (typeof ASSIGNMENT_STATUSES)[number];

export const recordSessionSchema = z.object({
  minutes: z.coerce.number().int().min(1, "At least one minute is required").max(480),
  chapterId: z.string().trim().min(1).optional(),
});
export type RecordSessionInput = z.infer<typeof recordSessionSchema>;

export const submitAssignmentSchema = z.object({
  note: z.string().trim().min(1, "Add a short note about your submission").max(2000),
});
export type SubmitAssignmentInput = z.infer<typeof submitAssignmentSchema>;

/** Multipart fields arrive as strings; the controller normalises them before this parse. */
export const createDoubtSchema = z.object({
  question: z.string().trim().min(8, "Describe your doubt in at least 8 characters").max(500),
  details: z.string().trim().max(5000).optional().default(""),
  classId: z.string().trim().min(1).optional().or(z.literal("")),
  subjectId: z.string().trim().min(1).optional().or(z.literal("")),
  chapterId: z.string().trim().min(1).optional().or(z.literal("")),
  sectionId: z.string().trim().min(1).optional().or(z.literal("")),
  escalate: z.boolean().optional().default(false),
});
export type CreateDoubtInput = z.infer<typeof createDoubtSchema>;

/** Faculty inbox: optional status filter for the school doubt queue. */
export const facultyDoubtListQuerySchema = z.object({
  status: z.enum(DOUBT_STATUSES).optional(),
});
export type FacultyDoubtListQuery = z.infer<typeof facultyDoubtListQuerySchema>;

export const answerDoubtSchema = z.object({
  answer: z
    .string()
    .trim()
    .min(2, "Write a short answer for the student")
    .max(5000),
  resolve: z.boolean().optional().default(false),
});
export type AnswerDoubtInput = z.infer<typeof answerDoubtSchema>;
