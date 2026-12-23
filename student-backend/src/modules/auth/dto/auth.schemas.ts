import { z } from "zod";
import { validPassword, PASSWORD_POLICY_MESSAGE } from "../../../common/password-policy";
const password = z.string().min(10).max(72).refine(validPassword, PASSWORD_POLICY_MESSAGE);

export const loginBodySchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(1).max(128),
});

export const refreshBodySchema = z.object({
  refreshToken: z.string().trim().min(1).max(512),
});

export const linkSiblingBodySchema = loginBodySchema;

export const switchSiblingBodySchema = z.object({
  studentId: z.string().trim().min(1).max(120),
  refreshToken: z.string().trim().min(1).max(512).optional(),
});

export type LoginBody = z.infer<typeof loginBodySchema>;
export type RefreshBody = z.infer<typeof refreshBodySchema>;
export type LinkSiblingBody = z.infer<typeof linkSiblingBodySchema>;
export type SwitchSiblingBody = z.infer<typeof switchSiblingBodySchema>;

export const forgotPasswordBodySchema = z.object({
  email: z.string().trim().email().max(255),
});

export const resetPasswordBodySchema = z.object({
  email: z.string().trim().email().max(255),
  otp: z.string().trim().regex(/^\d{6}$/, "Code must be 6 digits"),
  newPassword: password,
});

export type ForgotPasswordBody = z.infer<typeof forgotPasswordBodySchema>;
export type ResetPasswordBody = z.infer<typeof resetPasswordBodySchema>;
export const privacyConsentBodySchema = z.object({
  version: z.string().trim().min(1).max(40),
});
export type PrivacyConsentBody = z.infer<typeof privacyConsentBodySchema>;
export const verifyEmailBodySchema = z.object({
  email: z.string().trim().email().max(255),
  otp: z.string().trim().regex(/^\d{6}$/),
});
export type VerifyEmailBody = z.infer<typeof verifyEmailBodySchema>;
