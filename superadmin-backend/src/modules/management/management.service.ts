import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import bcrypt from "bcrypt";
import { newId } from "../../common/ids";
import { DbService, SQL_NOW_UTC } from "../../db/db.service";
import type { JwtPayload } from "../auth/jwt";
import { SUPER_ADMIN_SUBJECT } from "../super-admin/super-admin.config";
import type { AccountQuery, AccountUpdate, PublishNotificationInput } from "./dto/management.schemas";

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

  async options(actor: JwtPayload, schoolId: string) {
    const scopedSchoolId = await this.school(actor, schoolId);
    const [classes, subjects, teachers, sections] = await Promise.all([
      this.db.query(`SELECT id, title, grade FROM "SchoolClass"
        WHERE "schoolId" IS NULL OR "schoolId"=$1 ORDER BY grade,title,id`, [scopedSchoolId]),
      this.db.query(`SELECT id, name, "classId" FROM "Subject"
        WHERE "schoolId" IS NULL OR "schoolId"=$1 ORDER BY "order",name,id`, [scopedSchoolId]),
      this.db.query(`SELECT u.id, u.name FROM "User" u JOIN "AdminProfile" p ON p."userId"=u.id
        WHERE p."schoolId"=$1 AND u.role='TEACHER' AND u."isActive" ORDER BY u.name`, [scopedSchoolId]),
      this.db.query(`SELECT "id","classId","name" FROM "SchoolSection"
        WHERE "schoolId"=$1 ORDER BY "classId","name"`, [scopedSchoolId]),
    ]);
    return { classes: classes.rows, subjects: subjects.rows, teachers: teachers.rows, sections: sections.rows };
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

  private async eventRows(limit: number, offset: number, outcome?: string) {
    const params = [outcome ?? null, limit, offset];
    try {
      const { rows } = await this.db.query(
        `SELECT e.id,e.actor_id,e.actor_role,u.name AS "actorName",e.action,e.resource,e.outcome,e.status_code,
                COALESCE(e.source,
                  CASE
                    WHEN e.actor_role = 'SUPER_ADMIN' OR e.action LIKE '%/api/v1/super-admin/%' OR e.action LIKE '%/api/v1/management/%' THEN 'superadmin'
                    WHEN e.actor_role IN ('STUDENT','PARENT') THEN 'student'
                    WHEN e.actor_role IN ('ADMIN','TEACHER') THEN 'admin'
                    ELSE 'unknown'
                  END
                ) AS source,
                e.created_at
         FROM security_events e LEFT JOIN "User" u ON u.id=e.actor_id
         WHERE ($1::text IS NULL OR e.outcome=$1)
         ORDER BY e.created_at DESC,e.id DESC LIMIT $2 OFFSET $3`,
        params
      );
      return rows;
    } catch (err) {
      // Backward-compatible before migration 030 adds `source`.
      if ((err as { code?: string }).code !== "42703") throw err;
      const { rows } = await this.db.query(
        `SELECT e.id,e.actor_id,e.actor_role,u.name AS "actorName",e.action,e.resource,e.outcome,e.status_code,
                CASE
                  WHEN e.actor_role = 'SUPER_ADMIN' OR e.action LIKE '%/api/v1/super-admin/%' OR e.action LIKE '%/api/v1/management/%' THEN 'superadmin'
                  WHEN e.actor_role IN ('STUDENT','PARENT') THEN 'student'
                  WHEN e.actor_role IN ('ADMIN','TEACHER') THEN 'admin'
                  ELSE 'unknown'
                END AS source,
                e.created_at
         FROM security_events e LEFT JOIN "User" u ON u.id=e.actor_id
         WHERE ($1::text IS NULL OR e.outcome=$1)
         ORDER BY e.created_at DESC,e.id DESC LIMIT $2 OFFSET $3`,
        params
      );
      return rows;
    }
  }

  async events(actor: JwtPayload, page: number, outcome?: string) {
    this.requireSuperAdmin(actor);
    const [items, total] = await Promise.all([
      this.eventRows(50, (page - 1) * 50, outcome),
      this.db.queryOne<{ total: number }>(
        `SELECT COUNT(*)::int AS total FROM security_events WHERE ($1::text IS NULL OR outcome=$1)`,
        [outcome ?? null]
      ),
    ]);
    return { items, total: total?.total ?? 0, page };
  }

  /** Platform home analytics: account creation trends plus the five latest events. */
  async overview(actor: JwtPayload) {
    this.requireSuperAdmin(actor);
    type Point = { key: string; label: string; students: number; teachers: number; total: number };
    const [stats, daily, monthly, recentEvents] = await Promise.all([
      this.db.queryOne<{ organisations: number; users: number; students: number; teachers: number; failedEvents: number }>(
        `SELECT
         (SELECT COUNT(*)::int FROM "School") AS organisations,
         (SELECT COUNT(*)::int FROM "User" WHERE "isActive") AS users,
         (SELECT COUNT(*)::int FROM "User" WHERE role='STUDENT' AND "isActive") AS students,
         (SELECT COUNT(*)::int FROM "User" WHERE role='TEACHER' AND "isActive") AS teachers,
         (SELECT COUNT(*)::int FROM security_events WHERE outcome='failure') AS "failedEvents"`),
      this.db.query<Point>(
        `SELECT to_char(date_trunc('day', "createdAt"), 'YYYY-MM-DD') AS key,
                trim(to_char(date_trunc('day', "createdAt"), 'Dy')) AS label,
                COUNT(*) FILTER (WHERE role='STUDENT')::int AS students,
                COUNT(*) FILTER (WHERE role='TEACHER')::int AS teachers,
                COUNT(*)::int AS total
         FROM "User"
         WHERE role IN ('STUDENT','TEACHER')
           AND "createdAt" >= date_trunc('day', (NOW() AT TIME ZONE 'UTC') - INTERVAL '6 days')
         GROUP BY 1,2 ORDER BY 1`),
      this.db.query<Point>(
        `SELECT to_char(date_trunc('month', "createdAt"), 'YYYY-MM') AS key,
                trim(to_char(date_trunc('month', "createdAt"), 'Mon')) AS label,
                COUNT(*) FILTER (WHERE role='STUDENT')::int AS students,
                COUNT(*) FILTER (WHERE role='TEACHER')::int AS teachers,
                COUNT(*)::int AS total
         FROM "User"
         WHERE role IN ('STUDENT','TEACHER')
           AND "createdAt" >= date_trunc('month', (NOW() AT TIME ZONE 'UTC') - INTERVAL '5 months')
         GROUP BY 1,2 ORDER BY 1`),
      this.eventRows(5, 0),
    ]);

    const now = new Date();
    const zero = (key: string, label: string): Point => ({ key, label, students: 0, teachers: 0, total: 0 });
    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const byDay = new Map(daily.rows.map((p) => [p.key, p]));
    const byMonth = new Map(monthly.rows.map((p) => [p.key, p]));
    const weekly: Point[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - i));
      const key = d.toISOString().slice(0, 10);
      weekly.push(byDay.get(key) ?? zero(key, dayNames[d.getUTCDay()]));
    }
    const lastSixMonths: Point[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
      const key = d.toISOString().slice(0, 7);
      lastSixMonths.push(byMonth.get(key) ?? zero(key, monthNames[d.getUTCMonth()]));
    }

    return {
      stats: stats ?? { organisations: 0, users: 0, students: 0, teachers: 0, failedEvents: 0 },
      weekly,
      monthly: lastSixMonths,
      recentEvents,
    };
  }

  async notifications(actor: JwtPayload, page: number) {
    this.requireSuperAdmin(actor);
    type Row = { id: string; title: string; message: string; actor_id: string | null; recipient_count: number; created_at: Date };
    const [items, total] = await Promise.all([
      this.db.query<Row>(
        `SELECT id,title,message,actor_id,recipient_count,created_at FROM platform_notifications
         ORDER BY created_at DESC,id DESC LIMIT 50 OFFSET $1`,
        [(page - 1) * 50]),
      this.db.queryOne<{ total: number }>(`SELECT COUNT(*)::int AS total FROM platform_notifications`),
    ]);
    return { items: items.rows, total: total?.total ?? 0, page };
  }

  /** Publish a platform-wide notice to every active organisation account. */
  async publishNotification(actor: JwtPayload, input: PublishNotificationInput) {
    this.requireSuperAdmin(actor);
    const id = newId();
    const created = await this.db.queryOne<{ created_at: Date }>(
      `INSERT INTO platform_notifications (id,title,message,actor_id,recipient_count)
       VALUES ($1,$2,$3,$4,0) RETURNING created_at`,
      [id, input.title, input.message, actor.sub]
    );
    const fanout = await this.db.query(
      `INSERT INTO "Notification"
         ("id","userId","title","message","detailedBody","type","icon","actionRoute","actionLabel","createdAt")
       SELECT $1 || '-' || u.id, u.id, $2, $3, '', 'system'::"NotificationType", 'campaign', '/notifications', 'View', ${SQL_NOW_UTC}
       FROM "User" u WHERE u."isActive" AND u.role <> 'SUPER_ADMIN'`,
      [id, input.title, input.message]
    );
    const recipients = fanout.rowCount ?? 0;
    await this.db.query(`UPDATE platform_notifications SET recipient_count=$2 WHERE id=$1`, [id, recipients]);
    return { id, title: input.title, message: input.message, recipientCount: recipients, createdAt: created?.created_at ?? new Date() };
  }
}
