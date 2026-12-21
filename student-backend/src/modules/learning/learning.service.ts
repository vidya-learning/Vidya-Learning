import { randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { open, rename, stat, unlink } from "node:fs/promises";
import { join } from "node:path";
import type { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  PayloadTooLargeException,
  UnsupportedMediaTypeException,
} from "@nestjs/common";
import { newId } from "../../common/ids";
import { AccessService } from "../management/access.service";
import { clientQuery, DbService, SQL_NOW_UTC } from "../../db/db.service";
import { doubtsDir, UPLOADS_URL_PREFIX } from "../../common/uploads";
import type {
  AnswerDoubtInput,
  AssignmentStatus,
  CreateDoubtInput,
  CreateTaskInput,
  DoubtStatus,
  FacultyDoubtListQuery,
  FacultyTaskListQuery,
  GradeSubmissionInput,
  RecordSessionInput,
  TaskKind,
  UpdateTaskInput,
} from "./dto/learning.schemas";

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const PHOTO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

type UploadFile = {
  mimetype: string;
  filename: string;
  file: Readable & { truncated?: boolean };
};

type BadgeRow = {
  code: string;
  name: string;
  description: string;
  icon: string;
  points: number;
  earnedAt: Date | string | null;
};

type DoubtRow = {
  id: string;
  userId: string;
  classId: string | null;
  subjectId: string | null;
  chapterId: string | null;
  sectionId: string | null;
  question: string;
  details: string;
  photoUrl: string | null;
  status: DoubtStatus;
  teacherNote: string;
  escalatedAt: Date | string | null;
  answeredAt: Date | string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
  studentName?: string;
  studentEmail?: string;
  subjectName?: string;
};

type AssignmentRow = {
  id: string;
  title: string;
  description: string;
  classId: string | null;
  subjectId: string | null;
  chapterId: string | null;
  dueAt: Date | string;
  status: AssignmentStatus;
  kind?: TaskKind;
  createdAt: Date | string;
  updatedAt: Date | string;
  subjectName?: string | null;
  className?: string | null;
  submissionStatus?: string | null;
  submissionNote?: string | null;
  submittedAt?: Date | string | null;
};

type TaskRow = AssignmentRow & {
  submissionId: string | null;
  score: number | null;
  feedback: string | null;
};

const DOUBT_COLUMNS = `
  d."id", d."user_id" AS "userId", d."class_id" AS "classId",
  d."subject_id" AS "subjectId", d."chapter_id" AS "chapterId",
  d."section_id" AS "sectionId", d."question", d."details",
  d."photo_url" AS "photoUrl", d."status", d."teacher_note" AS "teacherNote",
  d."escalated_at" AS "escalatedAt", d."answered_at" AS "answeredAt",
  d."created_at" AS "createdAt", d."updated_at" AS "updatedAt"`;

/** `INSERT/UPDATE ... RETURNING` cannot use the `d` alias from a SELECT join. */
const DOUBT_RETURN_COLUMNS = `
  "id", "user_id" AS "userId", "class_id" AS "classId",
  "subject_id" AS "subjectId", "chapter_id" AS "chapterId",
  "section_id" AS "sectionId", "question", "details",
  "photo_url" AS "photoUrl", "status", "teacher_note" AS "teacherNote",
  "escalated_at" AS "escalatedAt", "answered_at" AS "answeredAt",
  "created_at" AS "createdAt", "updated_at" AS "updatedAt"`;

const ASSIGNMENT_COLUMNS = `
  a."id", a."title", a."description", a."class_id" AS "classId",
  a."subject_id" AS "subjectId", a."chapter_id" AS "chapterId",
  a."due_at" AS "dueAt", a."status", a."kind",
  a."created_at" AS "createdAt", a."updated_at" AS "updatedAt",
  s."name" AS "subjectName", sc."title" AS "className"`;

/** `INSERT/UPDATE ... RETURNING` has no `a` alias or joined subject/class rows. */
const ASSIGNMENT_RETURN_COLUMNS = `
  "id", "title", "description", "class_id" AS "classId",
  "subject_id" AS "subjectId", "chapter_id" AS "chapterId",
  "due_at" AS "dueAt", "status",
  "created_at" AS "createdAt", "updated_at" AS "updatedAt"`;

const toIso = (value: Date | string | null | undefined): string | null =>
  value ? new Date(value).toISOString() : null;

const toDoubtDto = (row: DoubtRow) => ({
  id: row.id,
  question: row.question,
  details: row.details,
  status: row.status,
  photoUrl: row.photoUrl,
  classId: row.classId,
  subjectId: row.subjectId,
  chapterId: row.chapterId,
  sectionId: row.sectionId,
  teacherNote: row.teacherNote,
  escalatedAt: toIso(row.escalatedAt),
  answeredAt: toIso(row.answeredAt),
  createdAt: toIso(row.createdAt),
  updatedAt: toIso(row.updatedAt),
  studentName: row.studentName,
  studentEmail: row.studentEmail,
  subjectName: row.subjectName,
});

const toBadgeDto = (row: BadgeRow) => ({
  code: row.code,
  name: row.name,
  description: row.description,
  icon: row.icon,
  points: row.points,
  earnedAt: toIso(row.earnedAt),
});

const mondayOf = (date = new Date()): string => {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const isoDay = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() - isoDay + 1);
  return d.toISOString().slice(0, 10);
};

const imageSignatureMatches = (head: Buffer, ext: string): boolean => {
  if (ext === "jpg") return head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
  if (ext === "png") return head[0] === 0x89 && head.subarray(1, 4).toString("ascii") === "PNG";
  if (ext === "webp") {
    return (
      head.subarray(0, 4).toString("ascii") === "RIFF" &&
      head.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  return false;
};

/** Exported for unit tests: validates the declared MIME type of a doubt photo. */
export const assertDoubtPhotoMime = (mimetype: string): string => {
  const ext = PHOTO_EXT[mimetype.toLowerCase().split(";")[0]!.trim()];
  if (!ext) {
    throw new UnsupportedMediaTypeException({
      error: "Photo must be a JPEG, PNG or WebP image",
    });
  }
  return ext;
};

@Injectable()
export class LearningService {
  constructor(@Inject(DbService) private readonly db: DbService,
    @Inject(AccessService) private readonly access: AccessService) {}

  async facultySummary(staffUserId: string) {
    const staff = await this.access.staff(staffUserId);
    if (!staff || staff.role !== "TEACHER") throw new ForbiddenException({ error: "Teacher access required" });
    const [classes, activities, attendance] = await Promise.all([
      this.db.query(`SELECT COUNT(DISTINCT fa.class_id)::int AS count FROM faculty_assignments fa WHERE fa.teacher_id=$1`, [staffUserId]),
      this.db.query(`SELECT COUNT(*)::int AS count FROM learning_assignments WHERE "teacher_id"=$1`, [staffUserId]),
      this.db.query(`SELECT COUNT(*)::int AS count FROM "attendance_records" WHERE "marked_by"=$1 AND "attendance_date"=CURRENT_DATE`, [staffUserId]),
    ]);
    const students = await this.db.queryOne<{ count: number }>(
      `SELECT COUNT(DISTINCT sp."userId")::int AS count FROM "StudentProfile" sp
       JOIN faculty_assignments fa ON fa.class_id=sp."activeClassId" AND fa.school_id=sp."schoolId"
       WHERE fa.teacher_id=$1`, [staffUserId]);
    return {
      students: students?.count ?? 0,
      classes: classes.rows[0]?.count ?? 0,
      activities: activities.rows[0]?.count ?? 0,
      attendanceToday: attendance.rows[0]?.count ?? 0,
    };
  }

  async facultyClasses(staffUserId: string) {
    const staff = await this.access.staff(staffUserId);
    if (!staff || staff.role !== "TEACHER") throw new ForbiddenException({ error: "Teacher access required" });
    const { rows } = await this.db.query(
      `SELECT c.id,c.title,c.grade,s.name AS "subjectName",
        COUNT(DISTINCT sp."userId")::int AS "studentCount"
       FROM faculty_assignments fa JOIN "SchoolClass" c ON c.id=fa.class_id
       JOIN "Subject" s ON s.id=fa.subject_id
       LEFT JOIN "StudentProfile" sp ON sp."activeClassId"=c.id AND sp."schoolId"=fa.school_id
       WHERE fa.teacher_id=$1 GROUP BY c.id,c.title,c.grade,s.name ORDER BY c.grade,c.title,s.name`,
      [staffUserId]);
    return { classes: rows };
  }

  async facultyProgress(staffUserId: string) {
    const staff = await this.access.staff(staffUserId);
    if (!staff || staff.role !== "TEACHER") throw new ForbiddenException({ error: "Teacher access required" });
    const { rows } = await this.db.query(
      `SELECT DISTINCT u.id,u.name,u.email,sp."activeClassId" AS "classId",
        COALESCE(ROUND(AVG(p.percent))::int,0) AS percent
       FROM faculty_assignments fa JOIN "StudentProfile" sp ON sp."activeClassId"=fa.class_id
       JOIN "User" u ON u.id=sp."userId"
       LEFT JOIN "ChapterProgress" p ON p."userId"=u.id
       WHERE fa.teacher_id=$1 GROUP BY u.id,u.name,u.email,sp."activeClassId" ORDER BY u.name`,
      [staffUserId]);
    return { students: rows };
  }

  private async activeClassId(userId: string): Promise<string | null> {
    const row = await this.db.queryOne<{ activeClassId: string | null }>(
      `SELECT "activeClassId" FROM "StudentProfile" WHERE "userId" = $1`,
      [userId]
    );
    return row?.activeClassId ?? null;
  }

  private async awardBadge(userId: string, code: string): Promise<boolean> {
    const row = await this.db.queryOne<{ code: string }>(
      `INSERT INTO learning_student_badges ("user_id", "badge_code")
       VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING "badge_code" AS "code"`,
      [userId, code]
    );
    if (!row) return false;

    const badge = await this.db.queryOne<{ points: number }>(
      `SELECT "points" FROM learning_badges WHERE "code" = $1`,
      [code]
    );
    if (badge?.points) {
      await this.db.query(
        `INSERT INTO learning_xp_events ("id", "user_id", "points", "reason")
         VALUES ($1, $2, $3, $4)`,
        [newId(), userId, badge.points, `Badge: ${code}`]
      );
    }
    return true;
  }

  async getGamification(userId: string) {
    const [{ rows: xpRows }, { rows: badgeRows }, goal, profile] = await Promise.all([
      this.db.query<{ points: number }>(
        `SELECT COALESCE(SUM("points"), 0)::int AS "points" FROM learning_xp_events WHERE "user_id" = $1`,
        [userId]
      ),
      this.db.query<BadgeRow>(
        `SELECT b."code", b."name", b."description", b."icon", b."points", sb."earned_at" AS "earnedAt"
           FROM learning_student_badges sb
           JOIN learning_badges b ON b."code" = sb."badge_code"
          WHERE sb."user_id" = $1
          ORDER BY sb."earned_at" DESC`,
        [userId]
      ),
      this.db.queryOne<{
        weekStart: string;
        targetMinutes: number;
        progressMinutes: number;
      }>(
        `SELECT "week_start" AS "weekStart", "target_minutes" AS "targetMinutes",
                "progress_minutes" AS "progressMinutes"
           FROM learning_weekly_goals WHERE "user_id" = $1`,
        [userId]
      ),
      this.db.queryOne<{ streakDays: number; studyGoalMinutes: number | null }>(
        `SELECT "streakDays", "studyGoalMinutes" FROM "StudentProfile" WHERE "userId" = $1`,
        [userId]
      ),
    ]);

    const xp = xpRows[0]?.points ?? 0;
    const level = Math.floor(xp / 100) + 1;
    const target = goal?.targetMinutes ?? Math.max(60, (profile?.studyGoalMinutes ?? 30) * 5);
    const progress = goal?.progressMinutes ?? 0;

    return {
      streakDays: profile?.streakDays ?? 0,
      xp,
      level,
      xpToNextLevel: level * 100 - xp,
      badges: badgeRows.map(toBadgeDto),
      weeklyGoal: {
        weekStart: goal?.weekStart ?? mondayOf(),
        targetMinutes: target,
        progressMinutes: progress,
        percent: Math.min(100, Math.round((progress / Math.max(1, target)) * 100)),
        completed: progress >= target,
      },
    };
  }

  async getOverview(userId: string) {
    const [gamification, tasks, doubts, glossary] = await Promise.all([
      this.getGamification(userId),
      this.listTasks(userId),
      this.listDoubts(userId),
      this.listGlossary(),
    ]);
    return { gamification, tasks, doubts, glossary };
  }

  async listGlossary(search?: string) {
    const term = search?.trim();
    const { rows } = await this.db.query<{
      term: string;
      english: string;
      hindi: string;
      pronunciation: string;
      category: string;
    }>(
      `SELECT "term", "english", "hindi", "pronunciation", "category"
         FROM learning_glossary
        WHERE $1::text IS NULL OR "term" ILIKE $2 OR "english" ILIKE $2 OR "hindi" ILIKE $2
        ORDER BY "category", "term"`,
      [term || null, `%${term?.replace(/[\\%_]/g, "") ?? ""}%`]
    );
    return rows;
  }

  private async savePhoto(upload: UploadFile | undefined): Promise<string | null> {
    if (!upload) return null;
    const ext = assertDoubtPhotoMime(upload.mimetype);
    const filename = `${randomUUID()}.${ext}`;
    const finalPath = join(doubtsDir(), filename);
    const tempPath = `${finalPath}.tmp`;

    try {
      await pipeline(upload.file, createWriteStream(tempPath, { flags: "wx" }));
      if (upload.file.truncated || (await stat(tempPath)).size > MAX_PHOTO_BYTES) {
        throw new PayloadTooLargeException({ error: "Photo is too large (max 5 MB)" });
      }
      const handle = await open(tempPath, "r");
      const head = Buffer.alloc(12);
      try {
        const { bytesRead } = await handle.read(head, 0, 12, 0);
        if (bytesRead < 4 || !imageSignatureMatches(head, ext)) {
          throw new UnsupportedMediaTypeException({
            error: "Photo content does not match the declared image type",
          });
        }
      } finally {
        await handle.close();
      }
      await rename(tempPath, finalPath);
      return `${UPLOADS_URL_PREFIX}/doubts/${filename}`;
    } catch (error) {
      await unlink(tempPath).catch(() => undefined);
      throw error;
    }
  }

  async createDoubt(userId: string, input: CreateDoubtInput, upload?: UploadFile) {
    const photoUrl = await this.savePhoto(upload);
    try {
      const row = await this.db.queryOne<DoubtRow>(
        `INSERT INTO learning_doubts
           ("id", "user_id", "class_id", "subject_id", "chapter_id", "section_id",
            "question", "details", "photo_url", "status", "escalated_at")
         VALUES ($1, $2, NULLIF($3, ''), NULLIF($4, ''), NULLIF($5, ''), NULLIF($6, ''),
                 $7, $8, $9, $10, CASE WHEN $10 = 'escalated' THEN ${SQL_NOW_UTC} ELSE NULL END)
         RETURNING ${DOUBT_RETURN_COLUMNS}`,
        [
          newId(),
          userId,
          input.classId || null,
          input.subjectId || null,
          input.chapterId || null,
          input.sectionId || null,
          input.question,
          input.details || "",
          photoUrl,
          input.escalate ? "escalated" : "open",
        ]
      );
      await this.awardBadge(userId, "curious-mind");
      return { doubt: toDoubtDto(row!) };
    } catch (error) {
      if (photoUrl) {
        const name = photoUrl.split("/").pop()!;
        await unlink(join(doubtsDir(), name)).catch(() => undefined);
      }
      throw error;
    }
  }

  async listDoubts(userId: string) {
    const { rows } = await this.db.query<DoubtRow>(
      `SELECT ${DOUBT_COLUMNS} FROM learning_doubts d
        WHERE d."user_id" = $1 ORDER BY d."created_at" DESC`,
      [userId]
    );
    return rows.map(toDoubtDto);
  }

  async escalateDoubt(userId: string, id: string) {
    const row = await this.db.queryOne<DoubtRow>(
      `UPDATE learning_doubts
          SET "status" = 'escalated', "escalated_at" = ${SQL_NOW_UTC}, "updated_at" = ${SQL_NOW_UTC}
        WHERE "id" = $1 AND "user_id" = $2 AND "status" NOT IN ('escalated', 'resolved')
        RETURNING ${DOUBT_RETURN_COLUMNS}`,
      [id, userId]
    );
    if (!row) throw new NotFoundException({ error: "Doubt not found or already resolved" });
    return { doubt: toDoubtDto(row) };
  }

  /** School id for a faculty/admin actor; super admins have no school scope. */
  private async staffSchool(staffUserId: string): Promise<string> {
    const row = await this.db.queryOne<{ role: string; schoolId: string | null }>(
      `SELECT u."role", p."schoolId"
         FROM "User" u
         LEFT JOIN "AdminProfile" p ON p."userId" = u."id"
        WHERE u."id" = $1`,
      [staffUserId]
    );
    if (!row || !["ADMIN", "TEACHER", "SUPER_ADMIN"].includes(row.role)) {
      throw new ForbiddenException({ error: "Staff access required" });
    }
    if (!row.schoolId) {
      throw new ForbiddenException({
        error: "Link your account to an organisation before reviewing doubts.",
      });
    }
    return row.schoolId;
  }

  /** Faculty inbox: doubts raised by students in the same organisation. */
  async listSchoolDoubts(staffUserId: string, query: FacultyDoubtListQuery) {
    const schoolId = await this.staffSchool(staffUserId);
    const statusClause = query.status ? `AND d."status" = $2` : "";
    const params: unknown[] = [schoolId];
    if (query.status) params.push(query.status);

    const { rows } = await this.db.query<DoubtRow>(
      `SELECT ${DOUBT_COLUMNS},
              u."name" AS "studentName", u."email" AS "studentEmail",
              s."name" AS "subjectName"
         FROM learning_doubts d
         JOIN "User" u ON u."id" = d."user_id"
         JOIN "StudentProfile" sp ON sp."userId" = d."user_id"
         LEFT JOIN "Subject" s ON s."id" = d."subject_id"
        WHERE sp."schoolId" = $1 ${statusClause}
        ORDER BY CASE WHEN d."status" IN ('open', 'escalated') THEN 0 ELSE 1 END,
                 d."created_at" DESC
        LIMIT 200`,
      params
    );
    return rows.map(toDoubtDto);
  }

  /** Faculty answer: stores the reply and notifies the student. */
  async answerDoubt(staffUserId: string, id: string, input: AnswerDoubtInput) {
    const schoolId = await this.staffSchool(staffUserId);
    const existing = await this.db.queryOne<DoubtRow>(
      `SELECT ${DOUBT_COLUMNS},
              u."name" AS "studentName", u."email" AS "studentEmail",
              s."name" AS "subjectName"
         FROM learning_doubts d
         JOIN "User" u ON u."id" = d."user_id"
         JOIN "StudentProfile" sp ON sp."userId" = d."user_id"
         LEFT JOIN "Subject" s ON s."id" = d."subject_id"
        WHERE d."id" = $1 AND sp."schoolId" = $2`,
      [id, schoolId]
    );
    if (!existing) throw new NotFoundException({ error: "Doubt not found" });

    const row = await this.db.queryOne<DoubtRow>(
      `UPDATE learning_doubts
          SET "teacher_note" = $2,
              "status" = $3,
              "answered_at" = ${SQL_NOW_UTC},
              "updated_at" = ${SQL_NOW_UTC}
        WHERE "id" = $1
        RETURNING ${DOUBT_RETURN_COLUMNS}`,
      [id, input.answer, input.resolve ? "resolved" : "answered"]
    );
    if (!row) throw new NotFoundException({ error: "Doubt not found" });

    const questionPreview =
      existing.question.length <= 120
        ? existing.question
        : `${existing.question.slice(0, 117).trimEnd()}…`;
    await this.db.query(
      `INSERT INTO "Notification"
         ("id", "userId", "title", "message", "detailedBody", "type", "icon",
          "actionRoute", "actionLabel", "readAt")
       VALUES ($1, $2, $3, $4, $5, 'announcement'::"NotificationType",
               'question-answer', 'LearningHub', 'View answer', NULL)
       ON CONFLICT ("id") DO UPDATE SET
         "title" = EXCLUDED."title",
         "message" = EXCLUDED."message",
         "detailedBody" = EXCLUDED."detailedBody",
         "readAt" = NULL,
         "createdAt" = ${SQL_NOW_UTC}`,
      [
        `doubt-${id}`,
        existing.userId,
        "Your teacher answered a doubt",
        questionPreview,
        input.answer,
      ]
    );

    return {
      doubt: toDoubtDto({
        ...row,
        studentName: existing.studentName,
        studentEmail: existing.studentEmail,
        subjectName: existing.subjectName,
      }),
    };
  }

  async listTasks(userId: string) {
    const classId = await this.activeClassId(userId);
    const { rows } = await this.db.query<TaskRow>(
      `SELECT ${ASSIGNMENT_COLUMNS},
              sub."id" AS "submissionId", sub."status" AS "submissionStatus",
              sub."note" AS "submissionNote", sub."submitted_at" AS "submittedAt",
              sub."score", sub."feedback"
         FROM learning_assignments a
         LEFT JOIN "Subject" s ON s."id" = a."subject_id"
         LEFT JOIN "SchoolClass" sc ON sc."id" = a."class_id"
         LEFT JOIN learning_assignment_submissions sub
           ON sub."assignment_id" = a."id" AND sub."user_id" = $2
        WHERE a."status" = 'published' AND a."class_id" = $1
          AND (a."school_id" IS NULL OR a."school_id" = (
            SELECT "schoolId" FROM "StudentProfile" WHERE "userId" = $2
          ))
        ORDER BY a."due_at" ASC`,
      [classId, userId]
    );

    const now = Date.now();
    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      description: row.description,
      kind: row.kind ?? "activity",
      subjectName: row.subjectName ?? "General",
      className: row.className,
      dueAt: toIso(row.dueAt),
      status: row.submissionStatus ?? (new Date(row.dueAt).getTime() < now ? "late" : "pending"),
      note: row.submissionNote ?? "",
      submittedAt: toIso(row.submittedAt),
      score: row.score,
      feedback: row.feedback,
      isOverdue: new Date(row.dueAt).getTime() < now && !row.submissionStatus,
    }));
  }

  async submitTask(userId: string, id: string, note: string) {
    const result = await this.db.tx(async (client) => {
      const assignment = await clientQuery<{ id: string; due_at: Date }>(
        client,
        `SELECT a."id", a."due_at" FROM learning_assignments a
          JOIN "StudentProfile" sp ON sp."userId" = $2
         WHERE a."id" = $1 AND a."status" = 'published'
           AND a."class_id" = sp."activeClassId"
           AND (a."school_id" IS NULL OR a."school_id" = sp."schoolId")`,
        [id, userId]
      );
      const found = assignment.rows[0];
      if (!found) throw new NotFoundException({ error: "Assignment not found" });

      const status = new Date(found.due_at).getTime() < Date.now() ? "late" : "submitted";
      const submission = await clientQuery<{ id: string; status: string; note: string }>(
        client,
        `INSERT INTO learning_assignment_submissions
           ("id", "assignment_id", "user_id", "status", "note", "submitted_at")
         VALUES ($1, $2, $3, $4, $5, ${SQL_NOW_UTC})
         ON CONFLICT ("assignment_id", "user_id") DO UPDATE SET
           "status" = EXCLUDED."status", "note" = EXCLUDED."note",
           "submitted_at" = EXCLUDED."submitted_at", "updated_at" = ${SQL_NOW_UTC}
         RETURNING "id", "status", "note"`,
        [newId(), id, userId, status, note]
      );
      return submission.rows[0]!;
    });

    await this.awardBadge(userId, "assignment-star");
    return {
      task: {
        id,
        submissionId: result.id,
        status: result.status,
        note: result.note,
      },
    };
  }

  // ------------------------------------------------- faculty activities --

  private taskKindNotification(kind: TaskKind): { type: string; icon: string } {
    if (kind === "quiz" || kind === "test") {
      return { type: "event", icon: "assignment" };
    }
    return { type: "reminder", icon: "assignment" };
  }

  private async notifyClassAboutTask(
    taskId: string,
    schoolId: string,
    classId: string,
    title: string,
    body: string,
    kind: TaskKind
  ): Promise<number> {
    const meta = this.taskKindNotification(kind);
    const preview = body.length <= 160 ? body : `${body.slice(0, 157).trimEnd()}…`;
    const result = await this.db.query(
      `INSERT INTO "Notification"
         ("id", "userId", "title", "message", "detailedBody", "type", "icon",
          "actionRoute", "actionLabel", "readAt")
       SELECT 'task-' || $1::text || '-' || u."id", u."id", $2, $3, $4,
              $5::"NotificationType", $6, 'LearningHub', 'View task', NULL
         FROM "User" u
         JOIN "StudentProfile" sp ON sp."userId" = u."id"
        WHERE sp."schoolId" = $7 AND sp."activeClassId" = $8
       ON CONFLICT ("id") DO NOTHING`,
      [taskId, title, preview, body, meta.type, meta.icon, schoolId, classId]
    );
    return result.rowCount ?? 0;
  }

  private async assertClassAndSubject(classId: string, subjectId: string | null) {
    const cls = await this.db.queryOne<{ id: string }>(
      `SELECT "id" FROM "SchoolClass" WHERE "id" = $1`,
      [classId]
    );
    if (!cls) throw new NotFoundException({ error: "Class not found" });
    if (subjectId) {
      const subject = await this.db.queryOne<{ id: string }>(
        `SELECT "id" FROM "Subject" WHERE "id" = $1 AND "classId" = $2`,
        [subjectId, classId]
      );
      if (!subject) {
        throw new BadRequestException({ error: "The subject does not belong to the selected class" });
      }
    }
  }

  private async findFacultyTask(taskId: string, schoolId: string) {
    return this.db.queryOne<{
      id: string;
      title: string;
      description: string;
      kind: TaskKind;
      classId: string;
      subjectId: string | null;
      dueAt: Date | string;
      status: AssignmentStatus;
    }>(
      `SELECT "id", "title", "description", "kind",
              "class_id" AS "classId", "subject_id" AS "subjectId",
              "due_at" AS "dueAt", "status"
         FROM learning_assignments
        WHERE "id" = $1 AND "school_id" = $2`,
      [taskId, schoolId]
    );
  }

  /** Faculty/principal activity board: tasks and quizzes created for this school. */
  async listFacultyTasks(staffUserId: string, query: FacultyTaskListQuery) {
    const schoolId = await this.staffSchool(staffUserId);
    const conditions = [`a."school_id" = $1`, `a."class_id" IS NOT NULL`, `(
      EXISTS (SELECT 1 FROM "User" u WHERE u.id=$2 AND u.role='ADMIN') OR
      EXISTS (SELECT 1 FROM faculty_assignments f WHERE f.teacher_id=$2 AND f.school_id=$1
        AND f.class_id=a.class_id AND (a.subject_id IS NULL OR f.subject_id=a.subject_id)))`];
    const params: unknown[] = [schoolId, staffUserId];
    if (query.status) {
      params.push(query.status);
      conditions.push(`a."status" = $${params.length}`);
    }
    if (query.classId) {
      params.push(query.classId);
      conditions.push(`a."class_id" = $${params.length}`);
    }

    const { rows } = await this.db.query<{
      id: string;
      title: string;
      description: string;
      kind: TaskKind;
      classId: string;
      className: string;
      subjectId: string | null;
      subjectName: string | null;
      dueAt: Date | string;
      status: AssignmentStatus;
      createdAt: Date | string;
      submittedCount: number;
      gradedCount: number;
      studentCount: number;
    }>(
      `SELECT a."id", a."title", a."description", a."kind",
              a."class_id" AS "classId", sc."title" AS "className",
              a."subject_id" AS "subjectId", s."name" AS "subjectName",
              a."due_at" AS "dueAt", a."status", a."created_at" AS "createdAt",
              (SELECT COUNT(*)::int FROM learning_assignment_submissions sub
                WHERE sub."assignment_id" = a."id" AND sub."status" <> 'pending') AS "submittedCount",
              (SELECT COUNT(*)::int FROM learning_assignment_submissions sub
                WHERE sub."assignment_id" = a."id" AND sub."status" = 'graded') AS "gradedCount",
              (SELECT COUNT(*)::int FROM "StudentProfile" sp
                WHERE sp."schoolId" = a."school_id" AND sp."activeClassId" = a."class_id") AS "studentCount"
         FROM learning_assignments a
         JOIN "SchoolClass" sc ON sc."id" = a."class_id"
         LEFT JOIN "Subject" s ON s."id" = a."subject_id"
        WHERE ${conditions.join(" AND ")}
        ORDER BY a."due_at" DESC
        LIMIT 200`,
      params
    );

    return rows.map((row) => ({
      ...row,
      dueAt: toIso(row.dueAt),
      createdAt: toIso(row.createdAt),
    }));
  }

  async createFacultyTask(staffUserId: string, input: CreateTaskInput) {
    const schoolId = await this.staffSchool(staffUserId);
    const subjectId = input.subjectId ? input.subjectId : null;
    await this.assertClassAndSubject(input.classId, subjectId);
    await this.access.classAccess(staffUserId, input.classId, subjectId);

    const id = newId();
    const row = await this.db.queryOne<{
      id: string;
      title: string;
      kind: TaskKind;
      dueAt: Date | string;
      status: AssignmentStatus;
    }>(
      `INSERT INTO learning_assignments
         ("id", "teacher_id", "school_id", "class_id", "subject_id", "title",
          "description", "kind", "due_at", "status")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING "id", "title", "kind", "due_at" AS "dueAt", "status"`,
      [
        id,
        staffUserId,
        schoolId,
        input.classId,
        subjectId,
        input.title,
        input.description,
        input.kind,
        input.dueAt,
        input.status,
      ]
    );
    if (!row) throw new NotFoundException({ error: "Could not create the activity" });

    let notificationsSent = 0;
    if (input.status === "published") {
      notificationsSent = await this.notifyClassAboutTask(
        id,
        schoolId,
        input.classId,
        input.title,
        input.description,
        input.kind
      );
    }

    return {
      task: {
        id: row.id,
        title: row.title,
        kind: row.kind,
        dueAt: toIso(row.dueAt),
        status: row.status,
      },
      notificationsSent,
    };
  }

  async updateFacultyTask(staffUserId: string, id: string, input: UpdateTaskInput) {
    const schoolId = await this.staffSchool(staffUserId);
    const existing = await this.findFacultyTask(id, schoolId);
    if (!existing) throw new NotFoundException({ error: "Activity not found" });
    await this.access.classAccess(staffUserId, existing.classId, existing.subjectId);

    const classId = input.classId ? input.classId : existing.classId;
    const subjectId =
      input.subjectId === undefined ? existing.subjectId : input.subjectId || null;
    await this.access.classAccess(staffUserId, classId, subjectId);
    if (input.classId || input.subjectId !== undefined) {
      await this.assertClassAndSubject(classId, subjectId);
    }

    const sets: string[] = [];
    const params: unknown[] = [];
    const add = (column: string, value: unknown) => {
      params.push(value);
      sets.push(`"${column}" = $${params.length}`);
    };
    if (input.title !== undefined) add("title", input.title);
    if (input.description !== undefined) add("description", input.description);
    if (input.classId !== undefined) add("class_id", classId);
    if (input.subjectId !== undefined) add("subject_id", subjectId);
    if (input.kind !== undefined) add("kind", input.kind);
    if (input.dueAt !== undefined) add("due_at", input.dueAt);
    if (input.status !== undefined) add("status", input.status);
    if (sets.length === 0) {
      return { task: { ...existing, dueAt: toIso(existing.dueAt) }, notificationsSent: 0 };
    }

    sets.push(`"updated_at" = ${SQL_NOW_UTC}`);
    params.push(id, schoolId);
    const result = await this.db.query(
      `UPDATE learning_assignments SET ${sets.join(", ")}
        WHERE "id" = $${params.length - 1} AND "school_id" = $${params.length}`,
      params
    );
    if (result.rowCount === 0) throw new NotFoundException({ error: "Activity not found" });

    let notificationsSent = 0;
    const nextStatus = input.status ?? existing.status;
    if (nextStatus === "published" && existing.status !== "published") {
      const next = await this.findFacultyTask(id, schoolId);
      if (next) {
        notificationsSent = await this.notifyClassAboutTask(
          id,
          schoolId,
          next.classId,
          next.title,
          next.description,
          next.kind
        );
      }
    }

    const updated = await this.findFacultyTask(id, schoolId);
    return {
      task: updated ? { ...updated, dueAt: toIso(updated.dueAt) } : null,
      notificationsSent,
    };
  }

  async deleteFacultyTask(staffUserId: string, id: string) {
    const schoolId = await this.staffSchool(staffUserId);
    const task = await this.findFacultyTask(id, schoolId);
    if (!task) throw new NotFoundException({ error: "Activity not found" });
    await this.access.classAccess(staffUserId, task.classId, task.subjectId);
    const result = await this.db.query(
      `DELETE FROM learning_assignments WHERE "id" = $1 AND "school_id" = $2`,
      [id, schoolId]
    );
    if (result.rowCount === 0) throw new NotFoundException({ error: "Activity not found" });
    return { success: true };
  }

  /** Submission roster for one activity, including students who have not submitted. */
  async listTaskSubmissions(staffUserId: string, taskId: string) {
    const schoolId = await this.staffSchool(staffUserId);
    const task = await this.findFacultyTask(taskId, schoolId);
    if (!task) throw new NotFoundException({ error: "Activity not found" });
    await this.access.classAccess(staffUserId, task.classId, task.subjectId);

    const { rows } = await this.db.query<{
      studentId: string;
      studentName: string;
      studentEmail: string;
      submissionId: string | null;
      submissionStatus: string | null;
      note: string | null;
      submittedAt: Date | string | null;
      score: number | null;
      feedback: string | null;
    }>(
      `SELECT u."id" AS "studentId", u."name" AS "studentName", u."email" AS "studentEmail",
              sub."id" AS "submissionId", sub."status" AS "submissionStatus",
              sub."note", sub."submitted_at" AS "submittedAt", sub."score", sub."feedback"
         FROM "StudentProfile" sp
         JOIN "User" u ON u."id" = sp."userId"
         LEFT JOIN learning_assignment_submissions sub
           ON sub."user_id" = u."id" AND sub."assignment_id" = $1
        WHERE sp."schoolId" = $2 AND sp."activeClassId" = $3
        ORDER BY u."name" ASC`,
      [taskId, schoolId, task.classId]
    );

    const now = Date.now();
    return {
      task: { ...task, dueAt: toIso(task.dueAt) },
      students: rows.map((row) => ({
        studentId: row.studentId,
        studentName: row.studentName,
        studentEmail: row.studentEmail,
        submissionId: row.submissionId,
        status:
          row.submissionStatus ?? (new Date(task.dueAt).getTime() < now ? "late" : "pending"),
        note: row.note ?? "",
        submittedAt: row.submittedAt ? toIso(row.submittedAt) : null,
        score: row.score,
        feedback: row.feedback ?? "",
      })),
    };
  }

  async gradeSubmission(
    staffUserId: string,
    taskId: string,
    submissionId: string,
    input: GradeSubmissionInput
  ) {
    const schoolId = await this.staffSchool(staffUserId);
    const task = await this.findFacultyTask(taskId, schoolId);
    if (!task) throw new NotFoundException({ error: "Activity not found" });
    await this.access.classAccess(staffUserId, task.classId, task.subjectId);

    const submission = await this.db.queryOne<{
      id: string;
      userId: string;
      studentName: string;
    }>(
      `SELECT sub."id", sub."user_id" AS "userId", u."name" AS "studentName"
         FROM learning_assignment_submissions sub
         JOIN learning_assignments a ON a."id" = sub."assignment_id"
         JOIN "User" u ON u."id" = sub."user_id"
        WHERE sub."id" = $1 AND sub."assignment_id" = $2 AND a."school_id" = $3`,
      [submissionId, taskId, schoolId]
    );
    if (!submission) throw new NotFoundException({ error: "Submission not found" });

    await this.db.query(
      `UPDATE learning_assignment_submissions
          SET "score" = $2, "feedback" = $3, "status" = 'graded',
              "updated_at" = ${SQL_NOW_UTC}
        WHERE "id" = $1`,
      [submissionId, input.score, input.feedback]
    );

    await this.db.query(
      `INSERT INTO "Notification"
         ("id", "userId", "title", "message", "detailedBody", "type", "icon",
          "actionRoute", "actionLabel", "readAt")
       VALUES ($1, $2, $3, $4, $5, 'grade'::"NotificationType",
               'grading', 'LearningHub', 'View feedback', NULL)
       ON CONFLICT ("id") DO UPDATE SET
         "title" = EXCLUDED."title",
         "message" = EXCLUDED."message",
         "detailedBody" = EXCLUDED."detailedBody",
         "readAt" = NULL,
         "createdAt" = ${SQL_NOW_UTC}`,
      [
        `task-grade-${submissionId}`,
        submission.userId,
        `${task.title} graded`,
        `You scored ${input.score}/100`,
        input.feedback || `Your submission for ${task.title} has been graded.`,
      ]
    );

    return {
      submission: {
        id: submissionId,
        studentName: submission.studentName,
        score: input.score,
        feedback: input.feedback,
        status: "graded",
      },
    };
  }

  /** Records a study session, recalculates streaks, XP, badges and the weekly goal. */
  async recordSession(userId: string, input: RecordSessionInput) {
    const today = new Date().toISOString().slice(0, 10);
    const newBadges: string[] = [];

    const gamification = await this.db.tx(async (client) => {
      // A provisioned student may not have opened their profile yet.
      await clientQuery(
        client,
        `INSERT INTO "StudentProfile" ("id", "userId", "updatedAt")
         VALUES ($1, $2, ${SQL_NOW_UTC})
         ON CONFLICT ("userId") DO NOTHING`,
        [newId(), userId]
      );

      await clientQuery(
        client,
        `INSERT INTO learning_study_sessions ("user_id", "day", "minutes")
         VALUES ($1, $2::date, $3)
         ON CONFLICT ("user_id", "day") DO UPDATE
           SET "minutes" = learning_study_sessions."minutes" + EXCLUDED."minutes"`,
        [userId, today, input.minutes]
      );

      const profile = await clientQuery<{ studyGoalMinutes: number | null }>(
        client,
        `SELECT "studyGoalMinutes" FROM "StudentProfile" WHERE "userId" = $1`,
        [userId]
      );
      const target = Math.max(60, (profile.rows[0]?.studyGoalMinutes ?? 30) * 5);
      await clientQuery(
        client,
        `INSERT INTO learning_weekly_goals
           ("user_id", "week_start", "target_minutes", "progress_minutes")
         VALUES ($1, $2::date, $3, $4)
         ON CONFLICT ("user_id") DO UPDATE SET
           "week_start" = EXCLUDED."week_start",
           "target_minutes" = EXCLUDED."target_minutes",
           "progress_minutes" = CASE
             WHEN EXCLUDED."week_start" = learning_weekly_goals."week_start"
               THEN learning_weekly_goals."progress_minutes" + EXCLUDED."progress_minutes"
             ELSE EXCLUDED."progress_minutes" END,
           "updated_at" = ${SQL_NOW_UTC}`,
        [userId, mondayOf(), target, input.minutes]
      );

      await clientQuery(
        client,
        `INSERT INTO learning_xp_events ("id", "user_id", "points", "reason")
         VALUES ($1, $2, $3, $4)`,
        [newId(), userId, input.minutes, "Study session"]
      );

      const sessions = await clientQuery<{ day: string }>(
        client,
        `SELECT "day"::text AS "day" FROM learning_study_sessions
          WHERE "user_id" = $1 AND "day" <= $2::date
          ORDER BY "day" DESC LIMIT 370`,
        [userId, today]
      );
      const days = new Set(sessions.rows.map((r) => String(r.day).slice(0, 10)));
      let cursor = new Date(`${today}T00:00:00Z`);
      if (!days.has(today)) {
        cursor = new Date(cursor.getTime() - 86_400_000);
      }
      let streak = 0;
      while (days.has(cursor.toISOString().slice(0, 10))) {
        streak += 1;
        cursor = new Date(cursor.getTime() - 86_400_000);
      }
      await clientQuery(
        client,
        `UPDATE "StudentProfile" SET "streakDays" = $2, "updatedAt" = ${SQL_NOW_UTC}
          WHERE "userId" = $1`,
        [userId, streak]
      );

      if (streak >= 7) {
        const awarded = await clientQuery<{ code: string }>(
          client,
          `INSERT INTO learning_student_badges ("user_id", "badge_code")
           VALUES ($1, 'streak-7') ON CONFLICT DO NOTHING RETURNING "badge_code" AS "code"`,
          [userId]
        );
        if (awarded.rows[0]) newBadges.push("streak-7");
      }
      const firstStep = await clientQuery<{ code: string }>(
        client,
        `INSERT INTO learning_student_badges ("user_id", "badge_code")
         VALUES ($1, 'first-step') ON CONFLICT DO NOTHING RETURNING "badge_code" AS "code"`,
        [userId]
      );
      if (firstStep.rows[0]) newBadges.push("first-step");
      return true;
    });

    if (!gamification) throw new BadRequestException({ error: "Could not record session" });
    return { success: true, newBadges, gamification: await this.getGamification(userId) };
  }
}
