import { Inject, Injectable } from "@nestjs/common";
import { DbService } from "../../db/db.service";

export type StudentProgressRow = {
  studentId: string;
  name: string;
  chaptersCompleted: number;
  minutesLearned: number;
};

/**
 * Class learning progress owned by the student domain. Exposed to the admin
 * service through the gRPC ProgressService; also used as the local fallback
 * when the two APIs share a schema.
 */
@Injectable()
export class ProgressService {
  constructor(@Inject(DbService) private readonly db: DbService) {}

  async getClassProgress(
    schoolId: string,
    classId: string,
  ): Promise<StudentProgressRow[]> {
    const { rows } = await this.db.query<StudentProgressRow>(
      `SELECT u."id" AS "studentId",
              u."name" AS "name",
              COALESCE(cp."chaptersCompleted", 0)::int AS "chaptersCompleted",
              COALESCE(ss."minutesLearned", 0)::int AS "minutesLearned"
         FROM "User" u
         JOIN "StudentProfile" sp ON sp."userId" = u."id"
         LEFT JOIN (
           SELECT "userId",
                  COUNT(*) FILTER (WHERE "completed")::int AS "chaptersCompleted"
             FROM "ChapterProgress"
            WHERE "classId" = $2
            GROUP BY "userId"
         ) cp ON cp."userId" = u."id"
         LEFT JOIN (
           SELECT "user_id", SUM("minutes")::int AS "minutesLearned"
             FROM learning_study_sessions
            GROUP BY "user_id"
         ) ss ON ss."user_id" = u."id"
        WHERE sp."schoolId" = $1
          AND sp."activeClassId" = $2
          AND u."role" = 'STUDENT'
          AND u."isActive" = true
        ORDER BY u."name", u."id"
        LIMIT 500`,
      [schoolId, classId],
    );
    return rows.map((row) => ({
      studentId: row.studentId,
      name: row.name,
      chaptersCompleted: Number(row.chaptersCompleted),
      minutesLearned: Number(row.minutesLearned),
    }));
  }
}
