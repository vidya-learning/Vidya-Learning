import { HttpException, Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createHash, timingSafeEqual } from "node:crypto";
import { signAccessTokenWithTtl, type JwtPayload } from "../auth/jwt";
import {
  SUPER_ADMIN_PERMISSIONS,
  SUPER_ADMIN_SUBJECT,
  superAdminIdentity,
  type SuperAdminIdentity,
  type SuperAdminPermission,
} from "./super-admin.config";
import type { SuperAdminLoginBody } from "./dto/super-admin-auth.schemas";

const normalizeEmail = (email: string) => email.trim().toLowerCase();

/**
 * Constant-time string comparison. Hashing first keeps both buffers the same
 * length, so neither content nor length leaks through timing.
 */
const safeEqual = (expected: string, provided: string): boolean => {
  const a = createHash("sha256").update(expected).digest();
  const b = createHash("sha256").update(provided).digest();
  return timingSafeEqual(a, b) && expected === provided;
};

export type SuperAdminUserDto = {
  id: typeof SUPER_ADMIN_SUBJECT;
  email: string;
  name: string;
  role: "SUPER_ADMIN";
  designation: string;
  school: null;
  permissions: SuperAdminPermission[];
};

/**
 * Super-admin auth for the single platform operator.
 *
 * The account is hard-coded (env-overridable) and is not stored in `"User"`,
 * so no school/admin profile is created. Logging in issues a long-lived JWT
 * access token; the client simply clears it on sign-out. Because the token is
 * stateless and short of a database row, there is no refresh-token rotation.
 */
@Injectable()
export class SuperAdminAuthService {
  constructor(@Inject(ConfigService) private readonly config: ConfigService) {}

  private fail(message: string, statusCode: number): never {
    throw new HttpException({ error: message }, statusCode);
  }

  private identity(): SuperAdminIdentity {
    return superAdminIdentity(this.config);
  }

  private toUserDto(identity: SuperAdminIdentity): SuperAdminUserDto {
    return {
      id: SUPER_ADMIN_SUBJECT,
      email: identity.email,
      name: identity.name,
      role: "SUPER_ADMIN",
      designation: "Platform Super Administrator",
      school: null,
      permissions: [...SUPER_ADMIN_PERMISSIONS],
    };
  }

  async login(input: SuperAdminLoginBody) {
    const identity = this.identity();
    const emailOk = safeEqual(identity.email, normalizeEmail(input.email));
    const passwordOk = safeEqual(identity.password, input.password);

    if (!emailOk || !passwordOk) {
      this.fail("Invalid super admin email or password", 401);
    }

    const accessToken = signAccessTokenWithTtl(
      {
        sub: SUPER_ADMIN_SUBJECT,
        email: identity.email,
        role: "SUPER_ADMIN",
      },
      identity.tokenTtl,
      this.config
    );

    return {
      accessToken,
      tokenType: "Bearer" as const,
      expiresIn: identity.tokenTtl,
      user: this.toUserDto(identity),
    };
  }

  async me(user: JwtPayload) {
    if (user.role !== "SUPER_ADMIN" || user.sub !== SUPER_ADMIN_SUBJECT) {
      this.fail("Super admin access required", 403);
    }
    return { user: this.toUserDto(this.identity()) };
  }
}
