import { z } from "zod";

const id = z.string().trim().min(1).max(100);
export const accountQuerySchema = z.object({
  schoolId: id.optional(), classId: id.optional(),
  section: z.string().trim().max(20).optional(),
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
export const updateSchoolSchema = z.object({
  name: z.string().trim().min(2).max(120),
  udiseCode: z.string().trim().min(2).max(50),
  board: z.string().trim().min(2).max(50).optional(),
  district: z.string().trim().min(2).max(100),
  mandal: z.string().trim().max(100).optional(),
  address: z.string().trim().max(300).optional(),
  state: z.string().trim().max(100).optional(),
  pincode: z.string().trim().max(20).optional(),
  contactEmail: z.string().trim().email().max(254).optional().or(z.literal("")),
  contactPhone: z.string().trim().max(30).optional(),
}).strict();
export const createClassSchema = z.object({
  grade: z.coerce.number().int().min(1).max(20),
  title: z.string().trim().min(1).max(100),
  subtitle: z.string().trim().max(100).optional(),
  badge: z.string().trim().max(30).optional(),
}).strict();
export const updateClassSchema = createClassSchema.partial().refine(v => Object.keys(v).length > 0, "Provide a class update");
export const createSectionSchema = z.object({
  classId: id,
  name: z.string().trim().min(1).max(30),
}).strict();
export const createSubjectSchema = z.object({
  classId: id,
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(300).optional(),
}).strict();
export const updateSubjectSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(300).optional(),
}).strict().refine(v => Object.keys(v).length > 0, "Provide a subject update");
export type AccountQuery = z.infer<typeof accountQuerySchema>;
export type AccountUpdate = z.infer<typeof updateAccountSchema>;
export type AssignmentInput = z.infer<typeof assignmentSchema>;
export type UpdateSchoolInput = z.infer<typeof updateSchoolSchema>;
export type CreateClassInput = z.infer<typeof createClassSchema>;
export type UpdateClassInput = z.infer<typeof updateClassSchema>;
export type CreateSectionInput = z.infer<typeof createSectionSchema>;
export type CreateSubjectInput = z.infer<typeof createSubjectSchema>;
export type UpdateSubjectInput = z.infer<typeof updateSubjectSchema>;

