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
import { SuperAdminAuthService } from "./super-admin-auth.service";
import { SuperAdminRoleGuard } from "./super-admin-role.guard";
import {
  superAdminLoginBodySchema,
  type SuperAdminLoginBody,
} from "./dto/super-admin-auth.schemas";

/**
 * Platform super-admin auth under `/api/v1/super-admin/auth`.
 *
 * This is a single-operator, hard-coded account (env-overridable) that sits
 * above organisations. It never participates in school activity; it only
 * manages organisations, app settings and security/audit events.
 */
@ApiTags("super-admin-auth")
@Controller("api/v1/super-admin/auth")
export class SuperAdminAuthController {
  constructor(
    @Inject(SuperAdminAuthService) private readonly auth: SuperAdminAuthService
  ) {}

  @Post("login")
  @HttpCode(200)
  @ApiOperation({
    summary: "Super admin login (hard-coded platform account)",
    description:
      "Validates the single platform super-admin identity and returns a long-lived " +
      "`{ accessToken, tokenType, expiresIn, user }`. No refresh token is issued; " +
      "the console signs in again when the token expires.",
  })
  @ApiZodBody(superAdminLoginBodySchema)
  login(
    @Body(new ZodValidationPipe(superAdminLoginBodySchema))
    body: SuperAdminLoginBody
  ) {
    return this.auth.login(body);
  }

  @Get("me")
  @UseGuards(JwtAuthGuard, SuperAdminRoleGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: "Current super admin",
    description:
      "Returns the platform operator identity and capabilities. School admin, " +
      "teacher and student tokens receive `403`.",
  })
  me(@Req() req: AuthedRequest) {
    return this.auth.me(req.user!);
  }
}
