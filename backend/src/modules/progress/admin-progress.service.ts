import {
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from "@nestjs/common";
import { progressGrpcMode, grpcDeadlineMs } from "../../grpc/grpc.config";
import { StudentProgressClient } from "../../grpc/student-progress.client";
import {
  ProgressService,
  type StudentProgressRow,
} from "./progress.service";

/**
 * Admin-side class progress reader. Prefers the student API over gRPC; in
 * `auto` mode it falls back to the shared database when student is unreachable.
 */
@Injectable()
export class AdminProgressService {
  private readonly logger = new Logger(AdminProgressService.name);

  constructor(
    @Inject(ProgressService)
    private readonly progress: ProgressService,
    @Inject(StudentProgressClient)
    private readonly studentProgress: StudentProgressClient,
  ) {}

  async classProgress(
    schoolId: string,
    classId: string,
  ): Promise<StudentProgressRow[]> {
    const mode = progressGrpcMode();
    if (mode !== "db") {
      try {
        const rows = await this.studentProgress.getClassProgress(
          schoolId,
          classId,
          grpcDeadlineMs(mode),
        );
        return rows.map((row) => ({
          studentId: row.studentId,
          name: row.name,
          chaptersCompleted: Number(row.chaptersCompleted),
          minutesLearned: Number(row.minutesLearned),
        }));
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (mode === "grpc") {
          this.logger.error(`Student progress gRPC failed: ${message}`);
          throw new ServiceUnavailableException({
            error: "Progress service unavailable",
          });
        }
        this.logger.warn(
          `Student progress gRPC unavailable, using shared database: ${message}`,
        );
      }
    }
    return this.progress.getClassProgress(schoolId, classId);
  }
}
