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
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { ApiPathParam, ApiZodBody, ApiZodQueries } from "../../common/zod-openapi";
import { ZodValidationPipe } from "../../common/zod-validation.pipe";
import { JwtAuthGuard, type AuthedRequest } from "../auth/jwt.guard";
import { StaffRoleGuard } from "../admin/staff-role.guard";
import { AnnouncementsService } from "./announcements.service";
import {
  announcementListQuerySchema,
  createAnnouncementSchema,
  type AnnouncementListQuery,
  type CreateAnnouncementInput,
} from "./dto/announcements.schemas";

@ApiTags("announcements · staff")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, StaffRoleGuard)
@Controller("api/v1/admin/announcements")
export class StaffAnnouncementsController {
  constructor(
    @Inject(AnnouncementsService)
    private readonly announcements: AnnouncementsService
  ) {}

  @Post()
  @ApiOperation({ summary: "Publish a school/class announcement and notify recipients" })
  @ApiZodBody(createAnnouncementSchema)
  create(
    @Req() req: AuthedRequest,
    @Body(new ZodValidationPipe(createAnnouncementSchema)) body: CreateAnnouncementInput
  ) {
    return this.announcements.create(req.user!.sub, body);
  }

  @Get()
  @ApiOperation({ summary: "List announcements for the signed-in staff member's school" })
  @ApiZodQueries(announcementListQuerySchema)
  list(
    @Req() req: AuthedRequest,
    @Query(new ZodValidationPipe(announcementListQuerySchema))
    query: AnnouncementListQuery
  ) {
    return this.announcements.listForStaff(req.user!.sub, query);
  }

  @Delete(":id")
  @ApiOperation({ summary: "Delete an announcement and its notification copies" })
  @ApiPathParam("id", { description: "Announcement id" })
  remove(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.announcements.deleteForStaff(req.user!.sub, id);
  }
}
