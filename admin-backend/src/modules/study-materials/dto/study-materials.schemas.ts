import { z } from "zod";

const pagination = {
  page: z.coerce.number().int().min(1).max(100000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};

const resourceId = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .regex(/^[A-Za-z0-9_-]+$/, "Invalid id");

const displayTitle = z.string().trim().min(1, "Title is required").max(255);
const description = z.string().trim().max(2000).optional().default("");

export const studentListQuerySchema = z.object(pagination);
export type StudentListQuery = z.infer<typeof studentListQuerySchema>;

/** Multipart fields for faculty uploads; the class is derived from the subject. */
export const facultyUploadMaterialSchema = z.object({
  subject_id: resourceId,
  title: displayTitle,
  description,
});
export type FacultyUploadMaterialInput = z.infer<typeof facultyUploadMaterialSchema>;

export const facultyUpdateMaterialSchema = z
  .object({
    title: displayTitle.optional(),
    subject_id: resourceId.optional(),
    subjectId: resourceId.optional(),
    description: z.string().trim().max(2000).optional(),
    is_active: z.union([z.boolean(), z.enum(["true", "false", "1", "0"])]).optional(),
    isActive: z.union([z.boolean(), z.enum(["true", "false", "1", "0"])]).optional(),
  })
  .refine(
    (value) =>
      value.title !== undefined ||
      value.subject_id !== undefined ||
      value.subjectId !== undefined ||
      value.description !== undefined ||
      value.is_active !== undefined ||
      value.isActive !== undefined,
    { message: "At least one field must be provided" }
  );
export type FacultyUpdateMaterialInput = z.infer<typeof facultyUpdateMaterialSchema>;

export const facultyListMaterialsQuerySchema = z.object({
  classId: resourceId.optional(),
  subjectId: resourceId.optional(),
  search: z.string().trim().max(120).optional(),
});
export type FacultyListMaterialsQuery = z.infer<typeof facultyListMaterialsQuerySchema>;
