import { HttpException, Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import bcrypt from "bcrypt";
import { createHash, randomBytes, randomInt } from "node:crypto";
import { newId } from "../../common/ids";
import { clientQuery, DbService, SQL_NOW_UTC } from "../../db/db.service";
import { MailerService } from "../../mailer/mailer.service";
import { refreshTokenTtlMs, signAccessToken } from "./jwt";
import { isPasswordReused } from "../../common/password-policy";

const normalizeEmail = (email: string) => email.trim().toLowerCase();

/** sha256 hex digest -- refresh tokens are only ever stored hashed. */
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
 * Student auth service -- login, refresh (rotating), logout, session (`me`).
 *
 * Registration / OTP / forgot-password are intentionally NOT implemented:
 * accounts are provisioned by the school.
 */
type SiblingRow = {
  id: string;
  email: string;
  name: string;
  firstName: string | null;
  lastName: string | null;
  grade: string | null;
  section: string | null;
  className: string | null;
  schoolName: string | null;
  avatarUrl: string | null;
  isOnboarded: boolean;
  parentPhone: string | null;
};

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
      // Same message for missing/non-student -- avoid account enumeration.
      this.fail("Invalid email or password", 401);
    }

    const passwordOk = await bcrypt.compare(input.password, user.passwordHash);
    if (!passwordOk) {
      this.fail("Invalid email or password", 401);
    }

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
   * access + refresh pair is issued. Revoked/expired/unknown tokens -> 401.
   */
  async refresh(refreshToken: string) {
    const tokenHash = hashRefreshToken(refreshToken);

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

  private async isStudentOnboarded(userId: string): Promise<boolean> {
    const profile = await this.db.queryOne<{ isOnboarded: boolean }>(
      `SELECT "isOnboarded" FROM "StudentProfile" WHERE "userId" = $1`,
      [userId]
    );
    return profile?.isOnboarded ?? false;
  }

  async listSiblings(userId: string) {
    const [linkRow, profileRow] = await Promise.all([
      this.db.queryOne<{ family_id: string }>(
        `SELECT family_id FROM student_family_links WHERE student_id = $1`,
        [userId]
      ),
      this.db.queryOne<{ parentPhone: string | null }>(
        `SELECT "parentPhone" FROM "StudentProfile" WHERE "userId" = $1`,
        [userId]
      ),
    ]);

    const { rows } = await this.db.query<SiblingRow>(
      `SELECT u."id", u."email", u."name",
              sp."firstName", sp."lastName", sp."grade", sp."section",
              sc."title" AS "className", sp."schoolName",
              NULLIF(sp."avatarUrl", '') AS "avatarUrl",
              COALESCE(sp."isOnboarded", FALSE) AS "isOnboarded",
              sp."parentPhone"
         FROM "User" u
         LEFT JOIN "StudentProfile" sp ON sp."userId" = u."id"
         LEFT JOIN "SchoolClass" sc ON sc."id" = sp."activeClassId"
         LEFT JOIN student_family_links sfl ON sfl.student_id = u."id"
        WHERE u."role" = 'STUDENT' AND u."isActive"
          AND (u."id" = $1 OR ($2::text IS NOT NULL AND sfl.family_id = $2))
        ORDER BY sc."grade" DESC NULLS LAST, u."name" ASC`,
      [userId, linkRow?.family_id ?? null]
    );

    return {
      activeStudentId: userId,
      parentPhone: profileRow?.parentPhone ?? null,
      siblings: rows.map((row) => ({
        id: row.id,
        email: row.email,
        name:
          row.firstName && row.lastName
            ? `${row.firstName} ${row.lastName}`
            : row.name,
        firstName: row.firstName,
        lastName: row.lastName,
        grade: row.grade,
        section: row.section,
        className: row.className,
        schoolName: row.schoolName,
        avatarUrl: row.avatarUrl,
        isOnboarded: row.isOnboarded,
        isCurrent: row.id === userId,
      })),
    };
  }

  async linkSibling(
    currentUserId: string,
    input: { email: string; password: string }
  ) {
    const email = normalizeEmail(input.email);
    const target = await this.db.queryOne<UserRow>(
      `SELECT ${USER_COLUMNS} FROM "User" WHERE "email" = $1`,
      [email]
    );
    if (!target || target.role !== "STUDENT") {
      this.fail("Invalid student email or password", 401);
    }

    const passwordOk = await bcrypt.compare(input.password, target.passwordHash);
    if (!passwordOk) {
      this.fail("Invalid student email or password", 401);
    }
    if (!target.emailVerifiedAt || target.isActive === false) {
      this.fail("Account not active. Contact your school.", 403);
    }
    if (target.schoolActive === false) {
      this.fail("This organisation has been deactivated. Contact the platform administrator.", 403);
    }
    if (target.id === currentUserId) {
      this.fail("This child is already signed in.", 400);
    }

    await this.db.tx(async (client) => {
      const [curLink, targetLink, curProfile, targetProfile] = await Promise.all([
        clientQuery<{ family_id: string }>(
          client,
          `SELECT family_id FROM student_family_links WHERE student_id = $1`,
          [currentUserId]
        ),
        clientQuery<{ family_id: string }>(
          client,
          `SELECT family_id FROM student_family_links WHERE student_id = $1`,
          [target.id]
        ),
        clientQuery<{ parentPhone: string | null }>(
          client,
          `SELECT "parentPhone" FROM "StudentProfile" WHERE "userId" = $1`,
          [currentUserId]
        ),
        clientQuery<{ parentPhone: string | null }>(
          client,
          `SELECT "parentPhone" FROM "StudentProfile" WHERE "userId" = $1`,
          [target.id]
        ),
      ]);

      const curFamilyId = curLink.rows[0]?.family_id;
      const targetFamilyId = targetLink.rows[0]?.family_id;
      const familyId = curFamilyId ?? targetFamilyId ?? newId();

      if (targetFamilyId && targetFamilyId !== familyId) {
        await clientQuery(
          client,
          `UPDATE student_family_links SET family_id = $1 WHERE family_id = $2`,
          [familyId, targetFamilyId]
        );
      }

      const curPhone = curProfile.rows[0]?.parentPhone ?? null;
      const targetPhone = targetProfile.rows[0]?.parentPhone ?? curPhone;

      await clientQuery(
        client,
        `INSERT INTO student_family_links (id, family_id, student_id, parent_phone)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (student_id) DO UPDATE SET
           family_id = EXCLUDED.family_id,
           parent_phone = COALESCE(EXCLUDED.parent_phone, student_family_links.parent_phone)`,
        [newId(), familyId, currentUserId, curPhone]
      );
      await clientQuery(
        client,
        `INSERT INTO student_family_links (id, family_id, student_id, parent_phone)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (student_id) DO UPDATE SET
           family_id = EXCLUDED.family_id,
           parent_phone = COALESCE(EXCLUDED.parent_phone, student_family_links.parent_phone)`,
        [newId(), familyId, target.id, targetPhone]
      );
    });

    const [refreshToken, isOnboarded, siblingData] = await Promise.all([
      this.issueRefreshToken(target.id),
      this.isStudentOnboarded(target.id),
      this.listSiblings(target.id),
    ]);

    return {
      accessToken: this.issueAccessToken(target),
      refreshToken,
      user: { id: target.id, email: target.email },
      isOnboarded,
      siblings: siblingData.siblings,
    };
  }

  async switchSibling(
    currentUserId: string,
    input: { studentId: string; refreshToken?: string }
  ) {
    if (input.studentId !== currentUserId) {
      const shared = await this.db.queryOne<{ family_id: string }>(
        `SELECT a.family_id
           FROM student_family_links a
           JOIN student_family_links b ON b.family_id = a.family_id
          WHERE a.student_id = $1 AND b.student_id = $2`,
        [currentUserId, input.studentId]
      );
      if (!shared) {
        this.fail("Selected child is not linked to this account.", 403);
      }
    }

    const target = await this.db.queryOne<UserRow>(
      `SELECT ${USER_COLUMNS} FROM "User" WHERE "id" = $1`,
      [input.studentId]
    );
    if (!target || target.role !== "STUDENT" || !target.emailVerifiedAt || target.isActive === false) {
      this.fail("Child account is not active. Contact your school.", 403);
    }
    if (target.schoolActive === false) {
      this.fail("This organisation has been deactivated. Contact the platform administrator.", 403);
    }

    if (input.refreshToken && input.studentId !== currentUserId) {
      await this.db.query(
        `UPDATE "RefreshToken"
            SET "revokedAt" = ${SQL_NOW_UTC}
          WHERE "tokenHash" = $1 AND "userId" = $2 AND "revokedAt" IS NULL`,
        [hashRefreshToken(input.refreshToken), currentUserId]
      );
    }

    const [refreshToken, isOnboarded, siblingData] = await Promise.all([
      this.issueRefreshToken(target.id),
      this.isStudentOnboarded(target.id),
      this.listSiblings(target.id),
    ]);

    return {
      accessToken: this.issueAccessToken(target),
      refreshToken,
      user: { id: target.id, email: target.email },
      isOnboarded,
      siblings: siblingData.siblings,
    };
  }

  async unlinkSibling(currentUserId: string, targetStudentId: string) {
    if (targetStudentId === currentUserId) {
      this.fail("Switch to another child before removing this account.", 400);
    }
    const shared = await this.db.queryOne<{ family_id: string }>(
      `SELECT a.family_id
         FROM student_family_links a
         JOIN student_family_links b ON b.family_id = a.family_id
        WHERE a.student_id = $1 AND b.student_id = $2`,
      [currentUserId, targetStudentId]
    );
    if (!shared) {
      this.fail("Child is not linked to this account.", 404);
    }
    await this.db.query(
      `DELETE FROM student_family_links WHERE student_id = $1 AND family_id = $2`,
      [targetStudentId, shared.family_id]
    );
    return this.listSiblings(currentUserId);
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
