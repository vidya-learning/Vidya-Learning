import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { ApiPathParam, ApiZodBody, ApiZodQueries } from "../../common/zod-openapi";
import { ZodValidationPipe } from "../../common/zod-validation.pipe";
import { JwtAuthGuard, type AuthedRequest } from "../auth/jwt.guard";
import { StaffRoleGuard } from "../admin/staff-role.guard";
import { LearningService } from "./learning.service";
import {
  answerDoubtSchema,
  facultyDoubtListQuerySchema,
  type AnswerDoubtInput,
  type FacultyDoubtListQuery,
} from "./dto/learning.schemas";

@ApiTags("learning · faculty")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, StaffRoleGuard)
@Controller("api/v1/faculty/doubts")
export class FacultyLearningController {
  constructor(@Inject(LearningService) private readonly learning: LearningService) {}

  @Get()
  @ApiOperation({ summary: "Doubt queue for students in the same organisation" })
  @ApiZodQueries(facultyDoubtListQuerySchema)
  list(
    @Req() req: AuthedRequest,
    @Query(new ZodValidationPipe(facultyDoubtListQuerySchema))
    query: FacultyDoubtListQuery
  ) {
    return this.learning.listSchoolDoubts(req.user!.sub, query);
  }

  @Post(":id/answer")
  @ApiOperation({ summary: "Answer a student doubt and notify the student" })
  @ApiPathParam("id", { description: "Doubt id" })
  @ApiZodBody(answerDoubtSchema)
  answer(
    @Req() req: AuthedRequest,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(answerDoubtSchema)) body: AnswerDoubtInput
  ) {
    return this.learning.answerDoubt(req.user!.sub, id, body);
  }
}
