import "reflect-metadata";
import { describe, expect, it, vi } from "vitest";
import { ManagementService } from "../src/modules/management/management.service";
import { SUPER_ADMIN_SUBJECT } from "../src/modules/super-admin/super-admin.config";
import type { JwtPayload } from "../src/modules/auth/jwt";

const actor: JwtPayload = { sub: SUPER_ADMIN_SUBJECT, email: "superadmin@vidya.app", role: "SUPER_ADMIN" };

const makeDb = () => ({
  query: vi.fn(),
  queryOne: vi.fn(),
  tx: vi.fn(),
});

describe("platform management overview and notifications", () => {
  it("returns 7 day / 6 month account trends and five recent events", async () => {
    const db = makeDb();
    db.queryOne.mockResolvedValueOnce({
      organisations: 3, users: 42, students: 35, teachers: 7, failedEvents: 2,
    });
    db.query
      .mockResolvedValueOnce({ rows: [] }) // daily
      .mockResolvedValueOnce({ rows: [] }) // monthly
      .mockResolvedValueOnce({ rows: [{ id: "e1", action: "POST /api/v1/auth/login" }] }); // events

    const result = await new ManagementService(db as never).overview(actor);

    expect(result.stats).toMatchObject({ organisations: 3, users: 42, failedEvents: 2 });
    expect(result.weekly).toHaveLength(7);
    expect(result.monthly).toHaveLength(6);
    expect(result.weekly.every((p: { total: number }) => p.total === 0)).toBe(true);
    expect(result.recentEvents).toHaveLength(1);
  });

  it("publishes a platform notification to all active organisation accounts", async () => {
    const db = makeDb();
    db.queryOne.mockResolvedValueOnce({ created_at: new Date("2026-12-24T00:00:00Z") });
    db.query
      .mockResolvedValueOnce({ rows: [], rowCount: 12 }) // fan-out
      .mockResolvedValueOnce({ rows: [], rowCount: 1 }); // recipient count update

    const result = await new ManagementService(db as never).publishNotification(actor, {
      title: "Maintenance tonight",
      message: "The platform will be unavailable from 11 PM.",
    });

    expect(result.recipientCount).toBe(12);
    const fanoutSql = String(db.query.mock.calls[0][0]);
    expect(fanoutSql).toContain('INSERT INTO "Notification"');
    expect(fanoutSql).toContain("u.\"isActive\" AND u.role <> 'SUPER_ADMIN'");
  });

  it("rejects non-super-admin actors", async () => {
    const db = makeDb();
    await expect(new ManagementService(db as never).overview({
      sub: "user-1", email: "principal@school.org", role: "ADMIN",
    })).rejects.toThrow(/Forbidden/);
  });
});
