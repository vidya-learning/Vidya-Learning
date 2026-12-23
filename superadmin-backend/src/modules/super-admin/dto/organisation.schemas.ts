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

// Base name used in org domain (e.g. "zphs1234" -> zphs1234.org). Immutable after creation.
export const shortNameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, "Short name must be at least 2 characters")
  .max(8, "Short name must be at most 8 characters")
  .regex(/^[a-z][a-z0-9]*$/, "Use letters/numbers, start with a letter");

const organisationFieldsSchema = z.object({
  schoolName: z.string().trim().min(2).max(160),
  principalName: z.string().trim().min(2).max(120),
  schoolCode: z.string().trim().min(4).max(40),
  board: z.enum(BOARD_VALUES),
  customBoard: z.string().trim().max(80).optional().or(z.literal("")),
  district: z.string().trim().min(2).max(120),
  state: z.string().trim().min(2).max(80),
  mandal: z.string().trim().min(2).max(120),
  address: z.string().trim().min(5).max(300),
  pincode: z.string().trim().regex(/^[0-9]{6}$/, "Pincode must be 6 digits"),
  contactEmail: z.string().trim().email().max(255),
  contactPhone: z
    .string()
    .trim()
    .min(6)
    .max(20)
    .regex(/^[+()\d\s-]{6,20}$/, "Enter a valid phone number"),
});

/** Input for a Super Admin creating an organisation (school) + principal account. */
export const createOrganisationSchema = organisationFieldsSchema
  .extend({
    shortName: shortNameSchema,
  })
  .superRefine((value, ctx) => {
    if (value.board === "OTHER" && !value.customBoard?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["customBoard"],
        message: "Board name is required when board is Other",
      });
    }
  });

export type CreateOrganisationInput = z.infer<typeof createOrganisationSchema>;

/** Input for updating an existing organisation (no org domain / principal account changes). */
export const updateOrganisationSchema = organisationFieldsSchema.superRefine(
  (value, ctx) => {
    if (value.board === "OTHER" && !value.customBoard?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["customBoard"],
        message: "Board name is required when board is Other",
      });
    }
  }
);

export type UpdateOrganisationInput = z.infer<typeof updateOrganisationSchema>;

export const organisationIdParamSchema = z.object({
  id: z.string().trim().min(1),
});
export type OrganisationIdParam = z.infer<typeof organisationIdParamSchema>;

export const suggestShortNameQuerySchema = z.object({
  schoolName: z.string().trim().min(1).max(160),
  shortName: z.string().trim().max(8).optional(),
});
export type SuggestShortNameQuery = z.infer<typeof suggestShortNameQuerySchema>;
