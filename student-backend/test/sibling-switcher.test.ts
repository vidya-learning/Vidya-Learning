import "reflect-metadata";
import bcrypt from "bcrypt";
import { ConfigService } from "@nestjs/config";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DbService } from "../src/db/db.service";
import type { MailerService } from "../src/mailer/mailer.service";
import { AuthService } from "../src/modules/auth/auth.service";
import { verifyAccessToken } from "../src/modules/auth/jwt";
import {
  linkSiblingBodySchema,
  switchSiblingBodySchema,
} from "../src/modules/auth/dto/auth.schemas";

describe("sibling switcher auth", () => {
  const db = {
    query: vi.fn(),
    queryOne: vi.fn(),
    tx: vi.fn(),
  };
  const client = { query: vi.fn() };
  const mailer = { sendOtpEmail: vi.fn() };
  const config = new ConfigService({ JWT_SECRET: "sibling-test-secret" });
  const service = new AuthService(
    db as unknown as DbService,
    config,
    mailer as unknown as MailerService
  );

  let passwordHash = "";

  beforeEach(async () => {
    vi.resetAllMocks();
    if (!passwordHash) {
      passwordHash = await bcrypt.hash("StudentDemo1!", 4);
    }
    db.tx.mockImplementation((callback: (c: typeof client) => unknown) =>
      callback(client)
    );
    db.query.mockResolvedValue({ rows: [], rowCount: 1 });
    client.query.mockResolvedValue({ rows: [], rowCount: 1 });
  });

  it("lists linked siblings and marks the active student", async () => {
    db.queryOne
      .mockResolvedValueOnce({ family_id: "fam-1" })
      .mockResolvedValueOnce({ parentPhone: "9848000001" });
    db.query.mockResolvedValueOnce({
      rows: [
        {
          id: "stu-1",
          email: "student@vidya.test",
          name: "Demo Student",
          firstName: "Demo",
          lastName: "Student",
          grade: "8",
          section: "A",
          className: "Class 8",
          schoolName: "ZPHS Gajuwaka",
          avatarUrl: null,
          isOnboarded: true,
          parentPhone: "9848000001",
        },
        {
          id: "stu-2",
          email: "diya.student@vidya.test",
          name: "Diya Student",
          firstName: "Diya",
          lastName: "Student",
          grade: "6",
          section: "A",
          className: "Class 6",
          schoolName: "ZPHS Gajuwaka",
          avatarUrl: null,
          isOnboarded: true,
          parentPhone: "9848000001",
        },
      ],
    });

    const res = await service.listSiblings("stu-1");
    expect(res.activeStudentId).toBe("stu-1");
    expect(res.siblings).toHaveLength(2);
    expect(res.siblings[0]?.isCurrent).toBe(true);
    expect(res.siblings[1]?.isCurrent).toBe(false);
  });

  it("rejects switching to an unlinked student with 403", async () => {
    db.queryOne.mockResolvedValueOnce(null);
    await expect(
      service.switchSibling("stu-1", { studentId: "stranger-99" })
    ).rejects.toMatchObject({ status: 403 });
  });

  it("switches to a linked sibling and issues fresh tokens for that child", async () => {
    db.queryOne
      .mockResolvedValueOnce({ family_id: "fam-1" })
      .mockResolvedValueOnce({
        id: "stu-2",
        email: "diya.student@vidya.test",
        role: "STUDENT",
        passwordHash,
        emailVerifiedAt: new Date(),
        isActive: true,
        tokenVersion: 0,
      })
      .mockResolvedValueOnce({ isOnboarded: true })
      .mockResolvedValueOnce({ family_id: "fam-1" })
      .mockResolvedValueOnce({ parentPhone: "9848000001" });
    db.query
      .mockResolvedValueOnce({ rows: [], rowCount: 1 })
      .mockResolvedValueOnce({ rows: [], rowCount: 1 })
      .mockResolvedValueOnce({
        rows: [
          {
            id: "stu-2",
            email: "diya.student@vidya.test",
            name: "Diya Student",
            firstName: "Diya",
            lastName: "Student",
            grade: "6",
            section: "A",
            className: "Class 6",
            schoolName: "ZPHS Gajuwaka",
            avatarUrl: null,
            isOnboarded: true,
            parentPhone: "9848000001",
          },
        ],
      });

    const out = await service.switchSibling("stu-1", {
      studentId: "stu-2",
      refreshToken: "old-refresh-token",
    });

    expect(out.user).toEqual({ id: "stu-2", email: "diya.student@vidya.test" });
    expect(out.isOnboarded).toBe(true);
    expect(verifyAccessToken(out.accessToken, config).sub).toBe("stu-2");
    expect(db.query).toHaveBeenCalledWith(
      expect.stringContaining('UPDATE "RefreshToken"'),
      expect.arrayContaining(["stu-1"])
    );
  });

  it("requires valid sibling credentials when linking and rejects linking self", async () => {
    db.queryOne.mockResolvedValueOnce({
      id: "stu-2",
      email: "diya.student@vidya.test",
      role: "STUDENT",
      passwordHash,
      emailVerifiedAt: new Date(),
      isActive: true,
      tokenVersion: 0,
    });
    await expect(
      service.linkSibling("stu-1", {
        email: "diya.student@vidya.test",
        password: "WrongPassword!",
      })
    ).rejects.toMatchObject({ status: 401 });

    db.queryOne.mockResolvedValueOnce({
      id: "stu-1",
      email: "student@vidya.test",
      role: "STUDENT",
      passwordHash,
      emailVerifiedAt: new Date(),
      isActive: true,
      tokenVersion: 0,
    });
    await expect(
      service.linkSibling("stu-1", {
        email: "student@vidya.test",
        password: "StudentDemo1!",
      })
    ).rejects.toMatchObject({ status: 400 });
  });

  it("blocks removing the active child from the family switcher", async () => {
    await expect(service.unlinkSibling("stu-1", "stu-1")).rejects.toMatchObject({
      status: 400,
    });
  });

  it("validates link and switch payloads", () => {
    expect(
      linkSiblingBodySchema.safeParse({ email: "not-an-email", password: "x" }).success
    ).toBe(false);
    expect(switchSiblingBodySchema.safeParse({ studentId: "" }).success).toBe(false);
    expect(switchSiblingBodySchema.safeParse({ studentId: "stu-2" }).success).toBe(true);
  });
});
