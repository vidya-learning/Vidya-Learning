import { z } from "zod";

const id = z.string().trim().min(1).max(100);

export const accountQuerySchema = z.object({
  schoolId: id,
  classId: id.optional(),
  section: z.string().trim().max(20).optional(),
  role: z.enum(["STUDENT", "TEACHER"]).optional(),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
});

export const optionsQuerySchema = z.object({
  schoolId: id,
});

export const updateAccountSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()).optional(),
  classId: id.optional(),
  section: z.string().trim().max(20).optional(),
  isActive: z.boolean().optional(),
}).strict().refine((value) => Object.keys(value).length > 0, "Provide an update");

export const resetPasswordSchema = z.object({
  password: z.string().min(8).max(72).regex(/[A-Z]/).regex(/[a-z]/).regex(/[0-9]/)
    .refine((value) => Buffer.byteLength(value, "utf8") <= 72, "Password must be at most 72 UTF-8 bytes"),
}).strict();

export const settingsSchema = z.object({ organisationSignupEnabled: z.boolean() }).strict();
export const eventQuerySchema = z.object({
  outcome: z.enum(["success", "failure"]).optional(),
  page: z.coerce.number().int().min(1).max(100000).default(1),
});
export const notificationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(100000).default(1),
});
export const publishNotificationSchema = z.object({
  title: z.string().trim().min(3).max(120),
  message: z.string().trim().min(3).max(1000),
}).strict();

export type AccountQuery = z.infer<typeof accountQuerySchema>;
export type AccountUpdate = z.infer<typeof updateAccountSchema>;
export type OptionsQuery = z.infer<typeof optionsQuerySchema>;
export type NotificationQuery = z.infer<typeof notificationQuerySchema>;
export type PublishNotificationInput = z.infer<typeof publishNotificationSchema>;
