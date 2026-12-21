import { Controller, Get, Inject, Req, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { JwtAuthGuard, type AuthedRequest } from "../auth/jwt.guard";
import { StudentRoleGuard } from "../auth/student-role.guard";
import { StudentAnnouncementsService } from "./student-announcements.service";

@ApiTags("announcements – student")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, StudentRoleGuard)
@Controller("api/v1/announcements")
export class StudentAnnouncementsController {
  constructor(
    @Inject(StudentAnnouncementsService)
    private readonly announcements: StudentAnnouncementsService
  ) {}

  @Get()
  @ApiOperation({ summary: "School and class announcements for the signed-in student" })
  list(@Req() req: AuthedRequest) {
    return this.announcements.list(req.user!.sub);
  }
}
