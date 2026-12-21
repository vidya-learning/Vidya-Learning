import { z } from "zod";

const datePattern = /^\d{4}-\d{2}-\d{2}$/;

export const examDateSchema = z
  .string()
  .trim()
  .regex(datePattern, "Expected YYYY-MM-DD");

export const createExamResultSchema = z
  .object({
    studentId: z.string().trim().min(1).max(120),
    subjectId: z.string().trim().min(1).max(120).optional().or(z.literal("")),
    classId: z.string().trim().min(1).max(120).optional().or(z.literal("")),
    examTitle: z.string().trim().min(2).max(120),
    examDate: examDateSchema,
    marksObtained: z.coerce.number().min(0).max(10000),
    maxMarks: z.coerce.number().positive().max(10000).default(100),
    remarks: z.string().trim().max(1000).optional().default(""),
    publish: z.boolean().optional().default(false),
  })
  .refine((value) => value.marksObtained <= value.maxMarks, {
    message: "marksObtained cannot exceed maxMarks",
    path: ["marksObtained"],
  });
export type CreateExamResultInput = z.infer<typeof createExamResultSchema>;

export const staffResultListQuerySchema = z.object({
  classId: z.string().trim().min(1).max(120).optional(),
  examTitle: z.string().trim().min(1).max(120).optional(),
});
export type StaffResultListQuery = z.infer<typeof staffResultListQuerySchema>;

export const publishResultsSchema = z.object({
  examTitle: z.string().trim().min(1).max(120),
  classId: z.string().trim().min(1).max(120).optional().or(z.literal("")),
});
export type PublishResultsInput = z.infer<typeof publishResultsSchema>;
