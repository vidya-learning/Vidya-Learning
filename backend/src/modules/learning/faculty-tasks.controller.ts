import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Patch,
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
  createTaskSchema,
  facultyTaskListQuerySchema,
  gradeSubmissionSchema,
  updateTaskSchema,
  type CreateTaskInput,
  type FacultyTaskListQuery,
  type GradeSubmissionInput,
  type UpdateTaskInput,
} from "./dto/learning.schemas";

@ApiTags("learning - faculty activities")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, StaffRoleGuard)
@Controller("api/v1/faculty/tasks")
export class FacultyTasksController {
  constructor(@Inject(LearningService) private readonly learning: LearningService) {}

  @Get("summary")
  summary(@Req() req: AuthedRequest) {
    return this.learning.facultySummary(req.user!.sub);
  }

  @Get("classes")
  classes(@Req() req: AuthedRequest) {
    return this.learning.facultyClasses(req.user!.sub);
  }

  @Get("progress")
  progress(@Req() req: AuthedRequest) {
    return this.learning.facultyProgress(req.user!.sub);
  }

  @Get()
  @ApiOperation({
    summary: "Class activities, quizzes and weekend tests created for your school",
  })
  @ApiZodQueries(facultyTaskListQuerySchema)
  list(
    @Req() req: AuthedRequest,
    @Query(new ZodValidationPipe(facultyTaskListQuerySchema))
    query: FacultyTaskListQuery
  ) {
    return this.learning.listFacultyTasks(req.user!.sub, query);
  }

  @Post()
  @ApiOperation({ summary: "Create a class activity, quiz or test and notify the class" })
  @ApiZodBody(createTaskSchema)
  create(
    @Req() req: AuthedRequest,
    @Body(new ZodValidationPipe(createTaskSchema)) body: CreateTaskInput
  ) {
    return this.learning.createFacultyTask(req.user!.sub, body);
  }

  @Patch(":id")
  @ApiOperation({ summary: "Update details, reschedule, publish or archive an activity" })
  @ApiPathParam("id", { description: "Activity id" })
  @ApiZodBody(updateTaskSchema)
  update(
    @Req() req: AuthedRequest,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(updateTaskSchema)) body: UpdateTaskInput
  ) {
    return this.learning.updateFacultyTask(req.user!.sub, id, body);
  }

  @Delete(":id")
  @ApiOperation({ summary: "Delete an activity and its submissions" })
  @ApiPathParam("id", { description: "Activity id" })
  remove(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.learning.deleteFacultyTask(req.user!.sub, id);
  }

  @Get(":id/submissions")
  @ApiOperation({
    summary: "Submission roster for an activity, including students yet to submit",
  })
  @ApiPathParam("id", { description: "Activity id" })
  submissions(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.learning.listTaskSubmissions(req.user!.sub, id);
  }

  @Patch(":id/submissions/:submissionId")
  @ApiOperation({ summary: "Grade a student submission and notify the student" })
  @ApiPathParam("id", { description: "Activity id" })
  @ApiPathParam("submissionId", { description: "Submission id" })
  @ApiZodBody(gradeSubmissionSchema)
  grade(
    @Req() req: AuthedRequest,
    @Param("id") id: string,
    @Param("submissionId") submissionId: string,
    @Body(new ZodValidationPipe(gradeSubmissionSchema)) body: GradeSubmissionInput
  ) {
    return this.learning.gradeSubmission(req.user!.sub, id, submissionId, body);
  }
}
