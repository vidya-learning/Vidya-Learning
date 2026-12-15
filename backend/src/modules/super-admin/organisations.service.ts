import { HttpException, Inject, Injectable } from "@nestjs/common";
import bcrypt from "bcrypt";
import { randomBytes } from "node:crypto";
import { newId } from "../../common/ids";
import { DbService } from "../../db/db.service";
import type { CreateOrganisationInput } from "./dto/organisation.schemas";

const BCRYPT_ROUNDS = 10;

type SchoolRow = {
  id: string;
  orgCode: string;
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

const COLUMNS = `"id","orgCode","name","udiseCode","board","principalName","contactEmail","contactPhone","district","mandal","address","state","pincode","isActive","createdAt","updatedAt"`;

const normalizeSchoolCode = (value: string): string =>
  value.trim().toUpperCase();

export const normalizeShortName = (value: string): string =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 8);

export const buildPrincipalEmail = (shortName: string): string =>
  `principal@${normalizeShortName(shortName)}.org`;

const isValidShortName = (value: string): boolean =>
  /^[a-z0-9]{2,8}$/.test(value);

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

const suggestFromName = (schoolName: string): string => {
  const base = normalizeShortName(schoolName);
  if (base.length >= 2) return base.slice(0, 8);
  return "school";
};

/**
 * Super-admin organisation management.
 * Creates and lists school/organisation records owned by the platform operator.
 */
@Injectable()
export class OrganisationsService {
  constructor(@Inject(DbService) private readonly db: DbService) {}

  private fail(message: string, status: number): never {
    throw new HttpException({ error: message }, status);
  }

  async list() {
    const { rows } = await this.db.query<SchoolRow>(
      `SELECT ${COLUMNS} FROM "School" ORDER BY "createdAt" DESC, "id" DESC`
    );
    return { organisations: rows.map(toOrganisationDto) };
  }

  async suggestShortName(schoolName: string) {
    const base = suggestFromName(schoolName);
    const candidates: string[] = [];
    const push = (value: string) => {
      if (isValidShortName(value) && !candidates.includes(value)) candidates.push(value);
    };

    push(base);
    for (let i = 1; i <= 99 && candidates.length < 6; i++) {
      const suffix = String(i);
      push(`${base.slice(0, Math.max(2, 8 - suffix.length))}${suffix}`);
    }

    for (const candidate of candidates) {
      const email = buildPrincipalEmail(candidate);
      const exists = await this.db.queryOne<{ id: string }>(
        `SELECT "id" FROM "User" WHERE LOWER("email") = LOWER($1) LIMIT 1`,
        [email]
      );
      if (!exists) {
        return { shortName: candidate, principalEmail: email, available: true };
      }
    }

    const fallback = `${base.slice(0, 6)}${randomBytes(1).toString("hex").slice(0, 2)}`.slice(0, 8);
    return { shortName: fallback, principalEmail: buildPrincipalEmail(fallback), available: true };
  }

  async create(input: CreateOrganisationInput) {
    const schoolCode = normalizeSchoolCode(input.schoolCode);
    const shortName = normalizeShortName(input.shortName);
    if (!isValidShortName(shortName)) {
      this.fail("Short name must be 2-8 characters (letters/numbers only).", 400);
    }

    const board = input.board === "OTHER" ? (input.customBoard?.trim() || "") : input.board;
    if (input.board === "OTHER" && !board) {
      this.fail("Board name is required when board is Other.", 400);
    }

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
    const principalEmail = buildPrincipalEmail(shortName);

    try {
      const result = await this.db.tx(async (client) => {
        if (await emailExists(client, principalEmail)) {
          this.fail(`Organisation user id ${principalEmail} is already taken. Choose a different short name.`, 409);
        }

        const orgCode = await nextOrgCode(client);

        const schoolResult = await client.query<SchoolRow>(
          `INSERT INTO "School"
             ("id","orgCode","name","udiseCode","board","principalName",
              "contactEmail","contactPhone","district","mandal","address",
              "state","pincode","isActive","createdAt","updatedAt")
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,true,
                   (NOW() AT TIME ZONE 'UTC'), (NOW() AT TIME ZONE 'UTC'))
           RETURNING ${COLUMNS}`,
          [
            schoolId,
            orgCode,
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
        if (conflict.constraint === "User_email_key") {
          this.fail("This organisation user id is already taken. Choose a different short name.", 409);
        }
      }
      throw error;
    }
  }
}
