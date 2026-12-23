import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { ApiZodBody } from "../../common/zod-openapi";
import { ZodValidationPipe } from "../../common/zod-validation.pipe";
import { JwtAuthGuard, type AuthedRequest } from "../auth/jwt.guard";
import { StaffRoleGuard } from "./staff-role.guard";
import { AdminAuthService } from "./admin-auth.service";
import {
  adminLoginBodySchema,
  adminRefreshBodySchema,
  adminSignupBodySchema,
  type AdminLoginBody,
  type AdminRefreshBody,
  type AdminSignupBody,
  adminVerifyEmailBodySchema,
  type AdminVerifyEmailBody,
} from "./dto/admin-auth.schemas";

/**
 * Admin / Principal auth under `/api/v1/admin/auth`.
 *
 * Signup creates the organisation (school) and its first ADMIN account.
 * Faculty accounts will be provisioned by an authenticated admin later.
 */
@ApiTags("admin-auth")
@Controller("api/v1/admin/auth")
export class AdminAuthController {
  constructor(@Inject(AdminAuthService) private readonly auth: AdminAuthService) {}

  @Post("signup")
  @HttpCode(201)
  @ApiOperation({
    summary: "Create an organisation (school) + admin account",
    description:
      "Creates the school, the Admin/Principal user, and an AdminProfile in one step. " +
      "Returns `{ accessToken, refreshToken, user }` where `user.school` is the new organisation.",
  })
  @ApiZodBody(adminSignupBodySchema)
  signup(
    @Body(new ZodValidationPipe(adminSignupBodySchema)) body: AdminSignupBody
  ) {
    return this.auth.signup(body);
  }

  @Post("login")
  @HttpCode(200)
  @ApiOperation({
    summary: "Admin login (email/password)",
    description:
      "`ADMIN`, `SUPER_ADMIN` and `TEACHER` accounts may sign in. Returns `{ accessToken, refreshToken, user }`.",
  })
  @ApiZodBody(adminLoginBodySchema)
  login(
    @Body(new ZodValidationPipe(adminLoginBodySchema)) body: AdminLoginBody
  ) {
    return this.auth.login(body);
  }

  @Post("refresh")
  @HttpCode(200)
  @ApiOperation({
    summary: "Rotate an admin refresh token",
    description:
      "Exchanges a valid refresh token for a new `{ accessToken, refreshToken }`. " +
      "The presented refresh token is revoked.",
  })
  @ApiZodBody(adminRefreshBodySchema)
  refresh(
    @Body(new ZodValidationPipe(adminRefreshBodySchema)) body: AdminRefreshBody
  ) {
    return this.auth.refresh(body.refreshToken);
  }

  @Post("logout")
  @HttpCode(200)
  @ApiOperation({ summary: "Revoke an admin refresh token" })
  @ApiZodBody(adminRefreshBodySchema)
  logout(
    @Body(new ZodValidationPipe(adminRefreshBodySchema)) body: AdminRefreshBody
  ) {
    return this.auth.logout(body.refreshToken);
  }

  @Post("verify-email")
  @HttpCode(200)
  @ApiZodBody(adminVerifyEmailBodySchema)
  verifyEmail(@Body(new ZodValidationPipe(adminVerifyEmailBodySchema)) body: AdminVerifyEmailBody) {
    return this.auth.verifyEmail(body);
  }

  @Get("me")
  @UseGuards(JwtAuthGuard, StaffRoleGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: "Current authenticated admin",
    description: "Returns `{ user }` including the linked school/organisation.",
  })
  me(@Req() req: AuthedRequest) {
    return this.auth.me(req.user!.sub);
  }
}
