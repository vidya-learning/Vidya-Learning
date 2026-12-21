import { Module } from "@nestjs/common";
import { AdminContentClientModule } from "../../grpc/admin-content-client.module";
import { AnnouncementsCoreModule } from "./announcements-core.module";
import { StudentAnnouncementsController } from "./student-announcements.controller";
import { StudentAnnouncementsService } from "./student-announcements.service";

@Module({
  imports: [AnnouncementsCoreModule, AdminContentClientModule],
  controllers: [StudentAnnouncementsController],
  providers: [StudentAnnouncementsService],
})
export class StudentAnnouncementsModule {}
