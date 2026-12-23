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
import { AuthService } from "./auth.service";
import { JwtAuthGuard, type AuthedRequest } from "./jwt.guard";
import {
  loginBodySchema,
  forgotPasswordBodySchema,
  refreshBodySchema,
  resetPasswordBodySchema,
  type ForgotPasswordBody,
  type LoginBody,
  type RefreshBody,
  type ResetPasswordBody,
  privacyConsentBodySchema,
  type PrivacyConsentBody,
  verifyEmailBodySchema,
  type VerifyEmailBody,
} from "./dto/auth.schemas";

/**
 * Student-facing auth under `/api/v1/auth`.
 *
 * Students do NOT self-register. Accounts are provisioned by the school.
 * Access tokens are short-lived (15m); refresh tokens (30d) rotate on use.
 */
@ApiTags("auth")
@Controller("api/v1/auth")
export class AuthController {
  constructor(@Inject(AuthService) private readonly auth: AuthService) {}

  @Post("login")
  @HttpCode(200)
  @ApiOperation({
    summary: "Student login (email/password)",
    description:
      "Returns `{ accessToken, refreshToken, user: { id, email } }`. " +
      "No public registration; credentials are issued by the school.",
  })
  @ApiZodBody(loginBodySchema)
  login(
    @Body(new ZodValidationPipe(loginBodySchema)) body: LoginBody
  ) {
    return this.auth.login(body);
  }

  @Post("forgot-password")
  @HttpCode(200)
  @ApiOperation({
    summary: "Send a student password reset code",
    description:
      "Sends a one-time code to the student email. The same response is returned " +
      "whether or not the account exists.",
  })
  @ApiZodBody(forgotPasswordBodySchema)
  forgotPassword(
    @Body(new ZodValidationPipe(forgotPasswordBodySchema))
    body: ForgotPasswordBody
  ) {
    return this.auth.requestPasswordReset(body);
  }

  @Post("reset-password")
  @HttpCode(200)
  @ApiOperation({
    summary: "Reset a student password with an email code",
    description: "Consumes a single-use code and revokes all existing sessions.",
  })
  @ApiZodBody(resetPasswordBodySchema)
  resetPassword(
    @Body(new ZodValidationPipe(resetPasswordBodySchema))
    body: ResetPasswordBody
  ) {
    return this.auth.resetPassword(body);
  }

  @Post("refresh")
  @HttpCode(200)
  @ApiOperation({
    summary: "Rotate refresh token",
    description:
      "Exchanges a valid refresh token for a new `{ accessToken, refreshToken }`. " +
      "The presented refresh token is revoked.",
  })
  @ApiZodBody(refreshBodySchema)
  refresh(
    @Body(new ZodValidationPipe(refreshBodySchema)) body: RefreshBody
  ) {
    return this.auth.refresh(body.refreshToken);
  }

  @Post("logout")
  @HttpCode(200)
  @ApiOperation({ summary: "Revoke a refresh token" })
  @ApiZodBody(refreshBodySchema)
  logout(
    @Body(new ZodValidationPipe(refreshBodySchema)) body: RefreshBody
  ) {
    return this.auth.logout(body.refreshToken);
  }

  @Get("me")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: "Current authenticated student",
    description: "Returns `{ user: { id, email }, isOnboarded }`.",
  })
  me(@Req() req: AuthedRequest) {
    return this.auth.me(req.user!.sub);
  }

  @Post("verify-email")
  @HttpCode(200)
  @ApiZodBody(verifyEmailBodySchema)
  verifyEmail(@Body(new ZodValidationPipe(verifyEmailBodySchema)) body: VerifyEmailBody) {
    return this.auth.verifyEmail(body);
  }

  @Post("privacy-consent")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiZodBody(privacyConsentBodySchema)
  recordPrivacyConsent(
    @Req() req: AuthedRequest,
    @Body(new ZodValidationPipe(privacyConsentBodySchema)) body: PrivacyConsentBody
  ) {
    return this.auth.recordPrivacyConsent(req.user!.sub, body.version);
  }
}
