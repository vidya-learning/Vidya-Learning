import { z } from "zod";

const id = z.string().trim().min(1).max(100);
export const accountQuerySchema = z.object({
  schoolId: id.optional(), classId: id.optional(),
  role: z.enum(["STUDENT", "TEACHER"]).optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
});
export const updateAccountSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  email: z.string().trim().email().max(254).transform(v => v.toLowerCase()).optional(),
  classId: id.optional(),
  section: z.string().trim().max(20).optional(),
  isActive: z.boolean().optional(),
}).strict().refine(v => Object.keys(v).length > 0, "Provide an update");
export const resetPasswordSchema = z.object({
  password: z.string().min(8).max(72).regex(/[A-Z]/).regex(/[a-z]/).regex(/[0-9]/)
    .refine(value => Buffer.byteLength(value, "utf8") <= 72, "Password must be at most 72 UTF-8 bytes"),
}).strict();
export const assignmentSchema = z.object({
  teacherId: id, classId: id, subjectId: id, schoolId: id.optional(),
}).strict();
export const settingsSchema = z.object({ organisationSignupEnabled: z.boolean() }).strict();
export const eventQuerySchema = z.object({
  outcome: z.enum(["success", "failure"]).optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
});
export type AccountQuery = z.infer<typeof accountQuerySchema>;
export type AccountUpdate = z.infer<typeof updateAccountSchema>;
export type AssignmentInput = z.infer<typeof assignmentSchema>;
