import { BadRequestException, ForbiddenException, Inject, Injectable, NotFoundException, ConflictException } from "@nestjs/common";
import bcrypt from "bcrypt";
import { DbService, SQL_NOW_UTC } from "../../db/db.service";
import { newId } from "../../common/ids";
import type { JwtPayload } from "../auth/jwt";
import { SUPER_ADMIN_SUBJECT } from "../super-admin/super-admin.config";
import { AccessService } from "./access.service";
import type { AccountQuery, AccountUpdate, AssignmentInput } from "./dto/management.schemas";

@Injectable()
export class ManagementService {
  constructor(@Inject(DbService) private readonly db: DbService, @Inject(AccessService) private readonly access: AccessService) {}

  superAdmin(actor: JwtPayload) {
    if (actor.role !== "SUPER_ADMIN" || actor.sub !== SUPER_ADMIN_SUBJECT) {
      throw new ForbiddenException({ error: "Platform administrator access required" });
    }
  }

  async school(actor: JwtPayload, requested?: string) {
    if (actor.role === "SUPER_ADMIN") {
      this.superAdmin(actor);
      if (!requested) throw new BadRequestException({ error: "Select an organisation" });
      const school = await this.db.queryOne(`SELECT id FROM "School" WHERE id=$1`, [requested]);
      if (!school) throw new NotFoundException({ error: "Organisation not found" });
      return requested;
    }
    const staff = await this.access.staff(actor.sub);
    if (staff.role !== "ADMIN" || (requested && requested !== staff.schoolId)) {
      throw new ForbiddenException({ error: "Principal access to your own school is required" });
    }
    return staff.schoolId;
  }

  async options(actor: JwtPayload, requested?: string) {
    const schoolId = await this.school(actor, requested);
    const [classes, subjects, teachers] = await Promise.all([
      this.db.query(`SELECT id, title, grade FROM "SchoolClass" ORDER BY grade`),
      this.db.query(`SELECT id, name, "classId" FROM "Subject" ORDER BY "order", name`),
      this.db.query(`SELECT u.id, u.name FROM "User" u JOIN "AdminProfile" p ON p."userId"=u.id
        WHERE p."schoolId"=$1 AND u.role='TEACHER' AND u."isActive" ORDER BY u.name`, [schoolId]),
    ]);
    return { classes: classes.rows, subjects: subjects.rows, teachers: teachers.rows };
  }

  async accounts(actor: JwtPayload, q: AccountQuery) {
    const schoolId = await this.school(actor, q.schoolId);
    const params = [schoolId, q.role ?? null, q.classId ?? null, q.search ? `%${q.search}%` : null];
    const from = `FROM "User" u LEFT JOIN "StudentProfile" sp ON sp."userId"=u.id
      LEFT JOIN "AdminProfile" ap ON ap."userId"=u.id
      LEFT JOIN "SchoolClass" sc ON sc.id=sp."activeClassId"
      WHERE u.role IN ('STUDENT','TEACHER') AND COALESCE(sp."schoolId",ap."schoolId")=$1
      AND ($2::text IS NULL OR u.role::text=$2)
      AND ($3::text IS NULL OR sp."activeClassId"=$3)
      AND ($4::text IS NULL OR u.name ILIKE $4 OR u.email ILIKE $4)`;
    const [rows, total] = await Promise.all([
      this.db.query(`SELECT u.id,u.name,u.email,u.role,u."isActive",sp."activeClassId" AS "classId",
        sc.title AS "className",sp.section ${from} ORDER BY u.name,u.id LIMIT 50 OFFSET $5`,
      [...params, (q.page - 1) * 50]),
      this.db.queryOne<{ total: number }>(`SELECT COUNT(*)::int AS total ${from}`, params),
    ]);
    return { items: rows.rows, total: total?.total ?? 0, page: q.page };
  }

  private async target(actor: JwtPayload, id: string) {
    const row = await this.db.queryOne<{ id: string; role: string; schoolId: string }>(
      `SELECT u.id,u.role,COALESCE(sp."schoolId",ap."schoolId") AS "schoolId" FROM "User" u
       LEFT JOIN "StudentProfile" sp ON sp."userId"=u.id LEFT JOIN "AdminProfile" ap ON ap."userId"=u.id
       WHERE u.id=$1 AND u.role IN ('STUDENT','TEACHER')`, [id],
    );
    if (!row) throw new NotFoundException({ error: "Account not found" });
    await this.school(actor, row.schoolId);
    return row;
  }

  async updateAccount(actor: JwtPayload, id: string, input: AccountUpdate) {
    const target = await this.target(actor, id);
    if (target.role !== "STUDENT" && (input.classId || input.section !== undefined)) {
      throw new BadRequestException({ error: "Use faculty assignments for teachers" });
    }
    const cls = input.classId ? await this.db.queryOne<{ grade: number }>(
      `SELECT grade FROM "SchoolClass" WHERE id=$1`, [input.classId],
    ) : null;
    if (input.classId && !cls) throw new BadRequestException({ error: "Class not found" });
    try {
      await this.db.tx(async client => {
        await client.query(`UPDATE "User" SET name=COALESCE($2,name),email=COALESCE($3,email),
          "isActive"=COALESCE($4,"isActive"),
          "tokenVersion"="tokenVersion"+CASE WHEN $3::text IS NOT NULL OR $4::boolean IS NOT NULL THEN 1 ELSE 0 END
          WHERE id=$1`, [id, input.name ?? null, input.email ?? null, input.isActive ?? null]);
        if (target.role === "STUDENT") {
          const names = input.name?.split(/\s+/);
          await client.query(`UPDATE "StudentProfile" SET "activeClassId"=COALESCE($2,"activeClassId"),
            grade=COALESCE($3,grade),section=COALESCE($4,section),
            "firstName"=COALESCE($5,"firstName"),"lastName"=COALESCE($6,"lastName"),"updatedAt"=${SQL_NOW_UTC}
            WHERE "userId"=$1`,
          [id, input.classId ?? null, cls ? String(cls.grade) : null, input.section ?? null, names?.[0] ?? null, names ? names.slice(1).join(" ") : null]);
        }
        if (input.email !== undefined || input.isActive !== undefined) {
          await client.query(`UPDATE "RefreshToken" SET "revokedAt"=${SQL_NOW_UTC} WHERE "userId"=$1 AND "revokedAt" IS NULL`, [id]);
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
    await this.db.tx(async client => {
      await client.query(`UPDATE "User" SET "passwordHash"=$2,"tokenVersion"="tokenVersion"+1 WHERE id=$1`, [id, hash]);
      await client.query(`UPDATE "RefreshToken" SET "revokedAt"=${SQL_NOW_UTC} WHERE "userId"=$1 AND "revokedAt" IS NULL`, [id]);
    });
    return { success: true };
  }

  async assignments(actor: JwtPayload, requested?: string) {
    const schoolId = await this.school(actor, requested);
    return (await this.db.query(`SELECT f.id,f.teacher_id AS "teacherId",u.name AS "teacherName",
      f.class_id AS "classId",sc.title AS "className",f.subject_id AS "subjectId",s.name AS "subjectName"
      FROM faculty_assignments f JOIN "User" u ON u.id=f.teacher_id
      JOIN "SchoolClass" sc ON sc.id=f.class_id JOIN "Subject" s ON s.id=f.subject_id
      WHERE f.school_id=$1 ORDER BY u.name,sc.grade,s.name`, [schoolId])).rows;
  }

  async assign(actor: JwtPayload, input: AssignmentInput) {
    const schoolId = await this.school(actor, input.schoolId);
    const target = await this.target(actor, input.teacherId);
    if (target.role !== "TEACHER" || target.schoolId !== schoolId) throw new BadRequestException({ error: "Select a teacher in this organisation" });
    const subject = await this.db.queryOne(`SELECT id FROM "Subject" WHERE id=$1 AND "classId"=$2`, [input.subjectId, input.classId]);
    if (!subject) throw new BadRequestException({ error: "Subject must belong to the selected class" });
    await this.db.query(`INSERT INTO faculty_assignments(id,school_id,teacher_id,class_id,subject_id)
      VALUES ($1,$2,$3,$4,$5) ON CONFLICT (school_id,teacher_id,class_id,subject_id) DO NOTHING`,
    [newId(), schoolId, input.teacherId, input.classId, input.subjectId]);
    return { success: true };
  }

  async unassign(actor: JwtPayload, id: string) {
    const row = await this.db.queryOne<{ schoolId: string }>(`SELECT school_id AS "schoolId" FROM faculty_assignments WHERE id=$1`, [id]);
    if (!row) throw new NotFoundException({ error: "Assignment not found" });
    await this.school(actor, row.schoolId);
    await this.db.query(`DELETE FROM faculty_assignments WHERE id=$1`, [id]);
    return { success: true };
  }

  async settings() {
    return this.db.queryOne<{ organisationSignupEnabled: boolean }>(
      `SELECT organisation_signup_enabled AS "organisationSignupEnabled" FROM application_settings WHERE id=1`);
  }

  async updateSettings(actor: JwtPayload, enabled: boolean) {
    this.superAdmin(actor);
    await this.db.query(`UPDATE application_settings SET organisation_signup_enabled=$1,updated_at=NOW(),updated_by=$2 WHERE id=1`, [enabled, actor.sub]);
    return this.settings();
  }

  async events(actor: JwtPayload, page: number, outcome?: string) {
    this.superAdmin(actor);
    const [items, total] = await Promise.all([
      this.db.query(`SELECT e.*,u.name AS "actorName" FROM security_events e LEFT JOIN "User" u ON u.id=e.actor_id
        WHERE ($1::text IS NULL OR e.outcome=$1) ORDER BY e.created_at DESC,e.id DESC LIMIT 50 OFFSET $2`, [outcome ?? null, (page - 1) * 50]),
      this.db.queryOne<{ total: number }>(`SELECT COUNT(*)::int AS total FROM security_events WHERE ($1::text IS NULL OR outcome=$1)`, [outcome ?? null]),
    ]);
    return { items: items.rows, total: total?.total ?? 0, page };
  }
}
