import "reflect-metadata";
import { describe, it, expect, vi } from "vitest";
import { AccessService } from "../src/modules/management/access.service";
import { ManagementService } from "../src/modules/management/management.service";
import { DbService } from "../src/db/db.service";
import { resetPasswordSchema, updateAccountSchema } from "../src/modules/management/dto/management.schemas";
import { AdminRoleGuard } from "../src/modules/admin/admin-role.guard";

describe("management access boundaries", () => {
  const payload = { sub: "student-1", email: "s@example.test", role: "STUDENT" as const };
  it("rejects existing access tokens for deactivated accounts", async () => {
    const db = { queryOne: vi.fn().mockResolvedValue({ role: "STUDENT", isActive: false, tokenVersion: 0 }) };
    await expect(new AccessService(db as unknown as DbService).session(payload)).rejects.toMatchObject({ status: 401 });
  });
  it("rejects tokens issued before a password reset and accepts the new version", async () => {
    const db = { queryOne: vi.fn().mockResolvedValue({ role: "STUDENT", isActive: true, tokenVersion: 2 }) };
    const access = new AccessService(db as unknown as DbService);
    await expect(access.session({ ...payload, tokenVersion: 1 })).rejects.toMatchObject({ status: 401 });
    await expect(access.session({ ...payload, tokenVersion: 2 })).resolves.toBeUndefined();
  });
  it("denies an unassigned teacher class access", async () => {
    const db = { queryOne: vi.fn().mockResolvedValueOnce({ role: "TEACHER", schoolId: "school-1" }).mockResolvedValueOnce(null) };
    await expect(new AccessService(db as unknown as DbService).classAccess("teacher-1", "class-8")).rejects.toMatchObject({ status: 403 });
  });
  it("allows a principal class access without a faculty assignment", async () => {
    const db = { queryOne: vi.fn().mockResolvedValue({ role: "ADMIN", schoolId: "school-1" }) };
    await expect(new AccessService(db as unknown as DbService).classAccess("principal-1", "class-8"))
      .resolves.toEqual({ role: "ADMIN", schoolId: "school-1" });
  });
  it("prevents a principal from selecting another school", async () => {
    const access = { staff: vi.fn().mockResolvedValue({ role: "ADMIN", schoolId: "school-1" }) };
    const service = new ManagementService({} as DbService, access as unknown as AccessService);
    await expect(service.school({ ...payload, role: "ADMIN" }, "school-2")).rejects.toMatchObject({ status: 403 });
  });
  it("denies faculty account management even within their school", async () => {
    const access = { staff: vi.fn().mockResolvedValue({ role: "TEACHER", schoolId: "school-1" }) };
    const service = new ManagementService({} as DbService, access as unknown as AccessService);
    await expect(service.school({ ...payload, role: "TEACHER" })).rejects.toMatchObject({ status: 403 });
  });
  it("does not permit role or school reassignment through account edits", () => {
    expect(updateAccountSchema.safeParse({ role: "ADMIN" }).success).toBe(false);
    expect(updateAccountSchema.safeParse({ schoolId: "other" }).success).toBe(false);
    expect(resetPasswordSchema.safeParse({ password: "short" }).success).toBe(false);
  });
  it("rejects a platform role from the school admin guard", () => {
    const context = {
      switchToHttp: () => ({ getRequest: () => ({ user: { role: "SUPER_ADMIN" } }) }),
    } as never;
    expect(() => new AdminRoleGuard().canActivate(context)).toThrow();
  });
});
