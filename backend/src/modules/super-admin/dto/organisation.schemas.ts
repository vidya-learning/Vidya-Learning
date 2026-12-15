import { z } from "zod";

/** Boards an organisation can be affiliated to (extensible). */
export const BOARD_VALUES = [
  "CBSE",
  "ICSE",
  "AP_STATE_BOARD",
  "TS_STATE_BOARD",
  "TN_STATE_BOARD",
  "KA_STATE_BOARD",
  "KL_STATE_BOARD",
  "MH_STATE_BOARD",
  "OTHER",
] as const;
export type BoardCode = (typeof BOARD_VALUES)[number];

const optionalText = (max: number) =>
  z.string().trim().max(max).optional().or(z.literal(""));

/** Input for a Super Admin creating an organisation (school). */
export const createOrganisationSchema = z.object({
  schoolName: z.string().trim().min(2).max(160),
  principalName: z.string().trim().min(2).max(120),
  schoolCode: z.string().trim().min(4).max(40).optional().or(z.literal("")),
  board: z.enum(BOARD_VALUES),
  district: z.string().trim().min(2).max(120),
  state: z.string().trim().min(2).max(80),
  mandal: optionalText(120),
  address: optionalText(300),
  pincode: z
    .string()
    .trim()
    .regex(/^[0-9]{6}$/, "Pincode must be 6 digits")
    .optional()
    .or(z.literal("")),
  contactEmail: z.string().trim().email().max(255).optional().or(z.literal("")),
  contactPhone: z
    .string()
    .trim()
    .max(20)
    .refine(
      (v) => !v || /^[+()\d\s-]{6,20}$/.test(v),
      "Enter a valid phone number"
    )
    .optional()
    .or(z.literal("")),
});

export type CreateOrganisationInput = z.infer<typeof createOrganisationSchema>;
