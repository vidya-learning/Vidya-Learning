import { Module } from "@nestjs/common";
import { AdminContentClientModule } from "../../grpc/admin-content-client.module";
import { AnnouncementsCoreModule } from "./announcements-core.module";
import { StaffAnnouncementsController } from "./staff-announcements.controller";
import { StudentAnnouncementsController } from "./student-announcements.controller";
import { StudentAnnouncementsService } from "./student-announcements.service";

/** Legacy combined module used by the single-process `main.ts` entry point. */
@Module({
  imports: [AnnouncementsCoreModule, AdminContentClientModule],
  controllers: [StaffAnnouncementsController, StudentAnnouncementsController],
  providers: [StudentAnnouncementsService],
})
export class AnnouncementsModule {}
