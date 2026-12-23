import { HttpException, Inject, Injectable } from "@nestjs/common";
import bcrypt from "bcrypt";
import { randomBytes, randomInt } from "node:crypto";
import { newId } from "../../common/ids";
import { DbService } from "../../db/db.service";
import type { CreateOrganisationInput, UpdateOrganisationInput } from "./dto/organisation.schemas";

const BCRYPT_ROUNDS = 10;

type SchoolRow = {
  id: string;
  orgCode: string;
  orgDomain: string | null;
  name: string;
  udiseCode: string;
  board: string | null;
  principalName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  district: string;
  mandal: string | null;
  address: string | null;
  state: string | null;
  pincode: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

const COLUMNS = `"id","orgCode","orgDomain","name","udiseCode","board","principalName","contactEmail","contactPhone","district","mandal","address","state","pincode","isActive","createdAt","updatedAt"`;

const normalizeSchoolCode = (value: string): string =>
  value.trim().toUpperCase();

export const normalizeShortName = (value: string): string =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 8);

export const buildPrincipalEmail = (orgDomain: string): string =>
  `principal@${orgDomain}`;

const isValidShortName = (value: string): boolean =>
  /^[a-z][a-z0-9]{1,7}$/.test(value);

export const buildOrgDomain = (shortName: string): string =>
  `${normalizeShortName(shortName)}.org`;

const acronymBase = (schoolName: string): string => {
  const words = (schoolName || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  const stop = new Set(["of", "the", "and", "for", "a", "an", "in", "at", "to"]);
  const initials = words.filter((w) => !stop.has(w)).map((w) => w[0]).join("");
  const base = (initials || words.map((w) => w[0]).join("") || "org")
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 4);
  return base.length >= 2 ? base : (base + "org").slice(0, 4);
};

const withNumericSuffix = (base: string): string => {
  const digits = String(randomInt(1000, 10000)); // 4 digits, keeps total <= 8
  const head = base.slice(0, 4).replace(/[^a-z0-9]/g, "") || "org";
  return `${head}${digits}`.slice(0, 8);
};

/** Strong temporary password shown once to the Super Admin. */
export const generateTemporaryPassword = (): string => {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const symbols = "@#%&*!";
  const all = upper + lower + digits + symbols;
  const pick = (chars: string) => chars[randomBytes(1)[0] % chars.length];
  const required = [pick(upper), pick(lower), pick(digits), pick(symbols)];
  const rest = Array.from({ length: 8 }, () => pick(all));
  const chars = [...required, ...rest];
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomBytes(1)[0] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
};

/** Generate the next internal organisation identifier (ORG000001, ...). */
const nextOrgCode = async (
  client: { query: <T>(sql: string, params?: unknown[]) => Promise<{ rows: T[] }> }
): Promise<string> => {
  const { rows } = await client.query<{ next: string }>(`
    SELECT 'ORG' || LPAD(
      (COALESCE(MAX((regexp_match("orgCode", '^ORG([0-9]+)$'))[1]::int), 0) + 1)::text,
      6, '0'
    ) AS next
    FROM "School"
  `);
  return rows[0]?.next ?? "ORG000001";
};

const emptyToNull = (value: string | undefined): string | null => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
};

export const toOrganisationDto = (s: SchoolRow) => ({
  id: s.id,
  orgCode: s.orgCode,
  orgDomain: s.orgDomain,
  schoolName: s.name,
  schoolCode: s.udiseCode,
  board: s.board,
  principalName: s.principalName,
  contactEmail: s.contactEmail,
  contactPhone: s.contactPhone,
  district: s.district,
  mandal: s.mandal,
  address: s.address,
  state: s.state,
  pincode: s.pincode,
  isActive: s.isActive,
  createdAt: s.createdAt,
  updatedAt: s.updatedAt,
});

type DbClient = { query: <T>(sql: string, params?: unknown[]) => Promise<{ rows: T[] }> };

const emailExists = async (client: DbClient, email: string): Promise<boolean> => {
  const { rows } = await client.query<{ id: string }>(
    `SELECT "id" FROM "User" WHERE LOWER("email") = LOWER($1) LIMIT 1`,
    [email]
  );
  return rows.length > 0;
};

const orgDomainExists = async (client: DbClient, orgDomain: string): Promise<boolean> => {
  const { rows } = await client.query<{ id: string }>(
    `SELECT "id" FROM "School" WHERE LOWER("orgDomain") = LOWER($1) LIMIT 1`,
    [orgDomain]
  );
  return rows.length > 0;
};

const suggestFromName = (schoolName: string): string => {
  const base = normalizeShortName(schoolName);
  if (base.length >= 2) return base.slice(0, 8);
  return "school";
};

@Injectable()
export class OrganisationsService {
  constructor(@Inject(DbService) private readonly db: DbService) {}

  private fail(message: string, status: number): never {
    throw new HttpException({ error: message }, status);
  }

  private normalizeBoard(board: string, customBoard?: string): string {
    const resolved = board === "OTHER" ? (customBoard?.trim() || "") : board;
    if (board === "OTHER" && !resolved) {
      this.fail("Board name is required when board is Other.", 400);
    }
    return resolved;
  }

  async list() {
    const { rows } = await this.db.query<SchoolRow>(
      `SELECT ${COLUMNS} FROM "School" ORDER BY "createdAt" DESC, "id" DESC`
    );
    return { organisations: rows.map(toOrganisationDto) };
  }

  async getById(id: string) {
    const row = await this.db.queryOne<SchoolRow>(
      `SELECT ${COLUMNS} FROM "School" WHERE "id" = $1`,
      [id]
    );
    if (!row) this.fail("Organisation not found.", 404);
    return { organisation: toOrganisationDto(row) };
  }

  async suggestShortName(schoolName: string, requested?: string) {
    const base = requested?.trim()
      ? normalizeShortName(requested)
      : withNumericSuffix(acronymBase(schoolName));
    const candidates: string[] = [];
    const push = (value: string) => {
      const v = normalizeShortName(value);
      if (isValidShortName(v) && !candidates.includes(v)) candidates.push(v);
    };

    push(base);
    for (let i = 0; i < 20 && candidates.length < 8; i++) {
      push(withNumericSuffix(acronymBase(schoolName)));
    }

    for (const candidate of candidates) {
      const orgDomain = buildOrgDomain(candidate);
      const principalEmail = buildPrincipalEmail(orgDomain);
      const [domainUsed, emailUsed] = await Promise.all([
        this.db.queryOne<{ id: string }>(`SELECT "id" FROM "School" WHERE LOWER("orgDomain") = LOWER($1) LIMIT 1`, [orgDomain]),
        this.db.queryOne<{ id: string }>(`SELECT "id" FROM "User" WHERE LOWER("email") = LOWER($1) LIMIT 1`, [principalEmail]),
      ]);
      if (!domainUsed && !emailUsed) {
        return { shortName: candidate, orgDomain, principalEmail, available: true };
      }
    }

    const fallback = withNumericSuffix("org");
    const orgDomain = buildOrgDomain(fallback);
    return { shortName: fallback, orgDomain, principalEmail: buildPrincipalEmail(orgDomain), available: true };
  }

  async checkShortName(shortName: string) {
    const normalized = normalizeShortName(shortName);
    if (!isValidShortName(normalized)) {
      return { shortName: normalized, orgDomain: buildOrgDomain(normalized), available: false, reason: "Use 2-8 chars: letters/numbers, start with a letter." };
    }
    const orgDomain = buildOrgDomain(normalized);
    const principalEmail = buildPrincipalEmail(orgDomain);
    const [domainUsed, emailUsed] = await Promise.all([
      this.db.queryOne<{ id: string }>(`SELECT "id" FROM "School" WHERE LOWER("orgDomain") = LOWER($1) LIMIT 1`, [orgDomain]),
      this.db.queryOne<{ id: string }>(`SELECT "id" FROM "User" WHERE LOWER("email") = LOWER($1) LIMIT 1`, [principalEmail]),
    ]);
    const available = !domainUsed && !emailUsed;
    return { shortName: normalized, orgDomain, principalEmail, available, reason: available ? null : "This organisation domain is already taken." };
  }

  async stats() {
    const row = await this.db.queryOne<{ organisations: number; users: number; students: number; teachers: number; failedEvents: number }>(
      `SELECT
       (SELECT COUNT(*)::int FROM "School") AS organisations,
       (SELECT COUNT(*)::int FROM "User" WHERE "isActive") AS users,
       (SELECT COUNT(*)::int FROM "User" WHERE role='STUDENT' AND "isActive") AS students,
       (SELECT COUNT(*)::int FROM "User" WHERE role='TEACHER' AND "isActive") AS teachers,
       (SELECT COUNT(*)::int FROM security_events WHERE outcome='failure') AS "failedEvents"`
    );
    return row ?? { organisations: 0, users: 0, students: 0, teachers: 0, failedEvents: 0 };
  }

  async update(id: string, input: UpdateOrganisationInput) {
    const existingOrg = await this.db.queryOne<SchoolRow>(
      `SELECT ${COLUMNS} FROM "School" WHERE "id" = $1`,
      [id]
    );
    if (!existingOrg) this.fail("Organisation not found.", 404);

    const schoolCode = normalizeSchoolCode(input.schoolCode);
    const board = this.normalizeBoard(input.board, input.customBoard);

    const duplicate = await this.db.queryOne<{ id: string }>(
      `SELECT "id" FROM "School" WHERE LOWER("udiseCode") = LOWER($1) AND "id" <> $2`,
      [schoolCode, id]
    );
    if (duplicate) {
      this.fail("This school code is already registered.", 409);
    }

    try {
      const updated = await this.db.queryOne<SchoolRow>(
        `UPDATE "School"
            SET "name" = $2,
                "udiseCode" = $3,
                "board" = $4,
                "principalName" = $5,
                "contactEmail" = $6,
                "contactPhone" = $7,
                "district" = $8,
                "mandal" = $9,
                "address" = $10,
                "state" = $11,
                "pincode" = $12,
                "updatedAt" = (NOW() AT TIME ZONE 'UTC')
          WHERE "id" = $1
          RETURNING ${COLUMNS}`,
        [
          id,
          input.schoolName.trim(),
          schoolCode,
          board,
          input.principalName.trim(),
          input.contactEmail.trim().toLowerCase(),
          input.contactPhone.trim(),
          input.district.trim(),
          input.mandal.trim(),
          input.address.trim(),
          input.state.trim(),
          input.pincode.trim(),
        ]
      );

      if (!updated) this.fail("Organisation not found.", 404);
      return { organisation: toOrganisationDto(updated) };
    } catch (error) {
      const conflict = error as { code?: string; constraint?: string };
      if (
        conflict.code === "23505" &&
        (conflict.constraint === "School_udiseCode_key" ||
          conflict.constraint === "School_udiseCode_lower_key")
      ) {
        this.fail("This school code is already registered.", 409);
      }
      throw error;
    }
  }

  async setActive(id: string, active: boolean) {
    const result = await this.db.query(
      `UPDATE "School" SET "isActive"=$2,"updatedAt"=(NOW() AT TIME ZONE 'UTC') WHERE "id"=$1`,
      [id, active]
    );
    if (result.rowCount === 0) this.fail("Organisation not found", 404);
    return { id, isActive: active };
  }

  async resetPrincipalPassword(schoolId: string) {
    const account = await this.db.queryOne<{ id: string; email: string }>(
      `SELECT u.id,u.email FROM "User" u JOIN "AdminProfile" p ON p."userId"=u.id
       WHERE p."schoolId"=$1 AND u.role='ADMIN' ORDER BY u."createdAt" LIMIT 1`,
      [schoolId]
    );
    if (!account) this.fail("Principal account not found", 404);
    const temporaryPassword = generateTemporaryPassword();
    await this.db.query(`UPDATE "User" SET "passwordHash"=$2,"updatedAt"=(NOW() AT TIME ZONE 'UTC') WHERE "id"=$1`,
      [account.id, await bcrypt.hash(temporaryPassword, BCRYPT_ROUNDS)]);
    return { email: account.email, temporaryPassword };
  }

  async create(input: CreateOrganisationInput) {
    const schoolCode = normalizeSchoolCode(input.schoolCode);
    const shortName = normalizeShortName(input.shortName);
    if (!isValidShortName(shortName)) {
      this.fail("Organisation domain name must be 2-8 chars (letters/numbers, start with a letter).", 400);
    }

    const board = this.normalizeBoard(input.board, input.customBoard);

    const existing = await this.db.queryOne<{ id: string }>(
      `SELECT "id" FROM "School" WHERE LOWER("udiseCode") = LOWER($1)`,
      [schoolCode]
    );
    if (existing) {
      this.fail("This school code is already registered.", 409);
    }

    const schoolId = newId();
    const principalUserId = newId();
    const profileId = newId();
    const temporaryPassword = generateTemporaryPassword();
    const passwordHash = await bcrypt.hash(temporaryPassword, BCRYPT_ROUNDS);
    const orgDomain = buildOrgDomain(shortName);
    const principalEmail = buildPrincipalEmail(orgDomain);

    try {
      const result = await this.db.tx(async (client) => {
        if (await orgDomainExists(client, orgDomain)) {
          this.fail(`Organisation domain ${orgDomain} is already taken. Choose a different short name.`, 409);
        }
        if (await emailExists(client, principalEmail)) {
          this.fail(`Organisation login ${principalEmail} is already taken. Choose a different short name.`, 409);
        }

        const orgCode = await nextOrgCode(client);

        const schoolResult = await client.query<SchoolRow>(
          `INSERT INTO "School"
             ("id","orgCode","orgDomain","name","udiseCode","board","principalName",
              "contactEmail","contactPhone","district","mandal","address",
              "state","pincode","isActive","createdAt","updatedAt")
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,true,
                   (NOW() AT TIME ZONE 'UTC'), (NOW() AT TIME ZONE 'UTC'))
           RETURNING ${COLUMNS}`,
          [
            schoolId,
            orgCode,
            orgDomain,
            input.schoolName.trim(),
            schoolCode,
            board,
            input.principalName.trim(),
            input.contactEmail.trim().toLowerCase(),
            input.contactPhone.trim(),
            input.district.trim(),
            input.mandal.trim(),
            input.address.trim(),
            input.state.trim(),
            input.pincode.trim(),
          ]
        );

        await client.query(
          `INSERT INTO "User"
             ("id","email","name","role","passwordHash","emailVerifiedAt")
           VALUES ($1,$2,$3,'ADMIN'::"UserRole",$4,(NOW() AT TIME ZONE 'UTC'))`,
          [principalUserId, principalEmail, input.principalName.trim(), passwordHash]
        );

        await client.query(
          `INSERT INTO "AdminProfile"
             ("id","userId","schoolId","designation","phone","createdAt","updatedAt")
           VALUES ($1,$2,$3,$4,$5,(NOW() AT TIME ZONE 'UTC'), (NOW() AT TIME ZONE 'UTC'))`,
          [profileId, principalUserId, schoolId, "Principal", input.contactPhone.trim()]
        );

        return { school: schoolResult.rows[0], principalEmail };
      });

      return {
        organisation: toOrganisationDto(result.school),
        principalAccount: {
          userId: principalUserId,
          email: result.principalEmail,
          temporaryPassword,
          role: "ADMIN" as const,
          schoolId: result.school.id,
        },
      };
    } catch (error) {
      const conflict = error as { code?: string; constraint?: string };
      if (conflict.code === "23505") {
        if (
          conflict.constraint === "School_udiseCode_key" ||
          conflict.constraint === "School_udiseCode_lower_key"
        ) {
          this.fail("This school code is already registered.", 409);
        }
        if (conflict.constraint === "School_orgCode_key") {
          this.fail("Could not generate a unique organisation code. Please retry.", 409);
        }
        if (conflict.constraint === "School_orgDomain_key") {
          this.fail("This organisation domain is already taken. Choose a different short name.", 409);
        }
        if (conflict.constraint === "User_email_key") {
          this.fail("This organisation login is already taken. Choose a different short name.", 409);
        }
      }
      throw error;
    }
  }
}
