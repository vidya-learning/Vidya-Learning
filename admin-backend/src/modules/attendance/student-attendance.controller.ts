import {
  Controller,
  Get,
  Inject,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { ApiZodQueries } from "../../common/zod-openapi";
import { ZodValidationPipe } from "../../common/zod-validation.pipe";
import { JwtAuthGuard, type AuthedRequest } from "../auth/jwt.guard";
import { StudentRoleGuard } from "../auth/student-role.guard";
import {
  myAttendanceQuerySchema,
  type MyAttendanceQuery,
} from "./dto/attendance.schemas";
import { AttendanceService } from "./attendance.service";

@ApiTags("attendance – student")
@ApiBearerAuth()
@Controller("api/v1/attendance")
export class StudentAttendanceController {
  constructor(
    @Inject(AttendanceService) private readonly attendance: AttendanceService
  ) {}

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
