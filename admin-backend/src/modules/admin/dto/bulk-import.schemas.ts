import { z } from "zod";
import { createStudentSchema, createTeacherSchema } from "./staff.schemas";

export const BULK_IMPORT_ROLES = ["STUDENT", "TEACHER"] as const;
export type BulkImportRole = (typeof BULK_IMPORT_ROLES)[number];

export const BULK_IMPORT_MODES = ["skip_invalid", "all_or_nothing"] as const;
export type BulkImportMode = (typeof BULK_IMPORT_MODES)[number];

export const BULK_IMPORT_FORMATS = ["csv", "xlsx"] as const;
export type BulkImportFormat = (typeof BULK_IMPORT_FORMATS)[number];

export const bulkImportRoleSchema = z.enum(BULK_IMPORT_ROLES);
export const bulkImportModeSchema = z.enum(BULK_IMPORT_MODES).default("skip_invalid");
export const bulkImportFormatSchema = z.enum(BULK_IMPORT_FORMATS).default("csv");

const optionalDefaultPassword = z
  .string()
  .optional()
  .transform((value) => {
    const trimmed = value?.trim();
    return trimmed ? trimmed : undefined;
  })
  .refine(
    (value) => value === undefined || value.length >= 8,
    "Default password must be at least 8 characters.",
  )
  .refine(
    (value) => value === undefined || Buffer.byteLength(value, "utf8") <= 72,
    "Default password must be at most 72 UTF-8 bytes.",
  );

export const bulkImportTemplateQuerySchema = z.object({
  role: bulkImportRoleSchema,
  format: bulkImportFormatSchema,
});

export const bulkImportOptionsSchema = z.object({
  role: bulkImportRoleSchema,
  mode: bulkImportModeSchema,
  defaultPassword: optionalDefaultPassword,
});

export type BulkImportTemplateQuery = z.infer<typeof bulkImportTemplateQuerySchema>;
export type BulkImportOptions = {
  role: BulkImportRole;
  mode: BulkImportMode;
  defaultPassword?: string;
};

export const bulkStudentRowSchema = createStudentSchema;
export const bulkTeacherRowSchema = createTeacherSchema;

export type BulkRowStatus =
  | "valid"
  | "invalid"
  | "duplicate_in_file"
  | "already_exists"
  | "created"
  | "skipped";

export type BulkPreviewRow = {
  rowNumber: number;
  name: string;
  email: string;
  grade?: number | null;
  section?: string | null;
  medium?: string | null;
  parentPhone?: string | null;
  designation?: string | null;
  phone?: string | null;
  status: BulkRowStatus;
  errors: string[];
};

export type BulkImportPreviewResult = {
  role: BulkImportRole;
  fileName: string;
  totalRows: number;
  validCount: number;
  invalidCount: number;
  duplicateInFileCount: number;
  existingInDbCount: number;
  rows: BulkPreviewRow[];
};

export type BulkImportCommitResult = {
  role: BulkImportRole;
  mode: BulkImportMode;
  fileName: string;
  totalRows: number;
  createdCount: number;
  skippedCount: number;
  failedCount: number;
  created: Array<{
    rowNumber: number;
    id: string;
    name: string;
    email: string;
    role: BulkImportRole;
  }>;
  errors: BulkPreviewRow[];
};
