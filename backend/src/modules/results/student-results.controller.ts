import { Controller, Get, Inject, Req, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { JwtAuthGuard, type AuthedRequest } from "../auth/jwt.guard";
import { StudentRoleGuard } from "../auth/student-role.guard";
import { ResultsService } from "./results.service";

@ApiTags("results · student")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, StudentRoleGuard)
@Controller("api/v1/results")
export class StudentResultsController {
  constructor(@Inject(ResultsService) private readonly results: ResultsService) {}

  @Get()
  @ApiOperation({ summary: "Published exam results grouped by exam" })
  list(@Req() req: AuthedRequest) {
    return this.results.listForStudent(req.user!.sub);
  }
}
