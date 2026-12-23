import { HttpException, Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import bcrypt from "bcrypt";
import { createHash, randomBytes, randomInt } from "node:crypto";
import { newId } from "../../common/ids";
import { DbService, SQL_NOW_UTC } from "../../db/db.service";
import { MailerService } from "../../mailer/mailer.service";
import { refreshTokenTtlMs, signAccessToken } from "./jwt";
import { isPasswordReused } from "../../common/password-policy";

const normalizeEmail = (email: string) => email.trim().toLowerCase();

/** sha256 hex digest �?" refresh tokens are only ever stored hashed. */
export const hashRefreshToken = (token: string): string =>
  createHash("sha256").update(token).digest("hex");

const generateRefreshToken = (): string => randomBytes(48).toString("base64url");
const generateOtp = (): string =>
  String(randomInt(100000, 1000000));
const hashOtp = (otp: string): string =>
  createHash("sha256").update(otp).digest("hex");
const PASSWORD_RESET_TTL_MS = 10 * 60 * 1000;

type UserRow = {
  id: string;
  email: string;
  role: string;
  passwordHash: string;
  emailVerifiedAt: Date | null;
  isActive: boolean;
  tokenVersion: number;
  schoolActive?: boolean | null;
};

const USER_COLUMNS = `"id", "email", "role", "passwordHash", "emailVerifiedAt", "isActive", "tokenVersion",
  (SELECT s."isActive" FROM "StudentProfile" sp JOIN "School" s ON s.id=sp."schoolId" WHERE sp."userId"="User"."id" LIMIT 1) AS "schoolActive"`;

/**
 * Student auth service �?" login, refresh (rotating), logout, session (`me`).
 *
 * Registration / OTP / forgot-password are intentionally NOT implemented:
 * accounts are provisioned by the school.
 */
@Injectable()
export class AuthService {
  constructor(
    @Inject(DbService) private readonly db: DbService,
    @Inject(ConfigService) private readonly config: ConfigService,
    @Inject(MailerService) private readonly mailer: MailerService
  ) {}

  private fail(message: string, statusCode: number): never {
    throw new HttpException({ error: message }, statusCode);
  }

  private issueAccessToken(user: { id: string; email: string; tokenVersion: number }): string {
    return signAccessToken(
      { sub: user.id, email: user.email, role: "STUDENT", tokenVersion: user.tokenVersion },
      this.config
    );
  }

  /** Create + persist a new refresh token (hash only) and return the raw value. */
  private async issueRefreshToken(userId: string): Promise<string> {
    const token = generateRefreshToken();
    const expiresAt = new Date(Date.now() + refreshTokenTtlMs(this.config));
    await this.db.query(
      `INSERT INTO "RefreshToken" ("id", "userId", "tokenHash", "expiresAt")
       VALUES ($1, $2, $3, $4::timestamp)`,
      [newId(), userId, hashRefreshToken(token), expiresAt]
    );
    return token;
  }

  async login(input: { email: string; password: string }) {
    const email = normalizeEmail(input.email);
    const user = await this.db.queryOne<UserRow>(
      `SELECT ${USER_COLUMNS} FROM "User" WHERE "email" = $1`,
      [email]
    );
    if (!user || user.role !== "STUDENT") {
      // Same message for missing/non-student �?" avoid account enumeration.
      this.fail("Invalid email or password", 401);
    }

    const passwordOk = await bcrypt.compare(input.password, user.passwordHash);
    if (!passwordOk) {
      this.fail("Invalid email or password", 401);
    }

    // Provisioned accounts should already be marked verified by the school/seed.
    if (!user.emailVerifiedAt || user.isActive === false) {
      this.fail("Account not active. Contact your school.", 403);
    }
    if (user.schoolActive === false) {
      this.fail("This organisation has been deactivated. Contact the platform administrator.", 403);
    }

    const refreshToken = await this.issueRefreshToken(user.id);

    return {
      accessToken: this.issueAccessToken(user),
      refreshToken,
      user: { id: user.id, email: user.email },
    };
  }

  /**
   * Start a password reset. The response deliberately does not reveal whether
   * the address belongs to a student account.
   */
  async requestPasswordReset(input: { email: string }) {
    const email = normalizeEmail(input.email);
    const user = await this.db.queryOne<{
      id: string;
      email: string;
      role: string;
      isActive: boolean;
    }>(
      `SELECT "id", "email", "role", "isActive"
         FROM "User"
        WHERE "email" = $1`,
      [email]
    );

    if (user && user.role === "STUDENT" && user.isActive !== false) {
      const otp = generateOtp();
      await this.db.query(
        `UPDATE "User"
            SET "emailOtpHash" = $2,
                "emailOtpExpiresAt" = $3::timestamp,
                "emailOtpPurpose" = 'RESET_PASSWORD'
          WHERE "id" = $1`,
        [user.id, hashOtp(otp), new Date(Date.now() + PASSWORD_RESET_TTL_MS)]
      );

      await this.mailer.sendOtpEmail({
        to: user.email,
        otp,
        purpose: "RESET_PASSWORD",
      });
    }

    return {
      message:
        "If a student account exists for that email, a password reset code has been sent.",
    };
  }

  /**
   * Atomically consumes the reset code, changes the password, and revokes all
   * existing refresh sessions. A consumed or expired code cannot be reused.
   */
  async resetPassword(input: {
    email: string;
    otp: string;
    newPassword: string;
  }) {
    const email = normalizeEmail(input.email);
    const history = await this.db.query<{ passwordHash: string }>(
      `SELECT "passwordHash" FROM "PasswordHistory" WHERE "userId"=(SELECT "id" FROM "User" WHERE "email"=$1) ORDER BY "createdAt" DESC LIMIT 5`,
      [email]
    );
    if (await isPasswordReused(input.newPassword, (history.rows ?? []).map(row => row.passwordHash))) {
      this.fail("Choose a password you have not used recently.", 400);
    }
    const passwordHash = await bcrypt.hash(input.newPassword, 10);
    const claimed = await this.db.queryOne<{ id: string }>(
      `UPDATE "User"
          SET "passwordHash" = $2,
              "emailOtpHash" = NULL,
              "emailOtpExpiresAt" = NULL,
              "emailOtpPurpose" = NULL,
              "tokenVersion" = "tokenVersion" + 1
        WHERE "email" = $1
          AND "role" = 'STUDENT'
          AND "isActive" = TRUE
          AND "emailOtpHash" = $3
          AND "emailOtpPurpose" = 'RESET_PASSWORD'
          AND "emailOtpExpiresAt" > ${SQL_NOW_UTC}
        RETURNING "id"`,
      [email, passwordHash, hashOtp(input.otp)]
    );

    if (!claimed) {
      this.fail("Invalid or expired reset code", 400);
    }

    await this.db.query(
      `INSERT INTO "PasswordHistory" ("id","userId","passwordHash") VALUES ($1,$2,$3)`,
      [newId(), claimed.id, passwordHash]
    );
    await this.db.query(
      `UPDATE "RefreshToken"
          SET "revokedAt" = ${SQL_NOW_UTC}
        WHERE "userId" = $1 AND "revokedAt" IS NULL`,
      [claimed.id]
    );

    return { success: true, message: "Password reset successfully." };
  }

  /**
   * Rotate a refresh token: the presented token is revoked atomically and a new
   * access + refresh pair is issued. Revoked/expired/unknown tokens �+' 401.
   */
  async refresh(refreshToken: string) {
    const tokenHash = hashRefreshToken(refreshToken);

    // Atomic claim: only one concurrent caller can revoke a live token.
    const claimed = await this.db.queryOne<{ userId: string }>(
      `UPDATE "RefreshToken"
          SET "revokedAt" = ${SQL_NOW_UTC}
        WHERE "tokenHash" = $1
          AND "revokedAt" IS NULL
          AND "expiresAt" > ${SQL_NOW_UTC}
        RETURNING "userId"`,
      [tokenHash]
    );
    if (!claimed) this.fail("Invalid or expired refresh token", 401);

    const user = await this.db.queryOne<UserRow>(
      `SELECT ${USER_COLUMNS} FROM "User" WHERE "id" = $1`,
      [claimed.userId]
    );
    if (!user || user.role !== "STUDENT" || user.isActive === false || user.schoolActive === false) {
      this.fail("Invalid or expired refresh token", 401);
    }

    const nextRefresh = await this.issueRefreshToken(user.id);
    return {
      accessToken: this.issueAccessToken(user),
      refreshToken: nextRefresh,
    };
  }

  /** Revoke a refresh token. Idempotent: unknown/already-revoked tokens still succeed. */
  async logout(refreshToken: string) {
    await this.db.query(
      `UPDATE "RefreshToken"
          SET "revokedAt" = ${SQL_NOW_UTC}
        WHERE "tokenHash" = $1 AND "revokedAt" IS NULL`,
      [hashRefreshToken(refreshToken)]
    );
    return { success: true };
  }

  async me(userId: string) {
    const user = await this.db.queryOne<UserRow>(
      `SELECT ${USER_COLUMNS} FROM "User" WHERE "id" = $1`,
      [userId]
    );
    if (!user || user.role !== "STUDENT") {
      this.fail("Unauthorized", 401);
    }
    const profile = await this.db.queryOne<{ isOnboarded: boolean }>(
      `SELECT "isOnboarded" FROM "StudentProfile" WHERE "userId" = $1`,
      [userId]
    );
    return {
      user: { id: user.id, email: user.email },
      isOnboarded: profile?.isOnboarded ?? false,
    };
  }

  async verifyEmail(input: { email: string; otp: string }) {
    const email = normalizeEmail(input.email);
    const verified = await this.db.queryOne<{ id: string }>(
      `UPDATE "User" SET "emailVerifiedAt"=${SQL_NOW_UTC}, "emailOtpHash"=NULL,
       "emailOtpExpiresAt"=NULL, "emailOtpPurpose"=NULL
       WHERE "email"=$1 AND "role"='STUDENT' AND "emailOtpPurpose"='VERIFY_EMAIL'
       AND "emailOtpHash"=$2 AND "emailOtpExpiresAt">${SQL_NOW_UTC} RETURNING "id"`,
      [email, hashOtp(input.otp)]
    );
    if (!verified) this.fail("Invalid or expired verification code", 400);
    return { success: true, message: "Email verified successfully." };
  }

  async recordPrivacyConsent(userId: string, version: string) {
    await this.db.query(
      `UPDATE "User" SET "privacyConsentAt"=${SQL_NOW_UTC}, "privacyConsentVersion"=$2,
       "dataRetentionUntil"=(${SQL_NOW_UTC} + INTERVAL '7 years') WHERE "id"=$1`,
      [userId, version]
    );
    return { success: true, version };
  }
}
