import { z } from "zod";

export const DOUBT_STATUSES = ["open", "escalated", "answered", "resolved"] as const;
export const TASK_SUBMISSION_STATUSES = ["pending", "submitted", "late", "graded"] as const;
export const ASSIGNMENT_STATUSES = ["draft", "published", "archived"] as const;
export const TASK_KINDS = ["activity", "quiz", "test"] as const;

export type DoubtStatus = (typeof DOUBT_STATUSES)[number];
export type TaskSubmissionStatus = (typeof TASK_SUBMISSION_STATUSES)[number];
export type AssignmentStatus = (typeof ASSIGNMENT_STATUSES)[number];
export type TaskKind = (typeof TASK_KINDS)[number];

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

// ------------------------------------------------- faculty class activities --

const optionalId = z.string().trim().min(1).optional().or(z.literal(""));

const taskTitle = z.string().trim().min(2, "Give the activity a title").max(160);
const taskDescription = z.string().trim().max(5000).optional().default("");
const taskDueAt = z
  .string()
  .trim()
  .refine((value) => !Number.isNaN(Date.parse(value)), "Enter a valid due date and time")
  .transform((value) => new Date(value).toISOString());

export const createTaskSchema = z.object({
  title: taskTitle,
  description: taskDescription,
  classId: z.string().trim().min(1, "Pick a class"),
  subjectId: optionalId,
  kind: z.enum(TASK_KINDS).optional().default("activity"),
  dueAt: taskDueAt,
  status: z.enum(["draft", "published"]).optional().default("published"),
});
export type CreateTaskInput = z.infer<typeof createTaskSchema>;

export const updateTaskSchema = z
  .object({
    title: taskTitle.optional(),
    description: z.string().trim().max(5000).optional(),
    classId: optionalId,
    subjectId: optionalId,
    kind: z.enum(TASK_KINDS).optional(),
    dueAt: z
      .string()
      .trim()
      .refine((value) => !Number.isNaN(Date.parse(value)), "Enter a valid due date and time")
      .transform((value) => new Date(value).toISOString())
      .optional(),
    status: z.enum(ASSIGNMENT_STATUSES).optional(),
  })
  .refine(
    (value) =>
      value.title !== undefined ||
      value.description !== undefined ||
      value.classId !== undefined ||
      value.subjectId !== undefined ||
      value.kind !== undefined ||
      value.dueAt !== undefined ||
      value.status !== undefined,
    { message: "At least one field must be provided" }
  );
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;

export const facultyTaskListQuerySchema = z.object({
  status: z.enum(ASSIGNMENT_STATUSES).optional(),
  classId: optionalId,
});
export type FacultyTaskListQuery = z.infer<typeof facultyTaskListQuerySchema>;

export const gradeSubmissionSchema = z.object({
  score: z.coerce.number().int().min(0, "Score cannot be negative").max(100),
  feedback: z.string().trim().max(2000).optional().default(""),
});
export type GradeSubmissionInput = z.infer<typeof gradeSubmissionSchema>;
