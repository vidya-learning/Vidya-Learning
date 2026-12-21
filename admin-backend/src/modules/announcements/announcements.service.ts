import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { newId } from "../../common/ids";
import { DbService } from "../../db/db.service";
import type {
  AnnouncementListQuery,
  CreateAnnouncementInput,
} from "./dto/announcements.schemas";

type AnnouncementRow = {
  id: string;
  title: string;
  body: string;
  audience: string;
  category: string;
  classId: string | null;
  className: string | null;
  pinned: boolean;
  createdAt: Date | string;
  authorName: string | null;
  recipientCount?: string;
};

type StaffContext = { userId: string; role: string; schoolId: string | null };

const CATEGORY_META: Record<
  string,
  { type: string; icon: string; actionLabel: string }
> = {
  general: { type: "announcement", icon: "campaign", actionLabel: "Read announcement" },
  exam: { type: "alert", icon: "assignment", actionLabel: "View exam details" },
  holiday: { type: "event", icon: "beach-access", actionLabel: "View holiday notice" },
  fees: { type: "alert", icon: "payments", actionLabel: "View fee notice" },
  attendance: { type: "reminder", icon: "fact-check", actionLabel: "View attendance notice" },
  result: { type: "grade", icon: "grading", actionLabel: "View results" },
};

const COLUMNS = `
  a."id", a."title", a."body", a."audience", a."category",
  a."classId", a."pinned", a."createdAt",
  sc."title" AS "className", u."name" AS "authorName"`;

const toDto = (row: AnnouncementRow) => ({
  id: row.id,
  title: row.title,
  body: row.body,
  audience: row.audience,
  category: row.category,
  classId: row.classId,
  className: row.className,
  pinned: row.pinned,
  createdAt: new Date(row.createdAt).toISOString(),
  authorName: row.authorName,
  recipientCount: row.recipientCount ? parseInt(row.recipientCount, 10) : undefined,
});

const preview = (body: string): string =>
  body.length <= 160 ? body : `${body.slice(0, 157).trimEnd()}…`;

@Injectable()
export class AnnouncementsService {
  constructor(@Inject(DbService) private readonly db: DbService) {}

  private async staff(userId: string): Promise<StaffContext> {
    const row = await this.db.queryOne<StaffContext>(
      `SELECT u."id" AS "userId", u."role", p."schoolId"
         FROM "User" u
         LEFT JOIN "AdminProfile" p ON p."userId" = u."id"
        WHERE u."id" = $1`,
      [userId]
    );
    if (!row || !["ADMIN", "TEACHER", "SUPER_ADMIN"].includes(row.role)) {
      throw new ForbiddenException({ error: "Staff access required" });
    }
    if (!row.schoolId) {
      throw new ForbiddenException({
        error: "Link your account to an organisation before publishing announcements.",
      });
    }
    return row;
  }

  async create(userId: string, input: CreateAnnouncementInput) {
    const staff = await this.staff(userId);
    const classId = input.classId ? input.classId : null;

    if (classId) {
      const cls = await this.db.queryOne<{ id: string }>(
        `SELECT "id" FROM "SchoolClass" WHERE "id" = $1`,
        [classId]
      );
      if (!cls) throw new NotFoundException({ error: "Class not found" });
    }

    const id = newId();
    const meta = CATEGORY_META[input.category] ?? CATEGORY_META.general;
    const { row, studentCount, facultyCount } = await this.db.tx(async (client) => {
      const inserted = await client.query<AnnouncementRow>(
        `INSERT INTO "Announcement"
           ("id", "schoolId", "authorUserId", "title", "body", "audience", "category", "classId", "pinned")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING "id", "title", "body", "audience", "category", "classId", "pinned", "createdAt"`,
        [id, staff.schoolId, userId, input.title, input.body, input.audience, input.category, classId, input.pinned]
      );

      let students = 0;
      let faculty = 0;

      if (input.audience === "all" || input.audience === "students") {
        const result = await client.query(
          `INSERT INTO "Notification"
             ("id", "userId", "title", "message", "detailedBody", "type", "icon",
              "actionRoute", "actionLabel", "readAt")
           SELECT 'ann-' || $1::text || '-' || u."id", u."id", $2, $3, $4,
                  $5::"NotificationType", $6, 'Notifications', $7, NULL
             FROM "User" u
             JOIN "StudentProfile" sp ON sp."userId" = u."id"
            WHERE sp."schoolId" = $8
              AND ($9::text IS NULL OR sp."activeClassId" = $9)
           ON CONFLICT ("id") DO NOTHING`,
          [
            id,
            input.title,
            preview(input.body),
            input.body,
            meta.type,
            meta.icon,
            meta.actionLabel,
            staff.schoolId,
            classId,
          ]
        );
        students = result.rowCount ?? 0;
      }

      if (input.audience === "all" || input.audience === "faculty") {
        const result = await client.query(
          `INSERT INTO "Notification"
             ("id", "userId", "title", "message", "detailedBody", "type", "icon",
              "actionRoute", "actionLabel", "readAt")
           SELECT 'ann-' || $1::text || '-' || u."id", u."id", $2, $3, $4,
                  $5::"NotificationType", $6, 'Home', $7, NULL
             FROM "User" u
             JOIN "AdminProfile" p ON p."userId" = u."id"
            WHERE p."schoolId" = $8 AND u."role" = 'TEACHER' AND u."id" <> $9
           ON CONFLICT ("id") DO NOTHING`,
          [
            id,
            input.title,
            preview(input.body),
            input.body,
            meta.type,
            meta.icon,
            meta.actionLabel,
            staff.schoolId,
            userId,
          ]
        );
        faculty = result.rowCount ?? 0;
      }

      const author = await client.query<{ name: string }>(
        `SELECT "name" FROM "User" WHERE "id" = $1`,
        [userId]
      );
      const className = classId
        ? (
            await client.query<{ title: string }>(
              `SELECT "title" FROM "SchoolClass" WHERE "id" = $1`,
              [classId]
            )
          ).rows[0]?.title ?? null
        : null;

      return {
        row: {
          ...inserted.rows[0],
          authorName: author.rows[0]?.name ?? null,
          className,
        } as AnnouncementRow,
        studentCount: students,
        facultyCount: faculty,
      };
    });

    return {
      announcement: {
        ...toDto(row),
        recipientCount: studentCount + facultyCount,
      },
      notificationsSent: studentCount + facultyCount,
    };
  }

  async listForStaff(userId: string, query: AnnouncementListQuery) {
    const staff = await this.staff(userId);
    const categoryClause = query.category ? `AND a."category" = $2` : "";
    const params: unknown[] = [staff.schoolId];
    if (query.category) params.push(query.category);

    const { rows } = await this.db.query<AnnouncementRow>(
      `SELECT ${COLUMNS}
         FROM "Announcement" a
         JOIN "User" u ON u."id" = a."authorUserId"
         LEFT JOIN "SchoolClass" sc ON sc."id" = a."classId"
        WHERE a."schoolId" = $1 ${categoryClause}
        ORDER BY a."pinned" DESC, a."createdAt" DESC
        LIMIT 200`,
      params
    );
    return rows.map(toDto);
  }

  async deleteForStaff(userId: string, id: string) {
    const staff = await this.staff(userId);
    const row = await this.db.queryOne<{ authorUserId: string }>(
      `SELECT "authorUserId" FROM "Announcement"
        WHERE "id" = $1 AND "schoolId" = $2`,
      [id, staff.schoolId]
    );
    if (!row) throw new NotFoundException({ error: "Announcement not found" });
    if (staff.role === "TEACHER" && row.authorUserId !== userId) {
      throw new ForbiddenException({
        error: "Teachers can only remove announcements they created.",
      });
    }
    await this.db.query(
      `DELETE FROM "Notification" WHERE "id" LIKE $1`,
      [`ann-${id}-%`]
    );
    await this.db.query(`DELETE FROM "Announcement" WHERE "id" = $1`, [id]);
    return { success: true };
  }

  async listForStudent(userId: string) {
    const profile = await this.db.queryOne<{
      schoolId: string | null;
      activeClassId: string | null;
    }>(
      `SELECT "schoolId", "activeClassId" FROM "StudentProfile" WHERE "userId" = $1`,
      [userId]
    );
    if (!profile?.schoolId) return [];

    const { rows } = await this.db.query<AnnouncementRow>(
      `SELECT ${COLUMNS}
         FROM "Announcement" a
         JOIN "User" u ON u."id" = a."authorUserId"
         LEFT JOIN "SchoolClass" sc ON sc."id" = a."classId"
        WHERE a."schoolId" = $1
          AND a."audience" IN ('all', 'students')
          AND (a."classId" IS NULL OR a."classId" = $2)
        ORDER BY a."pinned" DESC, a."createdAt" DESC
        LIMIT 200`,
      [profile.schoolId, profile.activeClassId]
    );
    return rows.map(toDto);
  }
}
