import { HttpException, Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import bcrypt from "bcrypt";
import { ManagementService } from "../management/management.service";
import { randomBytes, createHash } from "node:crypto";
import { newId } from "../../common/ids";
import { DbService, SQL_NOW_UTC } from "../../db/db.service";
import { hashRefreshToken } from "../auth/auth.service";
import { refreshTokenTtlMs, signAccessToken } from "../auth/jwt";
import type { UserRole } from "../auth/roles";
import { isStaffRole } from "./staff-role.guard";
import type {
  AdminLoginBody,
  AdminSignupBody,
} from "./dto/admin-auth.schemas";

const normalizeEmail = (email: string) => email.trim().toLowerCase();
const BCRYPT_ROUNDS = 10;

type AdminUserRow = {
  id: string;
  email: string;
  name: string;
  role: string;
  passwordHash: string;
  emailVerifiedAt: Date | null;
  isActive: boolean;
  tokenVersion: number;
  schoolActive?: boolean | null;
};

type AdminUserWithSchoolRow = Omit<AdminUserRow, "passwordHash"> & {
  designation: string | null;
  phone: string | null;
  avatarUrl: string | null;
  schoolId: string | null;
  schoolActive: boolean | null;
  orgDomain: string | null;
  schoolName: string | null;
  schoolCode: string | null;
  district: string | null;
  mandal: string | null;
  address: string | null;
};

const USER_COLUMNS = `"id", "email", "name", "role", "passwordHash", "emailVerifiedAt", "isActive", "tokenVersion",
  (SELECT s."isActive" FROM "AdminProfile" ap JOIN "School" s ON s."id"=ap."schoolId" WHERE ap."userId"="User"."id") AS "schoolActive"`;

const ADMIN_USER_SELECT = `
  SELECT u."id", u."email", u."name", u."role", u."emailVerifiedAt", u."isActive", u."tokenVersion",
         p."designation", p."phone", p."avatarUrl",
         s."id" AS "schoolId", s."name" AS "schoolName",
          s."udiseCode" AS "schoolCode", s."district", s."mandal", s."address",
          s."orgDomain" AS "orgDomain",
          s."isActive" AS "schoolActive"
    FROM "User" u
    LEFT JOIN "AdminProfile" p ON p."userId" = u."id"
    LEFT JOIN "School" s ON s."id" = p."schoolId"
`;

const generateSchoolCode = (): string =>
  `VIDYA-${randomBytes(3).toString("hex").toUpperCase()}`;

/**
 * Admin / Principal auth:
 * - signup creates the organisation (School) + first ADMIN account
 * - login / refresh / logout / me
 *
 * Tokens are the same JWT access + rotating refresh pair used by students,
 * but the token role is ADMIN (or SUPER_ADMIN for provisioned accounts).
 */
@Injectable()
export class AdminAuthService {
  constructor(
    @Inject(DbService) private readonly db: DbService,
    @Inject(ConfigService) private readonly config: ConfigService,
    @Inject(ManagementService) private readonly management: ManagementService
  ) {}

  private fail(message: string, statusCode: number): never {
    throw new HttpException({ error: message }, statusCode);
  }

  private issueAccessToken(user: { id: string; email: string; role: string; tokenVersion: number }): string {
    return signAccessToken(
      {
        sub: user.id,
        email: user.email,
        role: user.role as UserRole,
        tokenVersion: user.tokenVersion,
      },
      this.config
    );
  }

  private async issueRefreshToken(userId: string): Promise<string> {
    const token = randomBytes(48).toString("base64url");
    const expiresAt = new Date(Date.now() + refreshTokenTtlMs(this.config));
    await this.db.query(
      `INSERT INTO "RefreshToken" ("id", "userId", "tokenHash", "expiresAt")
       VALUES ($1, $2, $3, $4::timestamp)`,
      [newId(), userId, hashRefreshToken(token), expiresAt]
    );
    return token;
  }

  private toUserDto(user: AdminUserWithSchoolRow) {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      designation: user.designation,
      phone: user.phone,
      avatarUrl: user.avatarUrl ?? "",
      school: user.schoolId
        ? {
            id: user.schoolId,
            name: user.schoolName,
            udiseCode: user.schoolCode,
            orgDomain: user.orgDomain,
            district: user.district,
            mandal: user.mandal,
            address: user.address,
            isActive: user.schoolActive ?? true,
          }
        : null,
    };
  }

  private async findAdminUserById(id: string): Promise<AdminUserWithSchoolRow | null> {
    return this.db.queryOne<AdminUserWithSchoolRow>(
      `${ADMIN_USER_SELECT} WHERE u."id" = $1`,
      [id]
    );
  }

  /** Creates the School + ADMIN user + AdminProfile in one transaction. */
  async signup(input: AdminSignupBody) {
    if (!(await this.management.settings())?.organisationSignupEnabled) {
      this.fail("Organisation signup is disabled. Contact the platform administrator.", 403);
    }
    const email = normalizeEmail(input.email);

    const existingUser = await this.db.queryOne<{ id: string }>(
      `SELECT "id" FROM "User" WHERE "email" = $1`,
      [email]
    );
    if (existingUser) {
      this.fail("An account with this email already exists. Please sign in.", 409);
    }

    const schoolCode = input.schoolCode?.trim() || generateSchoolCode();
    const existingSchool = await this.db.queryOne<{ id: string }>(
      `SELECT "id" FROM "School" WHERE LOWER("udiseCode") = LOWER($1)`,
      [schoolCode]
    );
    if (existingSchool) {
      this.fail("This school code is already registered. Please sign in instead.", 409);
    }

    const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
    const schoolId = newId();
    const userId = newId();
    const profileId = newId();
    const designation = input.designation?.trim() || "Principal";

    try {
      await this.db.tx(async (client) => {
        await client.query(
          `INSERT INTO "School"
           ("id", "orgCode", "name", "udiseCode", "district", "mandal", "address",
            "createdAt", "updatedAt")
         VALUES (
           $1,
           (SELECT 'ORG' || LPAD((COALESCE(MAX((regexp_match("orgCode", '^ORG([0-9]+)$'))[1]::int), 0) + 1)::text, 6, '0') FROM "School"),
           $2, $3, $4, $5, $6,
           (NOW() AT TIME ZONE 'UTC'), (NOW() AT TIME ZONE 'UTC')
         )`,
          [
            schoolId,
            input.schoolName.trim(),
            schoolCode,
            input.district.trim(),
            input.mandal?.trim() || null,
            input.address?.trim() || null,
          ]
        );

        await client.query(
          `INSERT INTO "User"
           ("id", "email", "name", "role", "passwordHash", "emailVerifiedAt")
         VALUES ($1, $2, $3, 'ADMIN'::"UserRole", $4, (NOW() AT TIME ZONE 'UTC'))`,
          [userId, email, input.name.trim(), passwordHash]
        );

        await client.query(
          `INSERT INTO "AdminProfile"
           ("id", "userId", "schoolId", "designation", "phone",
            "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, $5,
                 (NOW() AT TIME ZONE 'UTC'), (NOW() AT TIME ZONE 'UTC'))`,
          [profileId, userId, schoolId, designation, input.phone?.trim() || null]
        );
      });
    } catch (error) {
      // The preflight checks are advisory; unique constraints arbitrate races.
      const conflict = error as { code?: string; constraint?: string };
      if (conflict.code === "23505") {
        if (conflict.constraint === "User_email_key") {
          this.fail("An account with this email already exists. Please sign in.", 409);
        }
        if (
          conflict.constraint === "School_udiseCode_key" ||
          conflict.constraint === "School_udiseCode_lower_key"
        ) {
          this.fail("This school code is already registered. Please sign in instead.", 409);
        }
      }
      throw error;
    }

    const user = await this.findAdminUserById(userId);
    if (!user) this.fail("Could not create the admin account.", 500);

    const refreshToken = await this.issueRefreshToken(user.id);
    return {
      accessToken: this.issueAccessToken(user),
      refreshToken,
      user: this.toUserDto(user),
    };
  }

  async login(input: AdminLoginBody) {
    const email = normalizeEmail(input.email);
    const user = await this.db.queryOne<AdminUserRow>(
      `SELECT ${USER_COLUMNS} FROM "User" WHERE "email" = $1`,
      [email]
    );

    if (!user || !isStaffRole(user.role)) {
      this.fail("Invalid email or password", 401);
    }

    const passwordOk = await bcrypt.compare(input.password, user.passwordHash);
    if (!passwordOk) {
      this.fail("Invalid email or password", 401);
    }

    if (!user.emailVerifiedAt || user.isActive === false) {
      this.fail("Account not active. Contact your organisation administrator.", 403);
    }
    if (user.schoolActive === false) {
      this.fail("This organisation has been deactivated. Contact the platform administrator.", 403);
    }

    const full = await this.findAdminUserById(user.id);
    if (!full) this.fail("Invalid email or password", 401);

    const refreshToken = await this.issueRefreshToken(user.id);
    return {
      accessToken: this.issueAccessToken(user),
      refreshToken,
      user: this.toUserDto(full),
    };
  }

  async verifyEmail(input: { email: string; otp: string }) {
    const email = normalizeEmail(input.email);
    const result = await this.db.queryOne<{ id: string }>(
      `UPDATE "User" SET "emailVerifiedAt"=${SQL_NOW_UTC}, "emailOtpHash"=NULL,
       "emailOtpExpiresAt"=NULL, "emailOtpPurpose"=NULL
       WHERE "email"=$1 AND "role" IN ('ADMIN','TEACHER')
       AND "emailOtpPurpose"='VERIFY_EMAIL' AND "emailOtpHash"=$2
       AND "emailOtpExpiresAt">${SQL_NOW_UTC} RETURNING "id"`,
      [email, createHash("sha256").update(input.otp).digest("hex")]
    );
    if (!result) this.fail("Invalid or expired verification code", 400);
    return { success: true, message: "Email verified successfully." };
  }

  /** Rotate a refresh token and re-issue an admin access token. */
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

    const user = await this.db.queryOne<AdminUserRow>(
      `SELECT ${USER_COLUMNS} FROM "User" WHERE "id" = $1`,
      [claimed.userId]
    );
    if (!user || !isStaffRole(user.role) || !user.emailVerifiedAt || user.isActive === false || user.schoolActive === false) {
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
    const user = await this.findAdminUserById(userId);
    if (!user || !isStaffRole(user.role) || !user.emailVerifiedAt) {
      this.fail("Unauthorized", 401);
    }
    return { user: this.toUserDto(user) };
  }
}
