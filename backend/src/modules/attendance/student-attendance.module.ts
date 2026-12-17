import { Module } from "@nestjs/common";
import { AttendanceCoreModule } from "./attendance-core.module";
import { StudentAttendanceController } from "./student-attendance.controller";

@Module({
  imports: [AttendanceCoreModule],
  controllers: [StudentAttendanceController],
})
export class StudentAttendanceModule {}
