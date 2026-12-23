import { ForbiddenException, Inject, Injectable, UnauthorizedException } from "@nestjs/common";
import { DbService } from "../../db/db.service";
import type { JwtPayload } from "../auth/jwt";
import { SUPER_ADMIN_SUBJECT } from "../super-admin/super-admin.config";

@Injectable()
export class AccessService {
  constructor(@Inject(DbService) private readonly db: DbService) {}

  async session(payload: JwtPayload) {
    if (payload.sub === SUPER_ADMIN_SUBJECT && payload.role === "SUPER_ADMIN") return;
    const user = await this.db.queryOne<{ role: string; isActive: boolean; tokenVersion: number; schoolActive: boolean | null }>(
      `SELECT u."role", u."isActive", u."tokenVersion",
              (SELECT s."isActive" FROM "AdminProfile" ap JOIN "School" s ON s.id=ap."schoolId" WHERE ap."userId"=u.id LIMIT 1) AS "schoolActive"
         FROM "User" u WHERE u."id"=$1`, [payload.sub],
    );
    if (!user?.isActive || user.role !== payload.role || user.tokenVersion !== (payload.tokenVersion ?? 0)) {
      throw new UnauthorizedException({ error: "Session expired or account inactive" });
    }
    if (user.schoolActive === false) {
      throw new ForbiddenException({ error: "This organisation has been deactivated. Contact the platform administrator." });
    }
  }

  async staff(userId: string) {
    const row = await this.db.queryOne<{ role: string; schoolId: string | null; schoolActive: boolean | null }>(
      `SELECT u."role", p."schoolId", s."isActive" AS "schoolActive"
         FROM "User" u
         JOIN "AdminProfile" p ON p."userId"=u."id"
         JOIN "School" s ON s."id"=p."schoolId"
       WHERE u."id"=$1 AND u."isActive"`, [userId],
    );
    if (!row?.schoolId || !["ADMIN", "TEACHER"].includes(row.role)) {
      throw new ForbiddenException({ error: "A school-linked staff account is required" });
    }
    if (row.schoolActive === false) {
      throw new ForbiddenException({ error: "This organisation has been deactivated. Contact the platform administrator." });
    }
    return { role: row.role, schoolId: row.schoolId };
  }

  async classAccess(userId: string, classId: string, subjectId?: string | null) {
    const actor = await this.staff(userId);
    if (actor.role === "TEACHER") {
      const found = await this.db.queryOne(
        `SELECT id FROM faculty_assignments WHERE teacher_id=$1 AND school_id=$2 AND class_id=$3
         AND ($4::text IS NULL OR subject_id=$4) LIMIT 1`,
        [userId, actor.schoolId, classId, subjectId || null],
      );
      if (!found) throw new ForbiddenException({ error: "This class or subject is not assigned to you" });
    }
    return actor;
  }

  async classes(userId: string) {
    const actor = await this.staff(userId);
    return (await this.db.query(
      `SELECT sc.id, sc.grade, sc.title FROM "SchoolClass" sc
       WHERE $2::text='ADMIN' OR EXISTS (SELECT 1 FROM faculty_assignments f
         WHERE f.teacher_id=$1 AND f.school_id=$3 AND f.class_id=sc.id)
       ORDER BY sc.grade`, [userId, actor.role, actor.schoolId],
    )).rows;
  }

  async subjects(userId: string, classId: string) {
    const actor = await this.classAccess(userId, classId);
    return (await this.db.query(
      `SELECT s.id, s.name FROM "Subject" s WHERE s."classId"=$1
       AND ($3::text='ADMIN' OR EXISTS (SELECT 1 FROM faculty_assignments f
         WHERE f.teacher_id=$2 AND f.school_id=$4 AND f.subject_id=s.id AND f.class_id=$1))
       ORDER BY s."order", s.id`, [classId, userId, actor.role, actor.schoolId],
    )).rows;
  }
}
