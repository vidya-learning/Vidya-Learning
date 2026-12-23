import { z } from "zod";
import { validPassword, PASSWORD_POLICY_MESSAGE } from "../../../common/password-policy";

/**
 * Public admin signup creates the organisation (school) and its first
 * Admin / Principal account. Faculty accounts are created later by the admin.
 */
export const adminSignupBodySchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(255),
  password: z.string().min(10).max(72).refine(validPassword, PASSWORD_POLICY_MESSAGE),
  phone: z.string().trim().min(6).max(20).optional(),
  schoolName: z.string().trim().min(2).max(160),
  schoolCode: z.string().trim().min(4).max(40).optional(),
  district: z.string().trim().min(2).max(120),
  mandal: z.string().trim().max(120).optional(),
  address: z.string().trim().max(300).optional(),
  designation: z.string().trim().min(2).max(80).optional(),
});

export const adminLoginBodySchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(1).max(128),
});

export const adminRefreshBodySchema = z.object({
  refreshToken: z.string().trim().min(1).max(512),
});
export const adminVerifyEmailBodySchema = z.object({
  email: z.string().trim().email().max(255),
  otp: z.string().trim().regex(/^\d{6}$/),
});

export type AdminSignupBody = z.infer<typeof adminSignupBodySchema>;
export type AdminLoginBody = z.infer<typeof adminLoginBodySchema>;
export type AdminRefreshBody = z.infer<typeof adminRefreshBodySchema>;
export type AdminVerifyEmailBody = z.infer<typeof adminVerifyEmailBodySchema>;
