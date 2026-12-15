import {
  Body,
  Controller,
  Get,
  Inject,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { ApiZodBody, ApiZodQueries } from "../../common/zod-openapi";
import { ZodValidationPipe } from "../../common/zod-validation.pipe";
import { JwtAuthGuard, type AuthedRequest } from "../auth/jwt.guard";
import { StaffRoleGuard } from "../admin/staff-role.guard";
import { StudentRoleGuard } from "../auth/student-role.guard";
import {
  markAttendanceSchema,
  myAttendanceQuerySchema,
  rosterQuerySchema,
  type MarkAttendanceInput,
  type MyAttendanceQuery,
  type RosterQuery,
} from "./dto/attendance.schemas";
import { AttendanceService } from "./attendance.service";

@ApiTags("attendance")
@ApiBearerAuth()
@Controller("api/v1/attendance")
export class AttendanceController {
  constructor(
    @Inject(AttendanceService) private readonly attendance: AttendanceService
  ) {}

  @Get("classes")
  @UseGuards(JwtAuthGuard, StaffRoleGuard)
  @ApiOperation({ summary: "List classes with student counts for attendance" })
  classes(@Req() req: AuthedRequest) {
    return this.attendance.listClasses(req.user!.sub);
  }

  @Get("roster")
  @UseGuards(JwtAuthGuard, StaffRoleGuard)
  @ApiOperation({ summary: "Get class roster and attendance status for a date" })
  @ApiZodQueries(rosterQuerySchema)
  roster(
    @Req() req: AuthedRequest,
    @Query(new ZodValidationPipe(rosterQuerySchema)) query: RosterQuery
  ) {
    return this.attendance.getClassRoster(req.user!.sub, query.classId, query.date, query.section);
  }

  @Post("mark")
  @UseGuards(JwtAuthGuard, StaffRoleGuard)
  @ApiOperation({ summary: "Upload morning or afternoon attendance for a class" })
  @ApiZodBody(markAttendanceSchema)
  mark(
    @Req() req: AuthedRequest,
    @Body(new ZodValidationPipe(markAttendanceSchema)) body: MarkAttendanceInput
  ) {
    return this.attendance.markSessionAttendance(req.user!.sub, body);
  }

  @Get("me")
  @UseGuards(JwtAuthGuard, StudentRoleGuard)
  @ApiOperation({ summary: "Get signed-in student attendance summary and daily records" })
  @ApiZodQueries(myAttendanceQuerySchema)
  me(
    @Req() req: AuthedRequest,
    @Query(new ZodValidationPipe(myAttendanceQuerySchema)) query: MyAttendanceQuery
  ) {
    return this.attendance.getMyAttendance(req.user!.sub, query.days, query.month);
  }
}
