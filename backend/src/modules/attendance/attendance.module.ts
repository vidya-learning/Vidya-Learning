import { Module } from "@nestjs/common";
import { AttendanceCoreModule } from "./attendance-core.module";
import { StaffAttendanceController } from "./staff-attendance.controller";
import { StudentAttendanceController } from "./student-attendance.controller";

/** Legacy combined module used by the single-process `main.ts` entry point. */
@Module({
  imports: [AttendanceCoreModule],
  controllers: [StaffAttendanceController, StudentAttendanceController],
})
export class AttendanceModule {}
