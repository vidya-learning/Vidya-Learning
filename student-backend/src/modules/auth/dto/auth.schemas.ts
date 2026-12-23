import { z } from "zod";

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
