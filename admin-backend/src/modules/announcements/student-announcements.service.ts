import {
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from "@nestjs/common";
import {
  AdminContentClient,
  type AnnouncementGrpc,
} from "../../grpc/admin-content.client";
import { contentGrpcMode, grpcDeadlineMs } from "../../grpc/grpc.config";
import { AnnouncementsService } from "./announcements.service";

const fromGrpc = (row: AnnouncementGrpc) => ({
  id: row.id,
  title: row.title,
  body: row.body,
  audience: row.audience,
  category: row.category,
  classId: row.classId || null,
  className: row.className || null,
  pinned: row.pinned,
  createdAt: row.createdAt,
  authorName: row.authorName || null,
  recipientCount: undefined,
});

/**
 * Student-facing announcements. Prefers the admin service over gRPC; in
 * `auto` mode it falls back to the shared database when admin is unreachable.
 */
@Injectable()
export class StudentAnnouncementsService {
  private readonly logger = new Logger(StudentAnnouncementsService.name);

  constructor(
    @Inject(AnnouncementsService)
    private readonly announcements: AnnouncementsService,
    @Inject(AdminContentClient)
    private readonly adminContent: AdminContentClient,
  ) {}

  async list(userId: string) {
    const mode = contentGrpcMode();
    if (mode !== "db") {
      try {
        const rows = await this.adminContent.listAnnouncements(
          userId,
          grpcDeadlineMs(mode),
        );
        return rows.map(fromGrpc);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (mode === "grpc") {
          this.logger.error(`Admin content gRPC failed: ${message}`);
          throw new ServiceUnavailableException({
            error: "Announcements service unavailable",
          });
        }
        this.logger.warn(
          `Admin content gRPC unavailable, using shared database: ${message}`,
        );
      }
    }
    return this.announcements.listForStudent(userId);
  }
}
