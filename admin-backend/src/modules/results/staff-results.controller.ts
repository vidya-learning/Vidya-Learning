import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from "@nestjs/swagger";
import { ApiPathParam, ApiZodBody, ApiZodQueries } from "../../common/zod-openapi";
import { ZodValidationPipe } from "../../common/zod-validation.pipe";
import { JwtAuthGuard, type AuthedRequest } from "../auth/jwt.guard";
import { AdminRoleGuard } from "../admin/admin-role.guard";
import { ResultsService } from "./results.service";
import {
  createExamResultSchema,
  publishResultsSchema,
  staffResultListQuerySchema,
  type CreateExamResultInput,
  type PublishResultsInput,
  type StaffResultListQuery,
} from "./dto/results.schemas";

@ApiTags("results · staff")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, AdminRoleGuard)
@Controller("api/v1/admin/results")
export class StaffResultsController {
  constructor(@Inject(ResultsService) private readonly results: ResultsService) {}

  @Get("students")
  @ApiOperation({ summary: "Students in the signed-in principal's organisation" })
  students(@Req() req: AuthedRequest) {
    return this.results.listStudents(req.user!.sub);
  }

  @Get("subjects")
  @ApiOperation({ summary: "Subjects available for result entry" })
  @ApiQuery({ name: "classId", required: false })
  subjects(@Query("classId") classId?: string) {
    return this.results.listSubjects(classId);
  }

  @Get()
  @ApiOperation({ summary: "List uploaded results for the organisation" })
  @ApiZodQueries(staffResultListQuerySchema)
  list(
    @Req() req: AuthedRequest,
    @Query(new ZodValidationPipe(staffResultListQuerySchema))
    query: StaffResultListQuery
  ) {
    return this.results.listForStaff(req.user!.sub, query);
  }

  @Post()
  @ApiOperation({ summary: "Upload a subject result (optionally publish immediately)" })
  @ApiZodBody(createExamResultSchema)
  create(
    @Req() req: AuthedRequest,
    @Body(new ZodValidationPipe(createExamResultSchema)) body: CreateExamResultInput
  ) {
    return this.results.create(req.user!.sub, body);
  }

  @Post("publish")
  @ApiOperation({ summary: "Publish all unpublished results for an exam" })
  @ApiZodBody(publishResultsSchema)
  publish(
    @Req() req: AuthedRequest,
    @Body(new ZodValidationPipe(publishResultsSchema)) body: PublishResultsInput
  ) {
    return this.results.publish(req.user!.sub, body);
  }

  @Delete(":id")
  @ApiOperation({ summary: "Delete an uploaded result" })
  @ApiPathParam("id", { description: "Result id" })
  remove(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.results.remove(req.user!.sub, id);
  }
}
