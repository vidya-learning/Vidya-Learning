import { Body, Controller, Delete, Get, Inject, Param, Patch, Post, Query, Req, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { JwtAuthGuard, type AuthedRequest } from "../auth/jwt.guard";
import { ZodValidationPipe } from "../../common/zod-validation.pipe";
import { ManagementService } from "./management.service";
import { accountQuerySchema, assignmentSchema, eventQuerySchema, resetPasswordSchema, settingsSchema, updateAccountSchema,
  type AccountQuery, type AccountUpdate, type AssignmentInput } from "./dto/management.schemas";

@ApiTags("management")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller("api/v1/management")
export class ManagementController {
  constructor(@Inject(ManagementService) private readonly service: ManagementService) {}
  @Get("options")
  options(@Req() req: AuthedRequest, @Query("schoolId") schoolId?: string) {
    return this.service.options(req.user!, schoolId);
  }
  @Get("accounts")
  accounts(@Req() req: AuthedRequest, @Query(new ZodValidationPipe(accountQuerySchema)) q: AccountQuery) {
    return this.service.accounts(req.user!, q);
  }
  @Patch("accounts/:id")
  update(@Req() req: AuthedRequest, @Param("id") id: string, @Body(new ZodValidationPipe(updateAccountSchema)) input: AccountUpdate) {
    return this.service.updateAccount(req.user!, id, input);
  }
  @Post("accounts/:id/reset-password")
  reset(@Req() req: AuthedRequest, @Param("id") id: string, @Body(new ZodValidationPipe(resetPasswordSchema)) input: { password: string }) {
    return this.service.resetPassword(req.user!, id, input.password);
  }
  @Get("assignments")
  assignments(@Req() req: AuthedRequest, @Query("schoolId") schoolId?: string) {
    return this.service.assignments(req.user!, schoolId);
  }
  @Post("assignments")
  assign(@Req() req: AuthedRequest, @Body(new ZodValidationPipe(assignmentSchema)) input: AssignmentInput) {
    return this.service.assign(req.user!, input);
  }
  @Delete("assignments/:id")
  unassign(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.service.unassign(req.user!, id);
  }
  @Get("settings")
  settings(@Req() req: AuthedRequest) {
    this.service.superAdmin(req.user!);
    return this.service.settings();
  }
  @Patch("settings")
  updateSettings(@Req() req: AuthedRequest, @Body(new ZodValidationPipe(settingsSchema)) input: { organisationSignupEnabled: boolean }) {
    return this.service.updateSettings(req.user!, input.organisationSignupEnabled);
  }
  @Get("events")
  events(@Req() req: AuthedRequest, @Query(new ZodValidationPipe(eventQuerySchema)) q: { page: number; outcome?: string }) {
    return this.service.events(req.user!, q.page, q.outcome);
  }
}
