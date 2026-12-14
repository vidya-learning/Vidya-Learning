import { z } from "zod";

/** Login body for the single platform super administrator. */
export const superAdminLoginBodySchema = z
  .object({
    email: z.string().trim().email().max(255),
    password: z.string().min(1).max(128),
  })
  .strict();

export type SuperAdminLoginBody = z.infer<typeof superAdminLoginBodySchema>;
