import { Module } from "@nestjs/common";
import { AnnouncementsCoreModule } from "./announcements-core.module";
import { StaffAnnouncementsController } from "./staff-announcements.controller";

@Module({
  imports: [AnnouncementsCoreModule],
  controllers: [StaffAnnouncementsController],
})
export class StaffAnnouncementsModule {}
