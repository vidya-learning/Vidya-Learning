import { Module } from "@nestjs/common";
import { AnnouncementsService } from "./announcements.service";
import { StaffAnnouncementsController } from "./staff-announcements.controller";
import { StudentAnnouncementsController } from "./student-announcements.controller";

@Module({
  controllers: [StaffAnnouncementsController, StudentAnnouncementsController],
  providers: [AnnouncementsService],
  exports: [AnnouncementsService],
})
export class AnnouncementsModule {}
