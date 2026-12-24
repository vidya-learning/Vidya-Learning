import { z } from "zod";
import { validPassword, PASSWORD_POLICY_MESSAGE } from "../../../common/password-policy";

const RESERVED_USERNAME_KEYWORDS = ["principal", "admin"];

const hasReservedKeyword = (value: string) => {
  const compact = value.toLowerCase().replace(/[^a-z0-9]/g, "");
  return RESERVED_USERNAME_KEYWORDS.some((k) => compact.includes(k.replace(/[^a-z0-9]/g, "")));
};

const email = z.string().trim().email().max(255).toLowerCase();
const password = z.string().min(10).max(72).refine(validPassword, PASSWORD_POLICY_MESSAGE)
  .refine(value => Buffer.byteLength(value, "utf8") <= 72, "Password must be at most 72 UTF-8 bytes");
const phone = z.string().trim().max(20)
  .refine(value => !value || /^[+()\d\s-]{6,20}$/.test(value), "Enter a valid phone number");
const username = z.string().trim().toLowerCase().min(2).max(31)
  .regex(/^[a-z0-9][a-z0-9._-]*$/, "Use letters/numbers, dot, underscore or hyphen")
  .refine((v) => !hasReservedKeyword(v), "Username cannot include reserved words like admin or principal");
const account = {
  name: z.string().trim().min(2).max(120),
  username,
  password,
};
export const createStudentSchema = z.object({
  ...account,
  grade: z.number().int().min(6).max(10),
  section: z.string().trim().toUpperCase().regex(/^[A-Z]$/),
  medium: z.enum(["ENGLISH", "TELUGU", "URDU"]).default("ENGLISH"),
  parentPhone: phone.optional(),
}).strict();
export const createTeacherSchema = z.object({
  ...account,
  designation: z.string().trim().min(2).max(80).default("Teacher"),
  phone: phone.optional(),
}).strict();
export const updateStaffProfileSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email,
  designation: z.string().trim().min(2).max(80),
  phone,
  currentPassword: z.string().min(1).max(128).optional(),
  newPassword: password.optional(),
}).strict();
export const bulkCreateAccountsSchema = z.object({
  role: z.enum(["STUDENT", "TEACHER"]),
  accounts: z.array(z.unknown()).min(1).max(500),
}).strict();
export type CreateStudentInput = z.infer<typeof createStudentSchema>;
export type CreateTeacherInput = z.infer<typeof createTeacherSchema>;
export type UpdateStaffProfileInput = z.infer<typeof updateStaffProfileSchema>;
export type BulkCreateAccountsInput = z.infer<typeof bulkCreateAccountsSchema>;
