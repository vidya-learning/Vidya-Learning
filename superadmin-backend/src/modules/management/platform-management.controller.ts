import { Body, Controller, Get, Inject, Patch, Post, Query, Param, Req, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { ZodValidationPipe } from "../../common/zod-validation.pipe";
import { JwtAuthGuard, type AuthedRequest } from "../auth/jwt.guard";
import { SuperAdminRoleGuard } from "../super-admin/super-admin-role.guard";
import {
  accountQuerySchema,
  eventQuerySchema,
  notificationQuerySchema,
  optionsQuerySchema,
  publishNotificationSchema,
  resetPasswordSchema,
  settingsSchema,
  updateAccountSchema,
  type AccountQuery,
  type AccountUpdate,
  type NotificationQuery,
  type OptionsQuery,
  type PublishNotificationInput,
} from "./dto/management.schemas";
import { ManagementService } from "./management.service";

@ApiTags("platform-management")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, SuperAdminRoleGuard)
@Controller("api/v1/management")
export class PlatformManagementController {
  constructor(@Inject(ManagementService) private readonly service: ManagementService) {}

  @Get("options")
  options(@Req() req: AuthedRequest, @Query(new ZodValidationPipe(optionsQuerySchema)) query: OptionsQuery) {
    return this.service.options(req.user!, query.schoolId);
  }

  @Get("accounts")
  accounts(@Req() req: AuthedRequest, @Query(new ZodValidationPipe(accountQuerySchema)) query: AccountQuery) {
    return this.service.accounts(req.user!, query);
  }

  @Patch("accounts/:id")
  update(@Req() req: AuthedRequest, @Param("id") id: string, @Body(new ZodValidationPipe(updateAccountSchema)) input: AccountUpdate) {
    return this.service.updateAccount(req.user!, id, input);
  }

  @Post("accounts/:id/reset-password")
  reset(@Req() req: AuthedRequest, @Param("id") id: string, @Body(new ZodValidationPipe(resetPasswordSchema)) input: { password: string }) {
    return this.service.resetPassword(req.user!, id, input.password);
  }

  @Get("settings")
  settings() { return this.service.settings(); }

  @Patch("settings")
  updateSettings(@Req() req: AuthedRequest, @Body(new ZodValidationPipe(settingsSchema)) input: { organisationSignupEnabled: boolean }) {
    return this.service.updateSettings(req.user!, input.organisationSignupEnabled);
  }

  @Get("events")
  events(@Req() req: AuthedRequest, @Query(new ZodValidationPipe(eventQuerySchema)) query: { page: number; outcome?: string }) {
    return this.service.events(req.user!, query.page, query.outcome);
  }

  @Get("overview")
  overview(@Req() req: AuthedRequest) {
    return this.service.overview(req.user!);
  }

  @Get("notifications")
  notifications(@Req() req: AuthedRequest, @Query(new ZodValidationPipe(notificationQuerySchema)) query: NotificationQuery) {
    return this.service.notifications(req.user!, query.page);
  }

  @Post("notifications")
  publishNotification(
    @Req() req: AuthedRequest,
    @Body(new ZodValidationPipe(publishNotificationSchema)) input: PublishNotificationInput
  ) {
    return this.service.publishNotification(req.user!, input);
  }
}
