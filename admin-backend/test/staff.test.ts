import "reflect-metadata";
import { beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcrypt";
import type { DbService } from "../src/db/db.service";
import type { AdminAuthService } from "../src/modules/admin/admin-auth.service";
import { StaffService } from "../src/modules/admin/staff.service";
import { createStudentSchema, createTeacherSchema, updateStaffProfileSchema } from "../src/modules/admin/dto/staff.schemas";

const student = { name: "New Student", username: "newstudent", password: "StudentPass1!", grade: 8, section: "A", medium: "ENGLISH" as const };
const teacher = { name: "New Teacher", username: "newteacher", password: "TeacherPass1!", designation: "Teacher" };
const actor = { id: "principal", email: "principal@schoolone.org", role: "ADMIN", schoolId: "school-1", schoolName: "School One",
  district: "Vizag", schoolCode: "SCHOOL-1", orgDomain: "schoolone.org", schoolActive: true,
  emailVerifiedAt: new Date(), passwordHash: await bcrypt.hash("CurrentPass1!", 4) };
const profile = { name: "Updated Name", email: actor.email, phone: "9876543210", designation: "Principal" };

describe("staff provisioning and profile permissions", () => {
  const db = { queryOne: vi.fn(), tx: vi.fn() };
  const client = { query: vi.fn() };
  const auth = { me: vi.fn() };
  const service = new StaffService(db as unknown as DbService, auth as unknown as AdminAuthService);
  beforeEach(() => {
    vi.resetAllMocks();
    db.queryOne.mockResolvedValue(actor);
    client.query.mockResolvedValue({ rows: [{ id: "class-8" }] });
    db.tx.mockImplementation(callback => callback(client));
    auth.me.mockResolvedValue({ user: { ...profile, id: actor.id } });
  });

  it.each(["ADMIN", "SUPER_ADMIN", "TEACHER"])("%s creates a school-linked student without returning tokens", async role => {
    db.queryOne.mockResolvedValue({ ...actor, role });
    const result = await service.createStudent(actor.id, student);
    expect(result.user).toMatchObject({ role: "STUDENT", schoolId: actor.schoolId, createdByUserId: actor.id });
    expect(result).not.toHaveProperty("accessToken");
    expect(result).not.toHaveProperty("refreshToken");
    expect(result.user).not.toHaveProperty("passwordHash");
    expect(db.tx).toHaveBeenCalledOnce();
    const insert = client.query.mock.calls.find(([sql]) => sql.includes('INSERT INTO "User"'))!;
    expect(await bcrypt.compare(student.password, insert[1][4])).toBe(true);
    const linked = client.query.mock.calls.find(([sql]) => sql.includes('INSERT INTO "StudentProfile"'))!;
    expect(linked[1][2]).toBe(actor.schoolId);
    expect(linked[1][6]).toBe("class-8");
  });

  it("principal creates a teacher linked to the same school", async () => {
    await service.createTeacher(actor.id, teacher);
    const linked = client.query.mock.calls.find(([sql]) => sql.includes('INSERT INTO "AdminProfile"'))!;
    expect(linked[1][2]).toBe(actor.schoolId);
  });
  it("teacher cannot create teachers even if bypassing the controller", async () => {
    db.queryOne.mockResolvedValue({ ...actor, role: "TEACHER" });
    await expect(service.createTeacher(actor.id, teacher)).rejects.toMatchObject({ status: 403 });
    expect(db.tx).not.toHaveBeenCalled();
  });
  it.each([{ role: "STUDENT" }, { schoolId: null }, { emailVerifiedAt: null }])("rejects invalid creator %j", async patch => {
    db.queryOne.mockResolvedValue({ ...actor, ...patch });
    await expect(service.createStudent(actor.id, student)).rejects.toMatchObject({ status: 403 });
    expect(db.tx).not.toHaveBeenCalled();
  });
  it("returns 409 for duplicate emails instead of issuing a session", async () => {
    db.tx.mockRejectedValue({ code: "23505" });
    await expect(service.createStudent(actor.id, student)).rejects.toMatchObject({ status: 409 });
  });
  it("rejects unavailable classes before inserting a user", async () => {
    client.query.mockResolvedValue({ rows: [] });
    await expect(service.createStudent(actor.id, student)).rejects.toMatchObject({ status: 400 });
    expect(client.query).toHaveBeenCalledOnce();
  });
  it.each(["ADMIN", "TEACHER"])("%s can update their own profile without changing role or school", async role => {
    db.queryOne.mockResolvedValue({ ...actor, role });
    await service.updateProfile(actor.id, profile);
    const update = client.query.mock.calls[0];
    expect(update[1][0]).toBe(actor.id);
    expect(update[0]).not.toContain('"role"=');
    expect(client.query.mock.calls[1][0]).not.toContain('"schoolId"=');
  });
  it("email change needs the current password", async () => {
    await expect(service.updateProfile(actor.id, { ...profile, email: "new@example.test" })).rejects.toMatchObject({ status: 400 });
    expect(db.tx).not.toHaveBeenCalled();
  });
  it("password change revokes refresh sessions and requests a fresh login", async () => {
    const result = await service.updateProfile(actor.id, { ...profile, newPassword: "ChangedPass1!", currentPassword: "CurrentPass1!" });
    expect(result.requiresLogin).toBe(true);
    expect(await bcrypt.compare("ChangedPass1!", client.query.mock.calls[0][1][3])).toBe(true);
    expect(client.query.mock.calls[2][0]).toContain('UPDATE "RefreshToken"');
  });
});

describe("staff input validation", () => {
  it("normalizes username and section", () => {
    expect(createStudentSchema.parse({ ...student, username: " New.Student ", section: "b" }))
      .toMatchObject({ username: "new.student", section: "B" });
  });
  it("rejects reserved username keywords", () => {
    expect(createStudentSchema.safeParse({ ...student, username: "myadmin1" }).success).toBe(false);
    expect(createTeacherSchema.safeParse({ ...teacher, username: "principal_jr" }).success).toBe(false);
  });
  it.each([{ role: "ADMIN" }, { schoolId: "another-school" }, { createdByUserId: "another-user" }])("rejects injected fields %j", patch => {
    expect(createStudentSchema.safeParse({ ...student, ...patch }).success).toBe(false);
    expect(createTeacherSchema.safeParse({ ...teacher, ...patch }).success).toBe(false);
    expect(updateStaffProfileSchema.safeParse({ ...profile, ...patch }).success).toBe(false);
  });
  it.each([{ grade: 11 }, { password: "short" }, { username: "a" }, { section: "ABC" }, { password: "🙂".repeat(25) }])("rejects invalid input %j", patch => {
    expect(createStudentSchema.safeParse({ ...student, ...patch }).success).toBe(false);
  });
});
