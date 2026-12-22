import { describe, expect, it, vi } from "vitest";
import { AuthService } from "../src/modules/auth/auth.service";

describe("student password recovery", () => {
  it("emails a six-digit code and atomically resets the password", async () => {
    const db = {
      queryOne: vi
        .fn()
        .mockResolvedValueOnce({
          id: "student-1",
          email: "student@example.com",
          role: "STUDENT",
          isActive: true,
        })
        .mockResolvedValueOnce({ id: "student-1" }),
      query: vi.fn().mockResolvedValue({}),
    };
    const mailer = { sendOtpEmail: vi.fn().mockResolvedValue(undefined) };
    const service = new AuthService(
      db as never,
      {} as never,
      mailer as never
    );

    const request = await service.requestPasswordReset({
      email: " Student@Example.com ",
    });
    expect(request.message).toContain("password reset code");
    expect(mailer.sendOtpEmail).toHaveBeenCalledOnce();

    const mail = mailer.sendOtpEmail.mock.calls[0][0];
    expect(mail.to).toBe("student@example.com");
    expect(mail.purpose).toBe("RESET_PASSWORD");
    expect(mail.otp).toMatch(/^\d{6}$/);

    const reset = await service.resetPassword({
      email: "STUDENT@example.com",
      otp: mail.otp,
      newPassword: "NewSecurePass123!",
    });
    expect(reset.success).toBe(true);
    expect(db.query).toHaveBeenCalledTimes(2);
    expect(db.query.mock.calls[1][1]).toEqual(["student-1"]);
  });

  it("does not reveal whether an email belongs to a student", async () => {
    const db = {
      queryOne: vi.fn().mockResolvedValue(null),
      query: vi.fn(),
    };
    const mailer = { sendOtpEmail: vi.fn() };
    const service = new AuthService(db as never, {} as never, mailer as never);

    const result = await service.requestPasswordReset({
      email: "unknown@example.com",
    });

    expect(result.message).toContain("If a student account exists");
    expect(mailer.sendOtpEmail).not.toHaveBeenCalled();
    expect(db.query).not.toHaveBeenCalled();
  });
});
