import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import bcrypt from "bcrypt";
import { DbService, SQL_NOW_UTC } from "../../db/db.service";
import type { JwtPayload } from "../auth/jwt";
import { SUPER_ADMIN_SUBJECT } from "../super-admin/super-admin.config";
import type { AccountQuery, AccountUpdate } from "./dto/management.schemas";

@Injectable()
export class ManagementService {
  constructor(@Inject(DbService) private readonly db: DbService) {}

  private requireSuperAdmin(actor: JwtPayload) {
    if (actor.role !== "SUPER_ADMIN" || actor.sub !== SUPER_ADMIN_SUBJECT) {
      throw new ForbiddenException({ error: "Platform administrator access required" });
    }
  }

  private async school(actor: JwtPayload, requested?: string) {
    this.requireSuperAdmin(actor);
    if (!requested) throw new BadRequestException({ error: "Select an organisation" });
    const school = await this.db.queryOne<{ id: string }>(`SELECT id FROM "School" WHERE id=$1`, [requested]);
    if (!school) throw new NotFoundException({ error: "Organisation not found" });
    return requested;
  }

  async accounts(actor: JwtPayload, query: AccountQuery) {
    const schoolId = await this.school(actor, query.schoolId);
    const params = [schoolId, query.role ?? null, query.classId ?? null,
      query.search ? `%${query.search}%` : null, query.section ?? null];
    const from = `FROM "User" u LEFT JOIN "StudentProfile" sp ON sp."userId"=u.id
      LEFT JOIN "AdminProfile" ap ON ap."userId"=u.id
      LEFT JOIN "SchoolClass" sc ON sc.id=sp."activeClassId"
      WHERE u.role IN ('STUDENT','TEACHER') AND COALESCE(sp."schoolId",ap."schoolId")=$1
      AND ($2::text IS NULL OR u.role::text=$2) AND ($3::text IS NULL OR sp."activeClassId"=$3)
      AND ($4::text IS NULL OR u.name ILIKE $4 OR u.email ILIKE $4)
      AND ($5::text IS NULL OR sp.section=$5)`;
    const [items, total, stats] = await Promise.all([
      this.db.query(`SELECT u.id,u.name,u.email,u.role,u."isActive",sp."activeClassId" AS "classId",
        sc.title AS "className",sp.section ${from} ORDER BY u.name,u.id LIMIT 50 OFFSET $6`,
      [...params, (query.page - 1) * 50]),
      this.db.queryOne<{ total: number }>(`SELECT COUNT(*)::int AS total ${from}`, params),
      this.db.queryOne<{ students: number; teachers: number }>(`SELECT
        COUNT(*) FILTER (WHERE u.role='STUDENT')::int AS students,
        COUNT(*) FILTER (WHERE u.role='TEACHER')::int AS teachers ${from}`, params),
    ]);
    const count = total?.total ?? 0;
    return { items: items.rows, total: count, page: query.page,
      stats: { total: count, students: stats?.students ?? 0, teachers: stats?.teachers ?? 0 } };
  }

  private async target(actor: JwtPayload, id: string) {
    const row = await this.db.queryOne<{ id: string; role: string; schoolId: string | null }>(
      `SELECT u.id,u.role,COALESCE(sp."schoolId",ap."schoolId") AS "schoolId" FROM "User" u
       LEFT JOIN "StudentProfile" sp ON sp."userId"=u.id LEFT JOIN "AdminProfile" ap ON ap."userId"=u.id
       WHERE u.id=$1 AND u.role IN ('STUDENT','TEACHER')`, [id]);
    if (!row?.schoolId) throw new NotFoundException({ error: "Account not found" });
    await this.school(actor, row.schoolId);
    return row;
  }

  async updateAccount(actor: JwtPayload, id: string, input: AccountUpdate) {
    const target = await this.target(actor, id);
    if (target.role !== "STUDENT" && (input.classId || input.section !== undefined)) {
      throw new BadRequestException({ error: "Use faculty assignments for teachers" });
    }
    const cls = input.classId ? await this.db.queryOne<{ grade: number }>(
      `SELECT grade FROM "SchoolClass" WHERE id=$1 AND ("schoolId" IS NULL OR "schoolId"=$2)`,
      [input.classId, target.schoolId]) : null;
    if (input.classId && !cls) throw new BadRequestException({ error: "Class not found in this organisation" });
    try {
      await this.db.tx(async (client) => {
        await client.query(`UPDATE "User" SET name=COALESCE($2,name),email=COALESCE($3,email),
          "isActive"=COALESCE($4,"isActive"),
          "tokenVersion"="tokenVersion"+CASE WHEN $3::text IS NOT NULL OR $4::boolean IS NOT NULL THEN 1 ELSE 0 END
          WHERE id=$1`, [id, input.name ?? null, input.email ?? null, input.isActive ?? null]);
        if (target.role === "STUDENT") {
          const names = input.name?.split(/\s+/);
          await client.query(`UPDATE "StudentProfile" SET "activeClassId"=COALESCE($2,"activeClassId"),
            grade=COALESCE($3,grade),section=COALESCE($4,section),
            "firstName"=COALESCE($5,"firstName"),"lastName"=COALESCE($6,"lastName"),
            "updatedAt"=${SQL_NOW_UTC} WHERE "userId"=$1`,
          [id, input.classId ?? null, cls ? String(cls.grade) : null, input.section ?? null,
            names?.[0] ?? null, names ? names.slice(1).join(" ") : null]);
        }
        if (input.email !== undefined || input.isActive !== undefined) {
          await client.query(`UPDATE "RefreshToken" SET "revokedAt"=${SQL_NOW_UTC}
            WHERE "userId"=$1 AND "revokedAt" IS NULL`, [id]);
        }
      });
    } catch (error) {
      if ((error as { code?: string }).code === "23505") throw new ConflictException({ error: "Email already in use" });
      throw error;
    }
    return { success: true };
  }

  async resetPassword(actor: JwtPayload, id: string, password: string) {
    await this.target(actor, id);
    const hash = await bcrypt.hash(password, 10);
    await this.db.tx(async (client) => {
      await client.query(`UPDATE "User" SET "passwordHash"=$2,"tokenVersion"="tokenVersion"+1 WHERE id=$1`, [id, hash]);
      await client.query(`UPDATE "RefreshToken" SET "revokedAt"=${SQL_NOW_UTC}
        WHERE "userId"=$1 AND "revokedAt" IS NULL`, [id]);
    });
    return { success: true };
  }

  async settings() {
    return this.db.queryOne<{ organisationSignupEnabled: boolean }>(
      `SELECT organisation_signup_enabled AS "organisationSignupEnabled" FROM application_settings WHERE id=1`);
  }

  async updateSettings(actor: JwtPayload, enabled: boolean) {
    this.requireSuperAdmin(actor);
    await this.db.query(`UPDATE application_settings SET organisation_signup_enabled=$1,
      updated_at=NOW(),updated_by=$2 WHERE id=1`, [enabled, actor.sub]);
    return this.settings();
  }

  async events(actor: JwtPayload, page: number, outcome?: string) {
    this.requireSuperAdmin(actor);
    const [items, total] = await Promise.all([
      this.db.query(`SELECT e.*,u.name AS "actorName" FROM security_events e LEFT JOIN "User" u ON u.id=e.actor_id
        WHERE ($1::text IS NULL OR e.outcome=$1) ORDER BY e.created_at DESC,e.id DESC LIMIT 50 OFFSET $2`,
      [outcome ?? null, (page - 1) * 50]),
      this.db.queryOne<{ total: number }>(`SELECT COUNT(*)::int AS total FROM security_events WHERE ($1::text IS NULL OR outcome=$1)`, [outcome ?? null]),
    ]);
    return { items: items.rows, total: total?.total ?? 0, page };
  }
}
