import "reflect-metadata";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ConfigService } from "@nestjs/config";
import bcrypt from "bcrypt";
import { AdminAuthService } from "../src/modules/admin/admin-auth.service";
import { ManagementService } from "../src/modules/management/management.service";
import { DbService } from "../src/db/db.service";
import { hashRefreshToken } from "../src/modules/auth/auth.service";
import { verifyAccessToken } from "../src/modules/auth/jwt";

const config = new ConfigService({ JWT_SECRET: "admin-test-secret" });
const input = {
  name: "Principal", email: "PRINCIPAL@example.test", password: "TestPassword1!",
  schoolName: "Test School", district: "Vizag", schoolCode: "TEST-001",
};
const user = {
  id: "admin-1", name: "Principal", email: "principal@example.test", role: "ADMIN",
  emailVerifiedAt: new Date(), passwordHash: await bcrypt.hash(input.password, 4),
  schoolId: "school-1", schoolName: "Test School",
};

describe("admin authentication", () => {
  const db = { queryOne: vi.fn(), query: vi.fn(), tx: vi.fn() };
  const settings = { settings: vi.fn() };
  const service = new AdminAuthService(db as unknown as DbService, config, settings as unknown as ManagementService);
  beforeEach(() => {
    vi.resetAllMocks();
    settings.settings.mockResolvedValue({ organisationSignupEnabled: true });
    db.query.mockResolvedValue({ rows: [] });
    db.tx.mockImplementation(async (callback) => callback({ query: db.query }));
  });

  it("creates school, user and profile transactionally and issues usable tokens", async () => {
    db.queryOne.mockResolvedValueOnce(null).mockResolvedValueOnce(null).mockResolvedValueOnce(user);
    const result = await service.signup(input);
    expect(db.tx).toHaveBeenCalledOnce();
    expect(db.query.mock.calls.slice(0, 3).map(([sql]) => sql)).toEqual([
      expect.stringContaining('INSERT INTO "School"'),
      expect.stringContaining('INSERT INTO "User"'),
      expect.stringContaining('INSERT INTO "AdminProfile"'),
    ]);
    expect(result.user.school?.id).toBe("school-1");
    expect(verifyAccessToken(result.accessToken, config).role).toBe("ADMIN");
    expect(db.query.mock.calls[1][1][1]).toBe("principal@example.test");
    expect(await bcrypt.compare(input.password, db.query.mock.calls[1][1][3])).toBe(true);
    expect(db.query.mock.calls[3][1][2]).toBe(hashRefreshToken(result.refreshToken));
  });

  it.each(["User_email_key", "School_udiseCode_key", "School_udiseCode_lower_key"])(
    "returns 409 when a concurrent signup wins %s", async (constraint) => {
      db.queryOne.mockResolvedValue(null);
      db.tx.mockRejectedValue({ code: "23505", constraint });
      await expect(service.signup(input)).rejects.toMatchObject({ status: 409 });
      expect(db.query).not.toHaveBeenCalled();
    },
  );

  it("does not disguise unrelated database failures as conflicts", async () => {
    db.queryOne.mockResolvedValue(null);
    const error = new Error("Database unavailable");
    db.tx.mockRejectedValue(error);
    await expect(service.signup(input)).rejects.toBe(error);
  });

  it("signs in a principal and excludes the password hash from the response", async () => {
    db.queryOne.mockResolvedValue(user);
    const result = await service.login(input);
    expect(verifyAccessToken(result.accessToken, config).sub).toBe(user.id);
    expect(result.user).not.toHaveProperty("passwordHash");
  });

  it("rejects STUDENT on admin login", async () => {
    db.queryOne.mockResolvedValue({ ...user, role: "STUDENT" });
    await expect(service.login(input)).rejects.toMatchObject({ status: 401 });
    expect(db.query).not.toHaveBeenCalled();
  });

  it("allows TEACHER on admin login", async () => {
    db.queryOne.mockResolvedValue({ ...user, role: "TEACHER" });
    const result = await service.login(input);
    expect(verifyAccessToken(result.accessToken, config).role).toBe("TEACHER");
    expect(result.user.role).toBe("TEACHER");
  });

  it("rejects incorrect passwords", async () => {
    db.queryOne.mockResolvedValue(user);
    await expect(service.login({ ...input, password: "incorrect" })).rejects.toMatchObject({ status: 401 });
  });

  it("rejects inactive accounts", async () => {
    db.queryOne.mockResolvedValue({ ...user, emailVerifiedAt: null });
    await expect(service.login(input)).rejects.toMatchObject({ status: 403 });
  });

  it.each(["ADMIN", "TEACHER"])("rotates a %s refresh token once and rejects reuse", async (role) => {
    db.queryOne.mockResolvedValueOnce({ userId: user.id }).mockResolvedValueOnce({ ...user, role }).mockResolvedValueOnce(null);
    const result = await service.refresh("old-token");
    expect(result.refreshToken).not.toBe("old-token");
    expect(db.queryOne.mock.calls[0][0]).toContain('"revokedAt" IS NULL');
    expect(db.queryOne.mock.calls[0][1]).toEqual([hashRefreshToken("old-token")]);
    expect(verifyAccessToken(result.accessToken, config).sub).toBe(user.id);
    expect(verifyAccessToken(result.accessToken, config).role).toBe(role);
    await expect(service.refresh("old-token")).rejects.toMatchObject({ status: 401 });
  });

  it("enforces platform signup settings before creating an account", async () => {
    settings.settings.mockResolvedValue({ organisationSignupEnabled: false });
    await expect(service.signup(input)).rejects.toMatchObject({ status: 403 });
    expect(db.tx).not.toHaveBeenCalled();
  });

  it("restores teacher identity and linked school through me", async () => {
    db.queryOne.mockResolvedValue({ ...user, role: "TEACHER" });
    await expect(service.me(user.id)).resolves.toMatchObject({ user: { role: "TEACHER", school: { id: "school-1" } } });
  });

  it("revokes the hashed refresh token on logout", async () => {
    await expect(service.logout("logout-token")).resolves.toEqual({ success: true });
    expect(db.query.mock.calls[0][1]).toEqual([hashRefreshToken("logout-token")]);
    expect(db.query.mock.calls[0][0]).toContain('SET "revokedAt"');
  });
});
