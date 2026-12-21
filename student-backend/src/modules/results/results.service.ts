import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { newId } from "../../common/ids";
import { DbService, SQL_NOW_UTC } from "../../db/db.service";
import type {
  CreateExamResultInput,
  PublishResultsInput,
  StaffResultListQuery,
} from "./dto/results.schemas";

type StaffContext = { userId: string; role: string; schoolId: string | null };

type ResultRow = {
  id: string;
  studentId: string;
  studentName: string | null;
  studentEmail: string | null;
  classId: string | null;
  className: string | null;
  subjectId: string | null;
  subjectName: string | null;
  examTitle: string;
  examDate: string;
  marksObtained: string;
  maxMarks: string;
  grade: string;
  remarks: string;
  published: boolean;
  publishedAt: Date | string | null;
  createdAt: Date | string;
};

type StudentRow = {
  id: string;
  name: string;
  email: string;
  grade: string | null;
  section: string | null;
  classId: string | null;
};

/** Simple percentage → grade ladder used for report cards. */
export const gradeForPercentage = (percentage: number): string => {
  if (percentage >= 90) return "A+";
  if (percentage >= 80) return "A";
  if (percentage >= 70) return "B";
  if (percentage >= 60) return "C";
  if (percentage >= 50) return "D";
  if (percentage >= 40) return "E";
  return "F";
};

const RESULT_COLUMNS = `
  r."id", r."studentId", r."classId", r."subjectId",
  r."examTitle", r."examDate"::text AS "examDate",
  r."marksObtained"::text AS "marksObtained",
  r."maxMarks"::text AS "maxMarks",
  r."grade", r."remarks", r."published",
  r."publishedAt", r."createdAt",
  su."name" AS "studentName", su."email" AS "studentEmail",
  sc."title" AS "className", sub."name" AS "subjectName"`;

const toDto = (row: ResultRow) => ({
  id: row.id,
  studentId: row.studentId,
  studentName: row.studentName,
  studentEmail: row.studentEmail,
  classId: row.classId,
  className: row.className,
  subjectId: row.subjectId,
  subjectName: row.subjectName,
  examTitle: row.examTitle,
  examDate: String(row.examDate).slice(0, 10),
  marksObtained: Number(row.marksObtained),
  maxMarks: Number(row.maxMarks),
  percentage: Math.round((Number(row.marksObtained) / Number(row.maxMarks)) * 100),
  grade: row.grade,
  remarks: row.remarks,
  published: row.published,
  publishedAt: row.publishedAt ? new Date(row.publishedAt).toISOString() : null,
  createdAt: new Date(row.createdAt).toISOString(),
});

@Injectable()
export class ResultsService {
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
        error: "Link your account to an organisation before managing results.",
      });
    }
    return row;
  }

  async listStudents(userId: string) {
    const staff = await this.staff(userId);
    const { rows } = await this.db.query<StudentRow>(
      `SELECT u."id", u."name", u."email", sp."grade", sp."section",
              sp."activeClassId" AS "classId"
         FROM "User" u
         JOIN "StudentProfile" sp ON sp."userId" = u."id"
        WHERE sp."schoolId" = $1 AND u."role" = 'STUDENT'
        ORDER BY sp."grade" NULLS LAST, sp."section", u."name"`,
      [staff.schoolId]
    );
    return rows;
  }

  async listSubjects(classId?: string) {
    const { rows } = await this.db.query<{
      id: string;
      name: string;
      classId: string;
    }>(
      `SELECT "id", "name", "classId" FROM "Subject"
        WHERE ($1::text IS NULL OR "classId" = $1)
        ORDER BY "classId", "order", "name"`,
      [classId ?? null]
    );
    return rows;
  }

  async listForStaff(userId: string, query: StaffResultListQuery) {
    const staff = await this.staff(userId);
    const clauses = [`r."schoolId" = $1`];
    const params: unknown[] = [staff.schoolId];
    if (query.classId) {
      params.push(query.classId);
      clauses.push(`r."classId" = $${params.length}`);
    }
    if (query.examTitle) {
      params.push(query.examTitle);
      clauses.push(`r."examTitle" = $${params.length}`);
    }
    const { rows } = await this.db.query<ResultRow>(
      `SELECT ${RESULT_COLUMNS}
         FROM "ExamResult" r
         JOIN "User" su ON su."id" = r."studentId"
         LEFT JOIN "SchoolClass" sc ON sc."id" = r."classId"
         LEFT JOIN "Subject" sub ON sub."id" = r."subjectId"
        WHERE ${clauses.join(" AND ")}
        ORDER BY r."examDate" DESC, su."name" ASC, sub."name" ASC
        LIMIT 500`,
      params
    );
    return rows.map(toDto);
  }

  async create(userId: string, input: CreateExamResultInput) {
    const staff = await this.staff(userId);

    const student = await this.db.queryOne<StudentRow>(
      `SELECT u."id", u."name", u."email", sp."grade", sp."section",
              sp."activeClassId" AS "classId"
         FROM "User" u
         JOIN "StudentProfile" sp ON sp."userId" = u."id"
        WHERE u."id" = $1 AND sp."schoolId" = $2 AND u."role" = 'STUDENT'`,
      [input.studentId, staff.schoolId]
    );
    if (!student) {
      throw new BadRequestException({
        error: "The selected student is not part of your organisation.",
      });
    }

    let subjectId: string | null = null;
    let subjectName: string | null = null;
    if (input.subjectId) {
      const subject = await this.db.queryOne<{ id: string; name: string }>(
        `SELECT "id", "name" FROM "Subject" WHERE "id" = $1`,
        [input.subjectId]
      );
      if (!subject) throw new NotFoundException({ error: "Subject not found" });
      subjectId = subject.id;
      subjectName = subject.name;
    }

    let classId = input.classId || student.classId || null;
    let className: string | null = null;
    if (classId) {
      const cls = await this.db.queryOne<{ id: string; title: string }>(
        `SELECT "id", "title" FROM "SchoolClass" WHERE "id" = $1`,
        [classId]
      );
      if (!cls) throw new NotFoundException({ error: "Class not found" });
      className = cls.title;
    }

    const percentage = (input.marksObtained / input.maxMarks) * 100;
    const grade = gradeForPercentage(percentage);
    const id = newId();

    const result = await this.db.tx(async (client) => {
      const inserted = await client.query<ResultRow>(
        `INSERT INTO "ExamResult"
           ("id", "schoolId", "studentId", "classId", "subjectId", "examTitle",
            "examDate", "marksObtained", "maxMarks", "grade", "remarks",
            "published", "publishedAt", "createdByUserId", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7::date, $8, $9, $10, $11,
                 $12, CASE WHEN $12 THEN ${SQL_NOW_UTC} ELSE NULL END, $13, ${SQL_NOW_UTC})
         RETURNING "id", "studentId", "classId", "subjectId", "examTitle",
                   "examDate"::text AS "examDate", "marksObtained"::text AS "marksObtained",
                   "maxMarks"::text AS "maxMarks", "grade", "remarks", "published",
                   "publishedAt", "createdAt"`,
        [
          id,
          staff.schoolId,
          student.id,
          classId,
          subjectId,
          input.examTitle,
          input.examDate,
          input.marksObtained,
          input.maxMarks,
          grade,
          input.remarks,
          input.publish,
          userId,
        ]
      );
      const row = inserted.rows[0];

      if (input.publish) {
        await this.notify(student.id, {
          id: row.id,
          examTitle: input.examTitle,
          percentage: Math.round(percentage),
          grade,
        });
      }

      return {
        ...row,
        studentName: student.name,
        studentEmail: student.email,
        className,
        subjectName,
      } as ResultRow;
    });

    return { result: toDto(result) };
  }

  async publish(userId: string, input: PublishResultsInput) {
    const staff = await this.staff(userId);
    const classId = input.classId ? input.classId : null;
    const params: unknown[] = [staff.schoolId, input.examTitle];
    let classClause = "";
    if (classId) {
      params.push(classId);
      classClause = `AND "classId" = $3`;
    }

    const updated = await this.db.tx(async (client) => {
      const rows = await client.query<{
        id: string;
        studentId: string;
        examTitle: string;
        marksObtained: string;
        maxMarks: string;
        grade: string;
      }>(
        `UPDATE "ExamResult"
            SET "published" = TRUE,
                "publishedAt" = COALESCE("publishedAt", ${SQL_NOW_UTC}),
                "updatedAt" = ${SQL_NOW_UTC}
          WHERE "schoolId" = $1 AND "examTitle" = $2 ${classClause}
            AND "published" = FALSE
          RETURNING "id", "studentId", "examTitle",
                    "marksObtained"::text AS "marksObtained",
                    "maxMarks"::text AS "maxMarks", "grade"`,
        params
      );

      for (const row of rows.rows) {
        await this.notify(row.studentId, {
          id: row.id,
          examTitle: row.examTitle,
          percentage: Math.round(
            (Number(row.marksObtained) / Number(row.maxMarks)) * 100
          ),
          grade: row.grade,
        });
      }

      return rows.rowCount ?? 0;
    });

    return { success: true, publishedCount: updated };
  }

  async remove(userId: string, id: string) {
    const staff = await this.staff(userId);
    const { rowCount } = await this.db.query(
      `DELETE FROM "ExamResult" WHERE "id" = $1 AND "schoolId" = $2`,
      [id, staff.schoolId]
    );
    if (rowCount === 0) throw new NotFoundException({ error: "Result not found" });
    return { success: true };
  }

  private async notify(
    studentId: string,
    input: { id: string; examTitle: string; percentage: number; grade: string }
  ) {
    await this.db.query(
      `INSERT INTO "Notification"
         ("id", "userId", "title", "message", "detailedBody", "type", "icon",
          "actionRoute", "actionLabel", "readAt")
       VALUES ($1, $2, $3, $4, $5, 'grade'::"NotificationType", 'grading',
               'Results', 'View result', NULL)
       ON CONFLICT ("id") DO UPDATE SET
         "title" = EXCLUDED."title",
         "message" = EXCLUDED."message",
         "detailedBody" = EXCLUDED."detailedBody",
         "readAt" = NULL,
         "createdAt" = ${SQL_NOW_UTC}`,
      [
        `res-${input.id}`,
        studentId,
        `Result published: ${input.examTitle}`,
        `You scored ${input.percentage}% (${input.grade}).`,
        `Your result for ${input.examTitle} has been published. Open Results to see the subject-wise breakdown.`,
      ]
    );
  }

  async listForStudent(userId: string) {
    const { rows } = await this.db.query<ResultRow>(
      `SELECT ${RESULT_COLUMNS}
         FROM "ExamResult" r
         JOIN "User" su ON su."id" = r."studentId"
         LEFT JOIN "SchoolClass" sc ON sc."id" = r."classId"
         LEFT JOIN "Subject" sub ON sub."id" = r."subjectId"
        WHERE r."studentId" = $1 AND r."published" = TRUE
        ORDER BY r."examDate" DESC, sub."name" ASC`,
      [userId]
    );

    const exams = new Map<
      string,
      {
        examTitle: string;
        examDate: string;
        publishedAt: string | null;
        subjects: ReturnType<typeof toDto>[];
        obtained: number;
        max: number;
      }
    >();

    for (const row of rows) {
      const dto = toDto(row);
      const key = `${dto.examTitle}|${dto.examDate}`;
      const group = exams.get(key) ?? {
        examTitle: dto.examTitle,
        examDate: dto.examDate,
        publishedAt: dto.publishedAt,
        subjects: [],
        obtained: 0,
        max: 0,
      };
      group.subjects.push(dto);
      group.obtained += dto.marksObtained;
      group.max += dto.maxMarks;
      if (!group.publishedAt || (dto.publishedAt && dto.publishedAt > group.publishedAt)) {
        group.publishedAt = dto.publishedAt;
      }
      exams.set(key, group);
    }

    const examList = Array.from(exams.values()).map((exam) => {
      const percentage =
        exam.max > 0 ? Math.round((exam.obtained / exam.max) * 100) : 0;
      return {
        examTitle: exam.examTitle,
        examDate: exam.examDate,
        publishedAt: exam.publishedAt,
        marksObtained: exam.obtained,
        maxMarks: exam.max,
        percentage,
        grade: gradeForPercentage(percentage),
        subjects: exam.subjects,
      };
    });

    const totalObtained = examList.reduce((sum, exam) => sum + exam.marksObtained, 0);
    const totalMax = examList.reduce((sum, exam) => sum + exam.maxMarks, 0);
    const overallPercentage =
      totalMax > 0 ? Math.round((totalObtained / totalMax) * 100) : 0;

    return {
      summary: {
        examCount: examList.length,
        marksObtained: totalObtained,
        maxMarks: totalMax,
        percentage: overallPercentage,
        grade: gradeForPercentage(overallPercentage),
      },
      exams: examList,
    };
  }
}
