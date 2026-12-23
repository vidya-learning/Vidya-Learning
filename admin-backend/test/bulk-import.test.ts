import "reflect-metadata";
import { beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcrypt";
import ExcelJS from "exceljs";
import type { DbService } from "../src/db/db.service";
import {
  buildCsvTemplate,
  buildXlsxTemplate,
  escapeCsvCell,
  normalizeHeaderKey,
  parseCsvBuffer,
  parseSpreadsheetUpload,
} from "../src/modules/admin/bulk-import.parser";
import { BulkImportService } from "../src/modules/admin/bulk-import.service";

const principal = {
  id: "principal-1",
  role: "ADMIN",
  email: "principal@school.test",
  emailVerifiedAt: new Date(),
  schoolId: "school-1",
  schoolName: "Vidya High",
  district: "Vizag",
  schoolCode: "VH-001",
};

describe("bulk import parser and templates", () => {
  it("parses RFC 4180 CSV with BOM, quotes, commas, and CRLF", () => {
    const csv = Buffer.from(
      '\uFEFF"Full Name",Email,Password,Grade,Section,Medium,Parent Phone\r\n' +
        '"Sharma, Aarav",aarav@school.test,Pass@1234,8,a,english,9876543210\r\n' +
        '\r\n' +
        '"Priya ""P"" Rao",priya@school.test,Pass@1234,9,B,TELUGU,9123456780\r\n',
      "utf8",
    );
    const rows = parseCsvBuffer(csv);
    expect(rows).toHaveLength(3);
    expect(rows[1][0]).toBe("Sharma, Aarav");
    expect(rows[2][0]).toBe('Priya "P" Rao');
  });

  it("normalizes flexible column headers and does not map role to designation", () => {
    expect(normalizeHeaderKey("Full Name")).toBe("name");
    expect(normalizeHeaderKey("Parent_Phone")).toBe("parentPhone");
    expect(normalizeHeaderKey("Class")).toBe("grade");
    expect(normalizeHeaderKey("Role")).toBe("role");
  });

  it("neutralizes CSV formula injection characters", () => {
    expect(escapeCsvCell("=CMD|' /C calc'!A0")).toBe("'=CMD|' /C calc'!A0");
    expect(escapeCsvCell("+SUM(A1:A2)")).toBe("'+SUM(A1:A2)");
    expect(escapeCsvCell('Hello, "World"')).toBe('"Hello, ""World"""');
  });

  it("rejects legacy .xls files cleanly", async () => {
    await expect(
      parseSpreadsheetUpload({
        buffer: Buffer.from("fake"),
        filename: "students.xls",
        mimetype: "application/vnd.ms-excel",
      }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it("round-trips generated CSV and XLSX templates cleanly", async () => {
    const csvBuf = buildCsvTemplate("STUDENT");
    const parsedCsv = await parseSpreadsheetUpload({
      buffer: csvBuf,
      filename: "students.csv",
      mimetype: "text/csv",
    });
    expect(parsedCsv.rows).toHaveLength(2);
    expect(parsedCsv.rows[0].values).toMatchObject({
      name: "Aarav Sharma",
      email: "aarav.sharma@school.test",
      grade: "8",
      section: "A",
      medium: "ENGLISH",
    });

    const xlsxBuf = await buildXlsxTemplate("TEACHER");
    const parsedXlsx = await parseSpreadsheetUpload({
      buffer: xlsxBuf,
      filename: "teachers.xlsx",
      mimetype: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    expect(parsedXlsx.rows).toHaveLength(2);
    expect(parsedXlsx.rows[0].values).toMatchObject({
      name: "Priya Nair",
      email: "priya.nair@school.test",
      designation: "Mathematics Teacher",
    });
  });

  it("reads numeric Excel phone numbers without scientific notation", async () => {
    const wb = new ExcelJS.Workbook();
    const sheet = wb.addWorksheet("Students");
    sheet.addRow(["name", "email", "password", "grade", "section", "medium", "parentPhone"]);
    sheet.addRow(["Rohan Das", "rohan@school.test", "Pass@1234", 7, "c", "english", 9876543210]);
    const buf = Buffer.from(await wb.xlsx.writeBuffer());
    const parsed = await parseSpreadsheetUpload({
      buffer: buf,
      filename: "students.xlsx",
      mimetype: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    expect(parsed.rows[0].values.parentPhone).toBe("9876543210");
    expect(parsed.rows[0].values.grade).toBe("7");
  });
});

describe("BulkImportService", () => {
  const db = { queryOne: vi.fn(), query: vi.fn(), tx: vi.fn() };
  const client = { query: vi.fn() };
  const service = new BulkImportService(db as unknown as DbService);

  beforeEach(() => {
    vi.resetAllMocks();
    db.queryOne.mockResolvedValue(principal);
    db.tx.mockImplementation((cb: (c: typeof client) => unknown) => cb(client));
    db.query.mockImplementation(async (sql: string) => {
      if (sql.includes('FROM "User"')) {
        return { rows: [{ email: "existing@school.test" }] };
      }
      if (sql.includes('FROM "SchoolClass"')) {
        return {
          rows: [
            { id: "c8-school", grade: 8, schoolId: "school-1" },
            { id: "c8-global", grade: 8, schoolId: null },
            { id: "c9-global", grade: 9, schoolId: null },
          ],
        };
      }
      return { rows: [] };
    });
  });

  it("blocks teachers from bulk importing", async () => {
    db.queryOne.mockResolvedValue({ ...principal, role: "TEACHER" });
    await expect(
      service.previewImport(
        principal.id,
        { role: "STUDENT", mode: "skip_invalid" },
        { buffer: buildCsvTemplate("STUDENT"), filename: "s.csv", mimetype: "text/csv" },
      ),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("classifies valid, invalid, in-file duplicate, and existing DB emails in preview", async () => {
    const csv = Buffer.from(
      "name,email,password,grade,section,medium,parentPhone\n" +
        "Valid Student,valid1@school.test,,Class 8,a,english,9876543210\n" +
        "Duplicate Row,VALID1@school.test,,8,A,ENGLISH,\n" +
        "Already There,existing@school.test,,9,B,TELUGU,\n" +
        "Bad Grade,bad@school.test,,12,A,ENGLISH,\n",
      "utf8",
    );

    const preview = await service.previewImport(
      principal.id,
      { role: "STUDENT", mode: "skip_invalid", defaultPassword: "DefaultPass1!" },
      { buffer: csv, filename: "students.csv", mimetype: "text/csv" },
    );

    expect(preview.totalRows).toBe(4);
    expect(preview.validCount).toBe(1);
    expect(preview.duplicateInFileCount).toBe(1);
    expect(preview.existingInDbCount).toBe(1);
    expect(preview.invalidCount).toBe(1);
    expect(preview.rows.map((r) => r.status)).toEqual([
      "valid",
      "duplicate_in_file",
      "already_exists",
      "invalid",
    ]);
  });

  it("cancels commit in all_or_nothing mode when any row fails", async () => {
    const csv = Buffer.from(
      "name,email,password,grade,section,medium\n" +
        "Good One,good@school.test,Pass@1234,8,A,ENGLISH\n" +
        "Existing One,existing@school.test,Pass@1234,8,A,ENGLISH\n",
      "utf8",
    );

    await expect(
      service.commitImport(
        principal.id,
        { role: "STUDENT", mode: "all_or_nothing" },
        { buffer: csv, filename: "students.csv", mimetype: "text/csv" },
      ),
    ).rejects.toMatchObject({ status: 400 });
    expect(db.tx).not.toHaveBeenCalled();
  });

  it("batch-inserts valid students in skip_invalid mode using school-scoped class and bcrypt hashes", async () => {
    const csv = Buffer.from(
      "name,email,password,grade,section,medium,parentPhone\n" +
        "Aarav One,aarav1@school.test,SecretPass1!,8,a,english,9876543210\n" +
        "Ananya Two,ananya2@school.test,SecretPass2!,9,b,telugu,\n" +
        "Already There,existing@school.test,SecretPass3!,8,A,ENGLISH,\n",
      "utf8",
    );

    client.query.mockImplementation(async (sql: string, params: unknown[]) => {
      if (sql.includes('INSERT INTO "User"')) {
        return {
          rows: [
            { id: params[0] as string, email: params[1] as string },
            { id: params[6] as string, email: params[7] as string },
          ],
        };
      }
      return { rows: [] };
    });

    const res = await service.commitImport(
      principal.id,
      { role: "STUDENT", mode: "skip_invalid" },
      { buffer: csv, filename: "students.csv", mimetype: "text/csv" },
    );

    expect(res.createdCount).toBe(2);
    expect(res.skippedCount).toBe(1);
    expect(res.created[0]).not.toHaveProperty("password");
    expect(res.created[0]).not.toHaveProperty("passwordHash");

    const userInsert = client.query.mock.calls.find(([sql]) =>
      sql.includes('INSERT INTO "User"'),
    )!;
    expect(await bcrypt.compare("SecretPass1!", userInsert[1][4] as string)).toBe(true);
    expect(await bcrypt.compare("SecretPass2!", userInsert[1][10] as string)).toBe(true);

    const profileInsert = client.query.mock.calls.find(([sql]) =>
      sql.includes('INSERT INTO "StudentProfile"'),
    )!;
    // Grade 8 prefers school-specific class over global class
    expect(profileInsert[1][6]).toBe("c8-school");
    expect(profileInsert[1][19]).toBe("c9-global");
  });

  it("batch-inserts valid teachers linked to the principal's school", async () => {
    const csv = Buffer.from(
      "name,email,password,designation,phone\n" +
        "Priya Teacher,priya.t@school.test,,Math Teacher,9876543210\n",
      "utf8",
    );

    client.query.mockImplementation(async (sql: string, params: unknown[]) => {
      if (sql.includes('INSERT INTO "User"')) {
        return { rows: [{ id: params[0] as string, email: params[1] as string }] };
      }
      return { rows: [] };
    });

    const res = await service.commitImport(
      principal.id,
      { role: "TEACHER", mode: "skip_invalid", defaultPassword: "TeachPass1!" },
      { buffer: csv, filename: "teachers.csv", mimetype: "text/csv" },
    );

    expect(res.createdCount).toBe(1);
    expect(res.skippedCount).toBe(0);
    const profileInsert = client.query.mock.calls.find(([sql]) =>
      sql.includes('INSERT INTO "AdminProfile"'),
    )!;
    expect(profileInsert[1][2]).toBe("school-1");
    expect(profileInsert[1][3]).toBe("Math Teacher");
  });
});
