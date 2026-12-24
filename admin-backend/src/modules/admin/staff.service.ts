import { HttpException, Inject, Injectable } from "@nestjs/common";
import bcrypt from "bcrypt";
import { newId } from "../../common/ids";
import { DbService, SQL_NOW_UTC } from "../../db/db.service";
import { AdminAuthService } from "./admin-auth.service";
import { isStaffRole } from "./staff-role.guard";
import {
  createStudentSchema, createTeacherSchema,
  type BulkCreateAccountsInput, type CreateStudentInput, type CreateTeacherInput,
  type UpdateStaffProfileInput,
} from "./dto/staff.schemas";
import { isPasswordReused } from "../../common/password-policy";
import { MailerService } from "../../mailer/mailer.service";
import { createHash, randomInt } from "node:crypto";

type Staff = {
  id: string; role: string; email: string; passwordHash: string;
  emailVerifiedAt: Date | null; schoolId: string | null;
  schoolName: string | null; district: string | null; schoolCode: string | null;
  orgDomain: string | null; schoolActive: boolean | null;
};

const RESERVED_USERNAME_KEYWORDS = ["principal", "admin"];
const hasReservedKeyword = (value: string) => {
  const compact = value.toLowerCase().replace(/[^a-z0-9]/g, "");
  return RESERVED_USERNAME_KEYWORDS.some((k) => compact.includes(k.replace(/[^a-z0-9]/g, "")));
};

@Injectable()
export class StaffService {
  constructor(
    @Inject(DbService) private readonly db: DbService,
    @Inject(AdminAuthService) private readonly auth: AdminAuthService,
    @Inject(MailerService) private readonly mailer?: MailerService,
  ) {}

  private fail(message: string, status: number): never {
    throw new HttpException({ error: message }, status);
  }

  private async staff(userId: string): Promise<Staff> {
    const user = await this.db.queryOne<Staff>(
      `SELECT u."id", u."role", u."email", u."passwordHash", u."emailVerifiedAt",
              p."schoolId", s."name" AS "schoolName", s."district", s."udiseCode" AS "schoolCode",
              s."orgDomain" AS "orgDomain", s."isActive" AS "schoolActive"
         FROM "User" u LEFT JOIN "AdminProfile" p ON p."userId" = u."id"
         LEFT JOIN "School" s ON s."id" = p."schoolId" WHERE u."id" = $1`, [userId],
    );
    if (!user || !isStaffRole(user.role) || !user.emailVerifiedAt) {
      this.fail("Active staff account required", 403);
    }
    if (user.schoolActive === false) {
      this.fail("This organisation is deactivated. Contact the platform administrator.", 403);
    }
    return user;
  }

  private conflict(error: unknown): never {
    if ((error as { code?: string }).code === "23505") {
      this.fail("An account with this email/username already exists in this organisation.", 409);
    }
    throw error;
  }

  private buildOrgEmail(localPart: string, orgDomain: string): string {
    const local = (localPart || "").trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9._-]{1,30}$/.test(local)) {
      this.fail("Username must be 2-31 chars (letters/numbers, dot, underscore, hyphen) and start with a letter/number.", 400);
    }
    if (hasReservedKeyword(local)) {
      this.fail("Username cannot include reserved words like admin or principal.", 400);
    }
    return `${local}@${orgDomain.toLowerCase()}`;
  }

  private async provisionVerification(userId: string, email: string) {
    if (!this.mailer) return;
    const otp = String(randomInt(100000, 1000000));
    await this.db.query(
      `UPDATE "User" SET "emailOtpHash"=$2, "emailOtpExpiresAt"=$3::timestamp,
       "emailOtpPurpose"='VERIFY_EMAIL' WHERE "id"=$1`,
      [userId, createHash("sha256").update(otp).digest("hex"), new Date(Date.now() + 10 * 60_000)]
    );
    await this.mailer.sendOtpEmail({ to: email, otp, purpose: "VERIFY_EMAIL" });
  }

  async createStudent(actorId: string, input: CreateStudentInput) {
    return this.createAccount(actorId, input, "STUDENT");
  }

  async createTeacher(actorId: string, input: CreateTeacherInput) {
    return this.createAccount(actorId, input, "TEACHER");
  }

  async bulkCreate(actorId: string, input: BulkCreateAccountsInput) {
    const results: { row: number; success: boolean; user?: { id: string; name: string; email: string; role: "STUDENT" | "TEACHER"; schoolId: string }; error?: string }[] = [];
    const schema = input.role === "STUDENT" ? createStudentSchema : createTeacherSchema;
    for (const [index, raw] of input.accounts.entries()) {
      const parsed = schema.safeParse(raw);
      if (!parsed.success) {
        results.push({ row: index + 2, success: false, error: parsed.error.issues.map(issue => `${issue.path.join(".")}: ${issue.message}`).join("; ") });
        continue;
      }
      try {
        const created = input.role === "STUDENT"
          ? await this.createStudent(actorId, parsed.data as CreateStudentInput)
          : await this.createTeacher(actorId, parsed.data as CreateTeacherInput);
        results.push({ row: index + 2, success: true, user: created.user });
      } catch (error) {
        const response = error instanceof HttpException ? error.getResponse() : null;
        const message = typeof response === "object" && response && "error" in response
          ? String(response.error)
          : error instanceof Error ? error.message : "Could not create account";
        results.push({ row: index + 2, success: false, error: message });
      }
    }
    const createdCount = results.filter(result => result.success).length;
    return { total: results.length, createdCount, failedCount: results.length - createdCount, results };
  }

  private async createAccount(
    actorId: string, input: CreateStudentInput | CreateTeacherInput, role: "STUDENT" | "TEACHER",
  ) {
    const actor = await this.staff(actorId);
    if (role === "TEACHER" && actor.role === "TEACHER") {
      this.fail("Only a principal or administrator can create teachers.", 403);
    }
    if (!actor.schoolId || !actor.schoolName) this.fail("Your account must be linked to a school.", 403);
    if (!actor.orgDomain) this.fail("This organisation does not have an organisation domain configured. Contact support.", 400);
    const email = this.buildOrgEmail(input.username, actor.orgDomain);
    const id = newId();
    const passwordHash = await bcrypt.hash(input.password, 10);
    try {
      await this.db.tx(async client => {
        let classId: string | null = null;
        if ("grade" in input) {
          const result = await client.query<{ id: string }>(
            `SELECT "id" FROM "SchoolClass" WHERE "grade" = $1 ORDER BY "id" LIMIT 1`, [input.grade],
          );
          classId = result.rows[0]?.id ?? null;
          if (!classId) this.fail("The selected class has not been configured.", 400);
          if (actor.role === "TEACHER") {
            const assignment = await client.query(
              `SELECT id FROM faculty_assignments WHERE teacher_id=$1 AND school_id=$2 AND class_id=$3 LIMIT 1`,
              [actorId, actor.schoolId, classId],
            );
            if (!assignment.rows.length) this.fail("You can create students only in your assigned classes.", 403);
          }
        }
        await client.query(
           `INSERT INTO "User" ("id", "email", "name", "role", "passwordHash", "createdByUserId")
            VALUES ($1, $2, $3, $4::"UserRole", $5, $6)`,
          [id, email, input.name, role, passwordHash, actorId],
        );
        if ("grade" in input) {
          const [firstName, ...rest] = input.name.split(/\s+/);
          await client.query(
            `INSERT INTO "StudentProfile"
             ("id", "userId", "schoolId", "schoolName", "schoolCode", "district", "activeClassId",
              "firstName", "lastName", "grade", "section", "medium", "parentPhone", "updatedAt")
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,${SQL_NOW_UTC})`,
            [newId(), id, actor.schoolId, actor.schoolName, actor.schoolCode, actor.district,
              classId, firstName, rest.join(" "), String(input.grade), input.section, input.medium, input.parentPhone || null],
          );
        } else {
          await client.query(
            `INSERT INTO "AdminProfile" ("id","userId","schoolId","designation","phone","updatedAt")
             VALUES ($1,$2,$3,$4,$5,${SQL_NOW_UTC})`,
            [newId(), id, actor.schoolId, input.designation, input.phone || null],
          );
        }
      });
    } catch (error) { this.conflict(error); }
    await this.provisionVerification(id, email);
    // Provisioning must never replace the creator's session with the new user's.
    return { user: { id, email, name: input.name, role, schoolId: actor.schoolId, createdByUserId: actorId } };
  }

  async updateProfile(userId: string, input: UpdateStaffProfileInput) {
    const user = await this.staff(userId);
    const email = input.email.trim().toLowerCase();
    if (email !== user.email || input.newPassword) {
      if (!input.currentPassword || !await bcrypt.compare(input.currentPassword, user.passwordHash)) {
        this.fail("Your current password is required to change email or password.", 400);
      }
    }
    const passwordHash = input.newPassword ? await bcrypt.hash(input.newPassword, 10) : null;
    if (input.newPassword) {
      const history = typeof (this.db as { query?: unknown }).query === "function"
        ? await this.db.query<{ passwordHash: string }>(
        `SELECT "passwordHash" FROM "PasswordHistory" WHERE "userId"=$1 ORDER BY "createdAt" DESC LIMIT 5`, [userId]
        )
        : { rows: [] as { passwordHash: string }[] };
      if (await isPasswordReused(input.newPassword, [user.passwordHash, ...history.rows.map(row => row.passwordHash)])) {
        this.fail("Choose a password you have not used recently.", 400);
      }
    }
    try {
      await this.db.tx(async client => {
        await client.query(
          `UPDATE "User" SET "name"=$2, "email"=$3, "passwordHash"=COALESCE($4,"passwordHash") WHERE "id"=$1`,
          [userId, input.name, email, passwordHash],
        );
        await client.query(
          `INSERT INTO "AdminProfile" ("id","userId","designation","phone","updatedAt")
           VALUES ($1,$2,$3,$4,${SQL_NOW_UTC})
           ON CONFLICT ("userId") DO UPDATE SET "designation"=EXCLUDED."designation",
             "phone"=EXCLUDED."phone", "updatedAt"=EXCLUDED."updatedAt"`,
          [newId(), userId, input.designation, input.phone || null],
        );
        if (passwordHash) {
          await client.query(`UPDATE "RefreshToken" SET "revokedAt"=${SQL_NOW_UTC}
            WHERE "userId"=$1 AND "revokedAt" IS NULL`, [userId]);
          await client.query(
            `INSERT INTO "PasswordHistory" ("id","userId","passwordHash") VALUES ($1,$2,$3)`,
            [newId(), userId, passwordHash]
          );
        }
      });
    } catch (error) { this.conflict(error); }
    return { ...await this.auth.me(userId), requiresLogin: Boolean(passwordHash) };
  }
}
