import "reflect-metadata";
import { describe, expect, it } from "vitest";
import { ConfigService } from "@nestjs/config";
import { ForbiddenException } from "@nestjs/common";
import { SuperAdminAuthService } from "../src/modules/super-admin/super-admin-auth.service";
import { SuperAdminRoleGuard } from "../src/modules/super-admin/super-admin-role.guard";
import {
  DEFAULT_SUPER_ADMIN_EMAIL,
  DEFAULT_SUPER_ADMIN_PASSWORD,
  SUPER_ADMIN_SUBJECT,
} from "../src/modules/super-admin/super-admin.config";
import { verifyAccessToken, type JwtPayload } from "../src/modules/auth/jwt";

const config = new ConfigService({
  JWT_SECRET: "super-admin-test-secret",
  SUPER_ADMIN_EMAIL: "owner@vidya.test",
  SUPER_ADMIN_PASSWORD: "OwnerPassword1!",
  SUPER_ADMIN_NAME: "Platform Owner",
});
const service = new SuperAdminAuthService(config);

const superAdminPayload: JwtPayload = {
  sub: SUPER_ADMIN_SUBJECT,
  email: "owner@vidya.test",
  role: "SUPER_ADMIN",
};

describe("super admin authentication", () => {
  it("signs in the hard-coded platform account and issues a SUPER_ADMIN token", async () => {
    const result = await service.login({
      email: "  OWNER@vidya.test ",
      password: "OwnerPassword1!",
    });

    const payload = verifyAccessToken(result.accessToken, config);
    expect(payload).toMatchObject({
      sub: SUPER_ADMIN_SUBJECT,
      email: "owner@vidya.test",
      role: "SUPER_ADMIN",
    });
    expect(result.tokenType).toBe("Bearer");
    expect(result.expiresIn).toBe("12h");
    expect(result.user).toMatchObject({
      id: SUPER_ADMIN_SUBJECT,
      email: "owner@vidya.test",
      name: "Platform Owner",
      role: "SUPER_ADMIN",
      school: null,
    });
    expect(result.user.permissions).toContain("organisations:create");
    expect(result.user).not.toHaveProperty("password");
  });

  it("falls back to the documented defaults when no overrides are set", async () => {
    const defaultsConfig = new ConfigService({ JWT_SECRET: "default-secret" });
    const defaults = new SuperAdminAuthService(defaultsConfig);
    const result = await defaults.login({
      email: DEFAULT_SUPER_ADMIN_EMAIL,
      password: DEFAULT_SUPER_ADMIN_PASSWORD,
    });
    expect(result.user.email).toBe(DEFAULT_SUPER_ADMIN_EMAIL);
    expect(verifyAccessToken(result.accessToken, defaultsConfig).role).toBe(
      "SUPER_ADMIN"
    );
  });

  it.each([
    { email: "owner@vidya.test", password: "wrong-password" },
    { email: "someone@vidya.test", password: "OwnerPassword1!" },
  ])("rejects invalid credentials %j", async credentials => {
    await expect(service.login(credentials)).rejects.toMatchObject({
      status: 401,
    });
  });

  it("returns the operator identity from me and rejects other roles", async () => {
    await expect(service.me(superAdminPayload)).resolves.toMatchObject({
      user: { role: "SUPER_ADMIN", email: "owner@vidya.test" },
    });
    await expect(
      service.me({ ...superAdminPayload, role: "ADMIN" })
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      service.me({ ...superAdminPayload, sub: "some-admin" })
    ).rejects.toMatchObject({ status: 403 });
  });
});

describe("super admin role guard", () => {
  const contextFor = (user: JwtPayload | undefined) =>
    ({
      switchToHttp: () => ({ getRequest: () => ({ user }) }),
    }) as never;

  const guard = new SuperAdminRoleGuard();

  it("allows a super-admin token", () => {
    expect(guard.canActivate(contextFor(superAdminPayload))).toBe(true);
  });

  it.each(["ADMIN", "TEACHER", "STUDENT"] as const)(
    "blocks a %s token from the platform console",
    role => {
      expect(() =>
        guard.canActivate(contextFor({ ...superAdminPayload, role }))
      ).toThrowError(ForbiddenException);
    }
  );

  it("blocks a forged super-admin subject", () => {
    expect(() =>
      guard.canActivate(
        contextFor({ ...superAdminPayload, sub: "not-the-operator" })
      )
    ).toThrowError(ForbiddenException);
  });
});
