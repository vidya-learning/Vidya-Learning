import { z } from "zod";

const datePattern = /^\d{4}-\d{2}-\d{2}$/;

export const attendanceDateSchema = z
  .string()
  .trim()
  .regex(datePattern, "Expected YYYY-MM-DD");

export const attendanceSessionSchema = z.enum(["morning", "afternoon"]);

export const rosterQuerySchema = z.object({
  classId: z.string().trim().min(1).max(120),
  date: attendanceDateSchema.optional(),
  section: z.string().trim().max(10).optional(),
});

export const markAttendanceSchema = z.object({
  classId: z.string().trim().min(1).max(120),
  date: attendanceDateSchema,
  session: attendanceSessionSchema,
  entries: z
    .array(
      z.object({
        studentId: z.string().trim().min(1).max(120),
        present: z.boolean(),
      })
    )
    .min(1)
    .max(300),
}).superRefine((input, ctx) => {
  if (new Set(input.entries.map((entry) => entry.studentId)).size !== input.entries.length) {
    ctx.addIssue({ code: "custom", path: ["entries"], message: "Student ids must be unique" });
  }
});

export const myAttendanceQuerySchema = z.object({
  days: z.coerce.number().int().min(7).max(365).optional(),
  month: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}$/, "Expected YYYY-MM")
    .optional(),
});

export type AttendanceSession = z.infer<typeof attendanceSessionSchema>;
export type RosterQuery = z.infer<typeof rosterQuerySchema>;
export type MarkAttendanceInput = z.infer<typeof markAttendanceSchema>;
export type MyAttendanceQuery = z.infer<typeof myAttendanceQuerySchema>;
