import {
  BadRequestException,
  HttpException,
  Inject,
  Injectable,
} from "@nestjs/common";
import bcrypt from "bcrypt";
import { newId } from "../../common/ids";
import { DbService, SQL_NOW_UTC } from "../../db/db.service";
import { isAdmin } from "../auth/roles";
import {
  buildCsvTemplate,
  buildXlsxTemplate,
  parseSpreadsheetUpload,
} from "./bulk-import.parser";
import {
  bulkStudentRowSchema,
  bulkTeacherRowSchema,
  type BulkImportCommitResult,
  type BulkImportFormat,
  type BulkImportOptions,
  type BulkImportPreviewResult,
  type BulkImportRole,
  type BulkPreviewRow,
} from "./dto/bulk-import.schemas";
import type { CreateStudentInput, CreateTeacherInput } from "./dto/staff.schemas";

type PrincipalActor = {
  id: string;
  role: string;
  email: string;
  emailVerifiedAt: Date | null;
  schoolId: string | null;
  schoolName: string | null;
  district: string | null;
  schoolCode: string | null;
};

type ValidatedStudentRow = {
  rowNumber: number;
  data: CreateStudentInput;
  classId: string;
};

type ValidatedTeacherRow = {
  rowNumber: number;
  data: CreateTeacherInput;
};

type PreparedImport = {
  actor: PrincipalActor & { schoolId: string; schoolName: string };
  preview: BulkImportPreviewResult;
  validStudents: ValidatedStudentRow[];
  validTeachers: ValidatedTeacherRow[];
};

const BCRYPT_ROUNDS = 10;
const HASH_CONCURRENCY = 8;
const DB_INSERT_CHUNK_SIZE = 100;

function parseGradeValue(raw: string): number | string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const exact = trimmed.match(/^(?:class|grade|std|standard)?\s*(\d{1,2})(?:st|nd|rd|th)?$/i);
  if (exact) return Number(exact[1]);
  return trimmed;
}

function formatZodErrorMessage(path: PropertyKey[], message: string): string {
  const field = path.length > 0 ? String(path[0]) : "row";
  switch (field) {
    case "name":
      return `Name: ${message}`;
    case "email":
      return `Email: ${message}`;
    case "password":
      return `Password: ${message}`;
    case "grade":
      return "Grade must be a whole number between 6 and 10.";
    case "section":
      return "Section must be a single letter (A–Z).";
    case "medium":
      return "Medium must be ENGLISH, TELUGU, or URDU.";
    case "parentPhone":
      return `Parent phone: ${message}`;
    case "designation":
      return `Designation: ${message}`;
    case "phone":
      return `Phone: ${message}`;
    default:
      return `${field}: ${message}`;
  }
}

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  async function worker() {
    while (true) {
      const idx = nextIndex++;
      if (idx >= items.length) return;
      results[idx] = await fn(items[idx], idx);
    }
  }

  const workers = Array.from(
    { length: Math.min(concurrency, items.length) },
    () => worker(),
  );
  await Promise.all(workers);
  return results;
}

@Injectable()
export class BulkImportService {
  constructor(@Inject(DbService) private readonly db: DbService) {}

  private fail(message: string, status: number): never {
    throw new HttpException({ error: message }, status);
  }

  private async resolvePrincipal(
    actorId: string,
  ): Promise<PrincipalActor & { schoolId: string; schoolName: string }> {
    const actor = await this.db.queryOne<PrincipalActor>(
      `SELECT u."id", u."role", u."email", u."emailVerifiedAt",
              p."schoolId", s."name" AS "schoolName", s."district", s."udiseCode" AS "schoolCode"
         FROM "User" u
         LEFT JOIN "AdminProfile" p ON p."userId" = u."id"
         LEFT JOIN "School" s ON s."id" = p."schoolId"
        WHERE u."id" = $1`,
      [actorId],
    );
    if (!actor || !isAdmin({ role: actor.role }) || !actor.emailVerifiedAt) {
      this.fail("Only a principal or administrator can bulk import accounts.", 403);
    }
    if (!actor.schoolId || !actor.schoolName) {
      this.fail("Your account must be linked to a school to import accounts.", 403);
    }
    return actor as PrincipalActor & { schoolId: string; schoolName: string };
  }

  async generateTemplate(
    role: BulkImportRole,
    format: BulkImportFormat,
  ): Promise<{ buffer: Buffer; filename: string; contentType: string }> {
    const slug = role === "STUDENT" ? "students" : "teachers";
    if (format === "xlsx") {
      const buffer = await buildXlsxTemplate(role);
      return {
        buffer,
        filename: `vidya-${slug}-template.xlsx`,
        contentType:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      };
    }
    return {
      buffer: buildCsvTemplate(role),
      filename: `vidya-${slug}-template.csv`,
      contentType: "text/csv; charset=utf-8",
    };
  }

  async previewImport(
    actorId: string,
    options: BulkImportOptions,
    file: { buffer: Buffer; filename: string; mimetype: string },
  ): Promise<BulkImportPreviewResult> {
    const prepared = await this.prepareImport(actorId, options, file);
    return prepared.preview;
  }

  async commitImport(
    actorId: string,
    options: BulkImportOptions,
    file: { buffer: Buffer; filename: string; mimetype: string },
  ): Promise<BulkImportCommitResult> {
    const prepared = await this.prepareImport(actorId, options, file);
    const { actor, preview, validStudents, validTeachers } = prepared;

    const invalidRows = preview.rows.filter((row) => row.status !== "valid");

    if (options.mode === "all_or_nothing" && invalidRows.length > 0) {
      throw new BadRequestException({
        error: `Import cancelled (all-or-nothing mode): ${invalidRows.length} row(s) have errors or already exist.`,
        preview,
      });
    }

    const validCount =
      options.role === "STUDENT" ? validStudents.length : validTeachers.length;

    if (validCount === 0) {
      return {
        role: options.role,
        mode: options.mode,
        fileName: file.filename,
        totalRows: preview.totalRows,
        createdCount: 0,
        skippedCount: invalidRows.length,
        failedCount: 0,
        created: [],
        errors: invalidRows,
      };
    }

    const created: BulkImportCommitResult["created"] = [];
    const conflictRows: BulkPreviewRow[] = [];

    if (options.role === "STUDENT") {
      const hashed = await mapWithConcurrency(
        validStudents,
        HASH_CONCURRENCY,
        async (item) => ({
          ...item,
          id: newId(),
          passwordHash: await bcrypt.hash(item.data.password, BCRYPT_ROUNDS),
        }),
      );

      await this.db.tx(async (client) => {
        for (let i = 0; i < hashed.length; i += DB_INSERT_CHUNK_SIZE) {
          const chunk = hashed.slice(i, i + DB_INSERT_CHUNK_SIZE);
          const userValues: unknown[] = [];
          const userPlaceholders = chunk.map((row, idx) => {
            const base = idx * 6;
            userValues.push(
              row.id,
              row.data.email,
              row.data.name,
              "STUDENT",
              row.passwordHash,
              actor.id,
            );
            return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}::"UserRole", $${base + 5}, ${SQL_NOW_UTC}, $${base + 6})`;
          });

          const inserted = await client.query<{ id: string; email: string }>(
            `INSERT INTO "User" ("id", "email", "name", "role", "passwordHash", "emailVerifiedAt", "createdByUserId")
             VALUES ${userPlaceholders.join(", ")}
             ON CONFLICT ("email") DO NOTHING
             RETURNING "id", "email"`,
            userValues,
          );

          const insertedIds = new Set(inserted.rows.map((r) => r.id));
          const insertedChunk = chunk.filter((row) => insertedIds.has(row.id));

          for (const row of chunk) {
            if (insertedIds.has(row.id)) {
              created.push({
                rowNumber: row.rowNumber,
                id: row.id,
                name: row.data.name,
                email: row.data.email,
                role: "STUDENT",
              });
            } else {
              conflictRows.push({
                rowNumber: row.rowNumber,
                name: row.data.name,
                email: row.data.email,
                grade: row.data.grade,
                section: row.data.section,
                medium: row.data.medium,
                parentPhone: row.data.parentPhone ?? null,
                status: "already_exists",
                errors: ["An account with this email already exists."],
              });
            }
          }

          if (insertedChunk.length > 0) {
            const profileValues: unknown[] = [];
            const profilePlaceholders = insertedChunk.map((row, idx) => {
              const base = idx * 13;
              const [firstName, ...rest] = row.data.name.split(/\s+/);
              profileValues.push(
                newId(),
                row.id,
                actor.schoolId,
                actor.schoolName,
                actor.schoolCode,
                actor.district,
                row.classId,
                firstName,
                rest.join(" "),
                String(row.data.grade),
                row.data.section,
                row.data.medium,
                row.data.parentPhone || null,
              );
              return `($${base + 1},$${base + 2},$${base + 3},$${base + 4},$${base + 5},$${base + 6},$${base + 7},$${base + 8},$${base + 9},$${base + 10},$${base + 11},$${base + 12},$${base + 13},${SQL_NOW_UTC})`;
            });

            await client.query(
              `INSERT INTO "StudentProfile"
               ("id", "userId", "schoolId", "schoolName", "schoolCode", "district", "activeClassId",
                "firstName", "lastName", "grade", "section", "medium", "parentPhone", "updatedAt")
               VALUES ${profilePlaceholders.join(", ")}`,
              profileValues,
            );
          }
        }
      });
    } else {
      const hashed = await mapWithConcurrency(
        validTeachers,
        HASH_CONCURRENCY,
        async (item) => ({
          ...item,
          id: newId(),
          passwordHash: await bcrypt.hash(item.data.password, BCRYPT_ROUNDS),
        }),
      );

      await this.db.tx(async (client) => {
        for (let i = 0; i < hashed.length; i += DB_INSERT_CHUNK_SIZE) {
          const chunk = hashed.slice(i, i + DB_INSERT_CHUNK_SIZE);
          const userValues: unknown[] = [];
          const userPlaceholders = chunk.map((row, idx) => {
            const base = idx * 6;
            userValues.push(
              row.id,
              row.data.email,
              row.data.name,
              "TEACHER",
              row.passwordHash,
              actor.id,
            );
            return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}::"UserRole", $${base + 5}, ${SQL_NOW_UTC}, $${base + 6})`;
          });

          const inserted = await client.query<{ id: string; email: string }>(
            `INSERT INTO "User" ("id", "email", "name", "role", "passwordHash", "emailVerifiedAt", "createdByUserId")
             VALUES ${userPlaceholders.join(", ")}
             ON CONFLICT ("email") DO NOTHING
             RETURNING "id", "email"`,
            userValues,
          );

          const insertedIds = new Set(inserted.rows.map((r) => r.id));
          const insertedChunk = chunk.filter((row) => insertedIds.has(row.id));

          for (const row of chunk) {
            if (insertedIds.has(row.id)) {
              created.push({
                rowNumber: row.rowNumber,
                id: row.id,
                name: row.data.name,
                email: row.data.email,
                role: "TEACHER",
              });
            } else {
              conflictRows.push({
                rowNumber: row.rowNumber,
                name: row.data.name,
                email: row.data.email,
                designation: row.data.designation,
                phone: row.data.phone ?? null,
                status: "already_exists",
                errors: ["An account with this email already exists."],
              });
            }
          }

          if (insertedChunk.length > 0) {
            const profileValues: unknown[] = [];
            const profilePlaceholders = insertedChunk.map((row, idx) => {
              const base = idx * 5;
              profileValues.push(
                newId(),
                row.id,
                actor.schoolId,
                row.data.designation,
                row.data.phone || null,
              );
              return `($${base + 1},$${base + 2},$${base + 3},$${base + 4},$${base + 5},${SQL_NOW_UTC})`;
            });

            await client.query(
              `INSERT INTO "AdminProfile" ("id","userId","schoolId","designation","phone","updatedAt")
               VALUES ${profilePlaceholders.join(", ")}`,
              profileValues,
            );
          }
        }
      });
    }

    const errors = [...invalidRows, ...conflictRows].sort(
      (a, b) => a.rowNumber - b.rowNumber,
    );

    return {
      role: options.role,
      mode: options.mode,
      fileName: file.filename,
      totalRows: preview.totalRows,
      createdCount: created.length,
      skippedCount: errors.length,
      failedCount: 0,
      created,
      errors,
    };
  }

  private async prepareImport(
    actorId: string,
    options: BulkImportOptions,
    file: { buffer: Buffer; filename: string; mimetype: string },
  ): Promise<PreparedImport> {
    const actor = await this.resolvePrincipal(actorId);
    const parsed = await parseSpreadsheetUpload(file);

    const candidateEmails = Array.from(
      new Set(
        parsed.rows
          .map((row) => (row.values.email ?? "").trim().toLowerCase())
          .filter(Boolean),
      ),
    );

    const existingEmails = new Set<string>();
    if (candidateEmails.length > 0) {
      const existing = await this.db.query<{ email: string }>(
        `SELECT LOWER("email") AS email FROM "User" WHERE LOWER("email") = ANY($1::text[])`,
        [candidateEmails],
      );
      for (const row of existing.rows) {
        existingEmails.add(row.email.toLowerCase());
      }
    }

    const classByGrade = new Map<number, string>();
    if (options.role === "STUDENT") {
      const classRows = await this.db.query<{ id: string; grade: number; schoolId: string | null }>(
        `SELECT "id", "grade", "schoolId" FROM "SchoolClass"
          WHERE "schoolId" IS NULL OR "schoolId" = $1
          ORDER BY ("schoolId" IS NULL), "id"`,
        [actor.schoolId],
      );
      for (const cls of classRows.rows) {
        if (!classByGrade.has(cls.grade)) {
          classByGrade.set(cls.grade, cls.id);
        }
      }
    }

    const seenInFile = new Set<string>();
    const previewRows: BulkPreviewRow[] = [];
    const validStudents: ValidatedStudentRow[] = [];
    const validTeachers: ValidatedTeacherRow[] = [];

    let validCount = 0;
    let invalidCount = 0;
    let duplicateInFileCount = 0;
    let existingInDbCount = 0;

    for (const row of parsed.rows) {
      const rawName = (row.values.name ?? "").trim();
      const rawEmail = (row.values.email ?? "").trim().toLowerCase();
      const rawPassword = (row.values.password ?? "").trim() || options.defaultPassword || "";

      if (options.role === "STUDENT") {
        const rawGrade = row.values.grade ?? "";
        const rawSection = (row.values.section ?? "").trim().toUpperCase();
        const rawMedium = (row.values.medium ?? "").trim().toUpperCase() || "ENGLISH";
        const rawParentPhone = (row.values.parentPhone ?? "").trim();

        const result = bulkStudentRowSchema.safeParse({
          name: rawName,
          email: rawEmail,
          password: rawPassword,
          grade: parseGradeValue(rawGrade),
          section: rawSection,
          medium: rawMedium,
          parentPhone: rawParentPhone || undefined,
        });

        const errors: string[] = [];
        let status: BulkPreviewRow["status"] = "valid";

        if (!result.success) {
          status = "invalid";
          for (const issue of result.error.issues) {
            const msg = formatZodErrorMessage(issue.path, issue.message);
            if (!errors.includes(msg)) errors.push(msg);
          }
        } else {
          const classId = classByGrade.get(result.data.grade);
          if (!classId) {
            status = "invalid";
            errors.push(`Grade ${result.data.grade} has not been configured yet.`);
          } else if (seenInFile.has(result.data.email)) {
            status = "duplicate_in_file";
            errors.push("Duplicate email appears earlier in this file.");
          } else if (existingEmails.has(result.data.email)) {
            status = "already_exists";
            errors.push("An account with this email already exists.");
          } else {
            seenInFile.add(result.data.email);
            validStudents.push({ rowNumber: row.rowNumber, data: result.data, classId });
          }
        }

        if (status === "valid") validCount++;
        else if (status === "duplicate_in_file") duplicateInFileCount++;
        else if (status === "already_exists") existingInDbCount++;
        else invalidCount++;

        const parsedGrade = parseGradeValue(rawGrade);
        previewRows.push({
          rowNumber: row.rowNumber,
          name: rawName,
          email: rawEmail,
          grade: typeof parsedGrade === "number" ? parsedGrade : null,
          section: rawSection || null,
          medium: rawMedium || null,
          parentPhone: rawParentPhone || null,
          status,
          errors,
        });
      } else {
        const rawDesignation = (row.values.designation ?? "").trim() || "Teacher";
        const rawPhone = (row.values.phone ?? "").trim();

        const result = bulkTeacherRowSchema.safeParse({
          name: rawName,
          email: rawEmail,
          password: rawPassword,
          designation: rawDesignation,
          phone: rawPhone || undefined,
        });

        const errors: string[] = [];
        let status: BulkPreviewRow["status"] = "valid";

        if (!result.success) {
          status = "invalid";
          for (const issue of result.error.issues) {
            const msg = formatZodErrorMessage(issue.path, issue.message);
            if (!errors.includes(msg)) errors.push(msg);
          }
        } else if (seenInFile.has(result.data.email)) {
          status = "duplicate_in_file";
          errors.push("Duplicate email appears earlier in this file.");
        } else if (existingEmails.has(result.data.email)) {
          status = "already_exists";
          errors.push("An account with this email already exists.");
        } else {
          seenInFile.add(result.data.email);
          validTeachers.push({ rowNumber: row.rowNumber, data: result.data });
        }

        if (status === "valid") validCount++;
        else if (status === "duplicate_in_file") duplicateInFileCount++;
        else if (status === "already_exists") existingInDbCount++;
        else invalidCount++;

        previewRows.push({
          rowNumber: row.rowNumber,
          name: rawName,
          email: rawEmail,
          designation: rawDesignation,
          phone: rawPhone || null,
          status,
          errors,
        });
      }
    }

    return {
      actor,
      preview: {
        role: options.role,
        fileName: file.filename,
        totalRows: parsed.rows.length,
        validCount,
        invalidCount,
        duplicateInFileCount,
        existingInDbCount,
        rows: previewRows,
      },
      validStudents,
      validTeachers,
    };
  }
}
