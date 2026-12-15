import { HttpException, Inject, Injectable } from "@nestjs/common";
import { randomBytes } from "node:crypto";
import { newId } from "../../common/ids";
import { DbService } from "../../db/db.service";
import type { CreateOrganisationInput } from "./dto/organisation.schemas";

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

const generateSchoolCode = (): string =>
  `VIDYA-${randomBytes(3).toString("hex").toUpperCase()}`;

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

  async create(input: CreateOrganisationInput) {
    const schoolCode = input.schoolCode?.trim() || generateSchoolCode();
    const existing = await this.db.queryOne<{ id: string }>(
      `SELECT "id" FROM "School" WHERE LOWER("udiseCode") = LOWER($1)`,
      [schoolCode]
    );
    if (existing) {
      this.fail("This school code is already registered.", 409);
    }

    const id = newId();

    try {
      const row = await this.db.tx(async (client) => {
        const orgCode = await nextOrgCode(client);
        const result = await client.query<SchoolRow>(
          `INSERT INTO "School"
             ("id","orgCode","name","udiseCode","board","principalName",
              "contactEmail","contactPhone","district","mandal","address",
              "state","pincode","isActive","createdAt","updatedAt")
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,true,
                   (NOW() AT TIME ZONE 'UTC'), (NOW() AT TIME ZONE 'UTC'))
           RETURNING ${COLUMNS}`,
          [
            id,
            orgCode,
            input.schoolName.trim(),
            schoolCode,
            input.board,
            input.principalName.trim(),
            emptyToNull(input.contactEmail),
            emptyToNull(input.contactPhone),
            input.district.trim(),
            emptyToNull(input.mandal),
            emptyToNull(input.address),
            input.state.trim(),
            emptyToNull(input.pincode),
          ]
        );
        return result.rows[0];
      });

      return { organisation: toOrganisationDto(row) };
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
      }
      throw error;
    }
  }
}
