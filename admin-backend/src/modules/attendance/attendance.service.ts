import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { newId } from "../../common/ids";
import { AccessService } from "../management/access.service";
import { DbService, SQL_NOW_UTC } from "../../db/db.service";
import type { MarkAttendanceInput } from "./dto/attendance.schemas";

export type AttendanceDayStatus = "present" | "half_day" | "absent";

type RosterRow = {
  studentId: string;
  name: string;
  email: string;
  rollNumber: string | null;
  section: string | null;
  schoolName: string | null;
  morning: boolean | null;
  afternoon: boolean | null;
};

type StudentRecordRow = {
  date: string;
  morning: boolean | null;
  afternoon: boolean | null;
};

const todayIso = () => new Date().toISOString().slice(0, 10);

export const computeAttendanceDay = (
  morning: boolean | null,
  afternoon: boolean | null
): { status: AttendanceDayStatus | null; score: number | null } => {
  if (morning === null && afternoon === null) {
    return { status: null, score: null };
  }
  const count = (morning === true ? 1 : 0) + (afternoon === true ? 1 : 0);
  if (count === 2) return { status: "present", score: 1 };
  if (count === 1) return { status: "half_day", score: 0.5 };
  return { status: "absent", score: 0 };
};

@Injectable()
export class AttendanceService {
  constructor(@Inject(DbService) private readonly db: DbService,
    @Inject(AccessService) private readonly access: AccessService) {}

  async listClasses(staffUserId: string) {
    const actor = await this.access.staff(staffUserId);
    const { rows } = await this.db.query<{
      id: string;
      grade: number;
      title: string;
      subtitle: string;
      studentCount: number;
    }>(
      `SELECT sc."id", sc."grade", sc."title", sc."subtitle",
              (SELECT COUNT(*)::int FROM "StudentProfile" sp
                JOIN "User" u ON u."id" = sp."userId"
               WHERE sp."activeClassId" = sc."id" AND sp."schoolId"=$2 AND u."isActive" AND u."role" = 'STUDENT') AS "studentCount"
         FROM "SchoolClass" sc
        WHERE $3::text='ADMIN' OR EXISTS (SELECT 1 FROM faculty_assignments f
          WHERE f.teacher_id=$1 AND f.school_id=$2 AND f.class_id=sc.id)
        ORDER BY sc."grade" ASC, sc."id" ASC`,
      [staffUserId, actor.schoolId, actor.role]
    );
    return rows;
  }

  async getClassRoster(staffUserId: string, classId: string, date?: string, section?: string) {
    const actor = await this.access.classAccess(staffUserId, classId);
    const targetDate = date || todayIso();
    const cls = await this.db.queryOne<{ id: string; title: string }>(
      `SELECT "id", "title" FROM "SchoolClass" WHERE "id" = $1`,
      [classId]
    );
    if (!cls) throw new NotFoundException({ error: "Class not found" });

    const params: unknown[] = [classId, targetDate, actor.schoolId];
    let sectionClause = "";
    if (section && section.trim() && section.trim().toUpperCase() !== "ALL") {
      params.push(section.trim().toUpperCase());
      sectionClause = `AND UPPER(COALESCE(sp."section", '')) = $${params.length}`;
    }

    const { rows } = await this.db.query<RosterRow>(
      `SELECT u."id" AS "studentId",
              u."name",
              u."email",
              sp."rollNumber",
              sp."section",
              sp."schoolName",
              ar."morning",
              ar."afternoon"
         FROM "StudentProfile" sp
         JOIN "User" u ON u."id" = sp."userId"
         LEFT JOIN "attendance_records" ar
           ON ar."student_id" = u."id" AND ar."attendance_date" = $2::date
        WHERE u."role" = 'STUDENT'
           AND sp."activeClassId" = $1
           AND sp."schoolId" = $3 AND u."isActive"
          ${sectionClause}
        ORDER BY NULLIF(sp."rollNumber", '') ASC NULLS LAST, u."name" ASC`,
      params
    );

    const students = rows.map((row) => {
      const calc = computeAttendanceDay(row.morning, row.afternoon);
      return {
        studentId: row.studentId,
        name: row.name,
        email: row.email,
        rollNumber: row.rollNumber,
        section: row.section,
        schoolName: row.schoolName,
        morning: row.morning,
        afternoon: row.afternoon,
        status: calc.status,
        score: calc.score,
      };
    });

    return {
      classId: cls.id,
      classTitle: cls.title,
      date: targetDate,
      students,
    };
  }

  async markSessionAttendance(staffUserId: string, input: MarkAttendanceInput) {
    const parsedDate = new Date(`${input.date}T00:00:00.000Z`);
    if (
      Number.isNaN(parsedDate.getTime()) ||
      parsedDate.toISOString().slice(0, 10) !== input.date ||
      input.date > todayIso()
    ) {
      throw new BadRequestException({
        error: "Attendance date must be a valid date no later than today",
      });
    }

    const actor = await this.access.classAccess(staffUserId, input.classId);
    const cls = await this.db.queryOne<{ id: string }>(
      `SELECT "id" FROM "SchoolClass" WHERE "id" = $1`,
      [input.classId]
    );
    if (!cls) throw new NotFoundException({ error: "Class not found" });

    const studentIds = input.entries.map((entry) => entry.studentId);
    const { rows: validUsers } = await this.db.query<{ id: string }>(
      `SELECT u."id" FROM "User" u JOIN "StudentProfile" sp ON sp."userId"=u.id
       WHERE u."id" = ANY($1::text[]) AND u."role" = 'STUDENT' AND u."isActive"
       AND sp."schoolId"=$2 AND sp."activeClassId"=$3`,
      [studentIds, actor.schoolId, input.classId]
    );
    if (validUsers.length !== studentIds.length) {
      throw new BadRequestException({ error: "One or more student ids are invalid" });
    }

    const isMorning = input.session === "morning";
    const updateCol = isMorning ? `"morning"` : `"afternoon"`;
    const insertMorning = isMorning ? "entry.present" : "NULL";
    const insertAfternoon = isMorning ? "NULL" : "entry.present";
    await this.db.query(
      `INSERT INTO "attendance_records"
         ("id", "student_id", "class_id", "attendance_date", "morning", "afternoon", "marked_by", "updated_at")
       SELECT entry.id, entry.student_id, $4, $5::date,
              ${insertMorning}, ${insertAfternoon}, $6, ${SQL_NOW_UTC}
         FROM unnest($1::text[], $2::text[], $3::boolean[]) AS entry(id, student_id, present)
       ON CONFLICT ("student_id", "attendance_date") DO UPDATE SET
         "class_id" = EXCLUDED."class_id",
         ${updateCol} = EXCLUDED.${updateCol},
         "marked_by" = EXCLUDED."marked_by",
         "updated_at" = ${SQL_NOW_UTC}`,
      [
        input.entries.map(() => newId()),
        studentIds,
        input.entries.map((entry) => entry.present),
        input.classId,
        input.date,
        staffUserId,
      ]
    );

    const roster = await this.getClassRoster(staffUserId, input.classId, input.date);
    return {
      success: true,
      classId: input.classId,
      date: input.date,
      session: input.session,
      updatedCount: input.entries.length,
      students: roster.students,
    };
  }

  async getMyAttendance(studentUserId: string, days = 140, month?: string) {
    const endDateToday = todayIso();
    let startDate: string;
    let endDate: string;
    if (month) {
      const [yearStr, monthStr] = month.split("-");
      const year = Number(yearStr);
      const mon = Number(monthStr);
      if (!Number.isFinite(year) || !Number.isFinite(mon) || mon < 1 || mon > 12) {
        throw new BadRequestException({ error: "Invalid month format" });
      }
      const lastDay = new Date(Date.UTC(year, mon, 0)).getUTCDate();
      startDate = `${yearStr}-${monthStr}-01`;
      endDate = `${yearStr}-${monthStr}-${String(lastDay).padStart(2, "0")}`;
    } else {
      endDate = endDateToday;
      const start = new Date(`${endDate}T00:00:00Z`);
      start.setUTCDate(start.getUTCDate() - (days - 1));
      startDate = start.toISOString().slice(0, 10);
    }

    const [{ rows }, { rows: allRows }] = await Promise.all([
      this.db.query<StudentRecordRow>(
        `SELECT "attendance_date"::text AS "date", "morning", "afternoon"
           FROM "attendance_records"
          WHERE "student_id" = $1
            AND "attendance_date" >= $2::date
            AND "attendance_date" <= $3::date
          ORDER BY "attendance_date" ASC`,
        [studentUserId, startDate, endDate]
      ),
      this.db.query<StudentRecordRow>(
        `SELECT "attendance_date"::text AS "date", "morning", "afternoon"
           FROM "attendance_records"
          WHERE "student_id" = $1
          ORDER BY "attendance_date" ASC`,
        [studentUserId]
      ),
    ]);

    let presentDays = 0;
    let halfDays = 0;
    let absentDays = 0;

    const records = rows
      .map((row) => {
        const date = String(row.date).slice(0, 10);
        const calc = computeAttendanceDay(row.morning, row.afternoon);
        if (!calc.status || calc.score === null) return null;
        if (calc.status === "present") presentDays += 1;
        else if (calc.status === "half_day") halfDays += 1;
        else absentDays += 1;
        return {
          date,
          morning: row.morning,
          afternoon: row.afternoon,
          status: calc.status,
          score: calc.score,
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null);

    let currentStreak = 0;
    let bestStreak = 0;
    let runningStreak = 0;
    const allStatuses: AttendanceDayStatus[] = [];

    for (const row of allRows) {
      const calc = computeAttendanceDay(row.morning, row.afternoon);
      if (!calc.status) continue;
      allStatuses.push(calc.status);
      if (calc.status === "present") {
        runningStreak += 1;
        if (runningStreak > bestStreak) bestStreak = runningStreak;
      } else {
        runningStreak = 0;
      }
    }

    for (let i = allStatuses.length - 1; i >= 0; i--) {
      if (allStatuses[i] === "present") currentStreak += 1;
      else break;
    }

    const totalDays = records.length;
    const attendanceUnits = presentDays + halfDays * 0.5;
    const attendancePercent =
      totalDays > 0 ? Math.round((attendanceUnits / totalDays) * 100) : 0;

    return {
      month: month ?? null,
      startDate,
      endDate,
      summary: {
        totalDays,
        presentDays,
        halfDays,
        absentDays,
        attendanceUnits,
        attendancePercent,
        currentStreak,
        bestStreak,
      },
      records,
    };
  }
}
