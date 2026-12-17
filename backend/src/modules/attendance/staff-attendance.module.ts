import { Module } from "@nestjs/common";
import { AttendanceCoreModule } from "./attendance-core.module";
import { StaffAttendanceController } from "./staff-attendance.controller";

@Module({
  imports: [AttendanceCoreModule],
  controllers: [StaffAttendanceController],
})
export class StaffAttendanceModule {}
