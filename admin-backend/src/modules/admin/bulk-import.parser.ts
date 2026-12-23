import { BadRequestException } from "@nestjs/common";
import ExcelJS from "exceljs";
import type { BulkImportRole } from "./dto/bulk-import.schemas";

export const MAX_BULK_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_BULK_ROWS = 1000;

export const STUDENT_TEMPLATE_HEADERS = [
  "name",
  "email",
  "password",
  "grade",
  "section",
  "medium",
  "parentPhone",
] as const;

export const TEACHER_TEMPLATE_HEADERS = [
  "name",
  "email",
  "password",
  "designation",
  "phone",
] as const;

const HEADER_ALIASES: Record<string, string> = {
  // Common account fields
  name: "name",
  fullname: "name",
  studentname: "name",
  teachername: "name",
  staffname: "name",
  email: "email",
  emailid: "email",
  emailaddress: "email",
  mail: "email",
  password: "password",
  initialpassword: "password",
  pass: "password",
  // Student fields
  grade: "grade",
  class: "grade",
  classgrade: "grade",
  std: "grade",
  standard: "grade",
  section: "section",
  sec: "section",
  division: "section",
  medium: "medium",
  language: "medium",
  parentphone: "parentPhone",
  parentphonenumber: "parentPhone",
  parentmobile: "parentPhone",
  guardianphone: "parentPhone",
  guardianmobile: "parentPhone",
  // Teacher fields (never map "role" so uploaded files cannot override UserRole)
  designation: "designation",
  designationsubject: "designation",
  subject: "designation",
  title: "designation",
  position: "designation",
  department: "designation",
  phone: "phone",
  phonenumber: "phone",
  mobile: "phone",
  mobilenumber: "phone",
  contact: "phone",
  contactnumber: "phone",
};

export function normalizeHeaderKey(raw: string): string {
  const cleaned = raw
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  return HEADER_ALIASES[cleaned] ?? cleaned;
}

/**
 * RFC 4180 CSV parser supporting UTF-8 BOM, CRLF/LF/CR, quoted fields,
 * escaped double quotes (""), and embedded commas/newlines.
 */
export function parseCsvBuffer(buffer: Buffer): string[][] {
  let text = buffer.toString("utf8");
  if (text.charCodeAt(0) === 0xfeff) {
    text = text.slice(1);
  }

  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && text[i + 1] === "\n") {
        i++;
      }
      row.push(field);
      field = "";
      if (row.some((cell) => cell.trim() !== "")) {
        rows.push(row);
      }
      row = [];
    } else {
      field += ch;
    }
  }

  if (inQuotes) {
    throw new BadRequestException({
      error: "Invalid CSV file: an unclosed quoted field was detected.",
    });
  }

  if (field !== "" || row.length > 0) {
    row.push(field);
    if (row.some((cell) => cell.trim() !== "")) {
      rows.push(row);
    }
  }

  return rows;
}

function cellValueToString(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value.trim();
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return "";
    // Preserve integer phone numbers/grades without scientific notation or .0
    if (Number.isInteger(value)) return value.toFixed(0);
    return String(value);
  }
  if (typeof value === "boolean") return value ? "true" : "false";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === "object") {
    if ("richText" in value && Array.isArray(value.richText)) {
      return value.richText.map((part) => part.text ?? "").join("").trim();
    }
    if ("text" in value && typeof value.text === "string") {
      return value.text.trim();
    }
    if ("result" in value && value.result !== undefined) {
      return cellValueToString(value.result as ExcelJS.CellValue);
    }
    if ("error" in value) return "";
  }
  return String(value).trim();
}

function hasZipMagicBytes(buffer: Buffer): boolean {
  return (
    buffer.length >= 4 &&
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    (buffer[2] === 0x03 || buffer[2] === 0x05 || buffer[2] === 0x07) &&
    (buffer[3] === 0x04 || buffer[3] === 0x06 || buffer[3] === 0x08)
  );
}

export async function parseXlsxBuffer(buffer: Buffer): Promise<string[][]> {
  if (!hasZipMagicBytes(buffer)) {
    throw new BadRequestException({
      error: "Invalid Excel (.xlsx) file. Please upload a valid .xlsx workbook.",
    });
  }

  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(buffer as unknown as Parameters<typeof workbook.xlsx.load>[0]);
  } catch {
    throw new BadRequestException({
      error: "Could not read the Excel (.xlsx) file. Verify it is not corrupted or password-protected.",
    });
  }

  const sheet = workbook.worksheets[0];
  if (!sheet || sheet.rowCount === 0) {
    return [];
  }

  const rows: string[][] = [];
  let maxCols = 0;
  sheet.eachRow({ includeEmpty: false }, (row) => {
    const colCount = Math.max(row.cellCount, maxCols);
    if (colCount > maxCols) maxCols = colCount;
  });

  sheet.eachRow({ includeEmpty: false }, (row) => {
    const cells: string[] = [];
    for (let col = 1; col <= maxCols; col++) {
      cells.push(cellValueToString(row.getCell(col).value));
    }
    if (cells.some((cell) => cell !== "")) {
      rows.push(cells);
    }
  });

  return rows;
}

export type ParsedSpreadsheetRow = {
  rowNumber: number;
  values: Record<string, string>;
};

export type ParsedSpreadsheet = {
  headers: string[];
  rows: ParsedSpreadsheetRow[];
};

export function detectSpreadsheetKind(
  filename: string,
  mimetype: string,
): "csv" | "xlsx" {
  const lowerName = (filename || "").toLowerCase().trim();
  const lowerMime = (mimetype || "").toLowerCase().trim();

  if (lowerName.endsWith(".xls")) {
    throw new BadRequestException({
      error: "Legacy .xls files are not supported. Please save your spreadsheet as .xlsx or .csv and try again.",
    });
  }

  if (
    lowerName.endsWith(".xlsx") ||
    lowerMime === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  ) {
    return "xlsx";
  }

  if (
    lowerName.endsWith(".csv") ||
    lowerMime === "text/csv" ||
    lowerMime === "application/csv" ||
    lowerMime === "text/plain"
  ) {
    return "csv";
  }

  throw new BadRequestException({
    error: "Unsupported file format. Please upload a .csv or .xlsx file.",
  });
}

export async function parseSpreadsheetUpload(file: {
  buffer: Buffer;
  filename: string;
  mimetype: string;
}): Promise<ParsedSpreadsheet> {
  if (!file.buffer || file.buffer.length === 0) {
    throw new BadRequestException({ error: "The uploaded file is empty." });
  }
  if (file.buffer.length > MAX_BULK_FILE_BYTES) {
    throw new BadRequestException({
      error: `File is too large. Maximum allowed size is ${MAX_BULK_FILE_BYTES / (1024 * 1024)} MB.`,
    });
  }

  const kind = detectSpreadsheetKind(file.filename, file.mimetype);
  const rawRows =
    kind === "xlsx"
      ? await parseXlsxBuffer(file.buffer)
      : parseCsvBuffer(file.buffer);

  if (rawRows.length === 0) {
    throw new BadRequestException({ error: "The uploaded spreadsheet has no rows." });
  }

  const [headerRow, ...dataRows] = rawRows;
  const headers = headerRow.map((h) => normalizeHeaderKey(h));
  if (!headers.includes("name") || !headers.includes("email")) {
    throw new BadRequestException({
      error: "Missing required column headers. Include at least `name` and `email` (download the template to see all columns).",
    });
  }

  if (dataRows.length === 0) {
    throw new BadRequestException({
      error: "The spreadsheet contains only headers and no data rows to import.",
    });
  }

  if (dataRows.length > MAX_BULK_ROWS) {
    throw new BadRequestException({
      error: `Too many rows (${dataRows.length}). Upload up to ${MAX_BULK_ROWS} rows per file.`,
    });
  }

  const rows: ParsedSpreadsheetRow[] = dataRows.map((cells, index) => {
    const values: Record<string, string> = {};
    for (let col = 0; col < headers.length; col++) {
      const key = headers[col];
      if (!key) continue;
      // Preserve first non-empty value when duplicate header aliases exist
      const cellVal = (cells[col] ?? "").trim();
      if (!(key in values) || (values[key] === "" && cellVal !== "")) {
        values[key] = cellVal;
      }
    }
    return {
      // Spreadsheet row numbers are 1-based and row 1 is the header
      rowNumber: index + 2,
      values,
    };
  });

  return { headers, rows };
}

/**
 * RFC 4180 CSV escaping with formula-injection protection for untrusted values.
 */
export function escapeCsvCell(value: unknown, neutralizeFormula = true): string {
  let str = value === null || value === undefined ? "" : String(value);
  if (neutralizeFormula && str.length > 0 && /^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsvTemplate(role: BulkImportRole): Buffer {
  const headers =
    role === "STUDENT" ? STUDENT_TEMPLATE_HEADERS : TEACHER_TEMPLATE_HEADERS;
  const sampleRows =
    role === "STUDENT"
      ? [
          ["Aarav Sharma", "aarav.sharma@school.test", "Student@123", "8", "A", "ENGLISH", "9876543210"],
          ["Ananya Reddy", "ananya.reddy@school.test", "Student@123", "9", "B", "TELUGU", "9123456780"],
        ]
      : [
          ["Priya Nair", "priya.nair@school.test", "Teacher@123", "Mathematics Teacher", "9876543210"],
          ["Ravi Kumar", "ravi.kumar@school.test", "Teacher@123", "Science Teacher", "9123456780"],
        ];

  const lines = [
    headers.map((h) => escapeCsvCell(h, false)).join(","),
    ...sampleRows.map((row) => row.map((v) => escapeCsvCell(v, false)).join(",")),
  ];
  return Buffer.from(`\uFEFF${lines.join("\r\n")}\r\n`, "utf8");
}

export async function buildXlsxTemplate(role: BulkImportRole): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Vidya Learning";
  workbook.created = new Date();

  const sheetName = role === "STUDENT" ? "Students" : "Teachers";
  const sheet = workbook.addWorksheet(sheetName, {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  if (role === "STUDENT") {
    sheet.columns = [
      { header: "name", key: "name", width: 24 },
      { header: "email", key: "email", width: 30 },
      { header: "password", key: "password", width: 18 },
      { header: "grade", key: "grade", width: 10 },
      { header: "section", key: "section", width: 10 },
      { header: "medium", key: "medium", width: 14 },
      { header: "parentPhone", key: "parentPhone", width: 18 },
    ];
    sheet.addRow({
      name: "Aarav Sharma",
      email: "aarav.sharma@school.test",
      password: "Student@123",
      grade: 8,
      section: "A",
      medium: "ENGLISH",
      parentPhone: "9876543210",
    });
    sheet.addRow({
      name: "Ananya Reddy",
      email: "ananya.reddy@school.test",
      password: "Student@123",
      grade: 9,
      section: "B",
      medium: "TELUGU",
      parentPhone: "9123456780",
    });
  } else {
    sheet.columns = [
      { header: "name", key: "name", width: 24 },
      { header: "email", key: "email", width: 30 },
      { header: "password", key: "password", width: 18 },
      { header: "designation", key: "designation", width: 24 },
      { header: "phone", key: "phone", width: 18 },
    ];
    sheet.addRow({
      name: "Priya Nair",
      email: "priya.nair@school.test",
      password: "Teacher@123",
      designation: "Mathematics Teacher",
      phone: "9876543210",
    });
    sheet.addRow({
      name: "Ravi Kumar",
      email: "ravi.kumar@school.test",
      password: "Teacher@123",
      designation: "Science Teacher",
      phone: "9123456780",
    });
  }

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };
  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFC05A3E" },
  };
  headerRow.alignment = { vertical: "middle", horizontal: "left" };
  headerRow.height = 24;

  const instructions = workbook.addWorksheet("Instructions");
  instructions.columns = [
    { header: "Column", key: "column", width: 18 },
    { header: "Required", key: "required", width: 12 },
    { header: "Rules", key: "rules", width: 64 },
  ];
  const guideHeader = instructions.getRow(1);
  guideHeader.font = { bold: true, color: { argb: "FFFFFFFF" } };
  guideHeader.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF3B2A23" },
  };

  if (role === "STUDENT") {
    instructions.addRows([
      { column: "name", required: "Yes", rules: "Student full name (2-120 characters)." },
      { column: "email", required: "Yes", rules: "Unique email address (used to sign in)." },
      { column: "password", required: "Optional*", rules: "At least 8 characters (max 72 bytes). Leave blank only if you enter a Default Password during upload." },
      { column: "grade", required: "Yes", rules: "Integer between 6 and 10." },
      { column: "section", required: "Yes", rules: "Single uppercase letter A-Z." },
      { column: "medium", required: "Optional", rules: "ENGLISH, TELUGU, or URDU (defaults to ENGLISH)." },
      { column: "parentPhone", required: "Optional", rules: "Valid phone number (6-20 chars)." },
    ]);
  } else {
    instructions.addRows([
      { column: "name", required: "Yes", rules: "Teacher full name (2-120 characters)." },
      { column: "email", required: "Yes", rules: "Unique email address (used to sign in)." },
      { column: "password", required: "Optional*", rules: "At least 8 characters (max 72 bytes). Leave blank only if you enter a Default Password during upload." },
      { column: "designation", required: "Optional", rules: "Role/subject label (2-80 chars, defaults to Teacher)." },
      { column: "phone", required: "Optional", rules: "Valid phone number (6-20 chars)." },
    ]);
  }

  const out = await workbook.xlsx.writeBuffer();
  return Buffer.from(out);
}
