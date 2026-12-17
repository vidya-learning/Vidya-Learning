import { Controller, Inject, UseInterceptors } from "@nestjs/common";
import { GrpcMethod } from "@nestjs/microservices";
import { AnnouncementsService } from "../modules/announcements/announcements.service";
import { ADMIN_CONTENT_SERVICE } from "./grpc.config";
import { GrpcServiceAuthInterceptor } from "./grpc-auth.interceptor";

type ListAnnouncementsRequest = { studentId?: string };

/**
 * Internal gRPC surface exposed by the admin API. Published content is owned by
 * the admin domain, so the student API reads announcements through this call.
 */
@Controller()
@UseInterceptors(GrpcServiceAuthInterceptor)
export class AdminContentGrpcController {
  constructor(
    @Inject(AnnouncementsService)
    private readonly announcements: AnnouncementsService,
  ) {}

  @GrpcMethod(ADMIN_CONTENT_SERVICE, "ListAnnouncements")
  async listAnnouncements(request: ListAnnouncementsRequest) {
    if (!request.studentId) return { announcements: [] };
    const announcements = await this.announcements.listForStudent(
      request.studentId,
    );
    return {
      announcements: announcements.map((row) => ({
        id: row.id,
        title: row.title,
        body: row.body,
        category: row.category,
        audience: row.audience,
        classId: row.classId ?? "",
        className: row.className ?? "",
        pinned: row.pinned,
        createdAt: row.createdAt,
        authorName: row.authorName ?? "",
      })),
    };
  }
}
