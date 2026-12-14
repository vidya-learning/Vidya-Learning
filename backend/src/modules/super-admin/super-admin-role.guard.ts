import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import type { AuthedRequest } from "../auth/jwt.guard";
import { SUPER_ADMIN_SUBJECT } from "./super-admin.config";

/**
 * RBAC gate for the platform console. Must run **after** `JwtAuthGuard`.
 * School admins (`ADMIN`), faculty (`TEACHER`) and students (`STUDENT`) all
 * get **403**: the super admin surface is deliberately isolated.
 */
@Injectable()
export class SuperAdminRoleGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<AuthedRequest>();
    if (
      req.user?.role !== "SUPER_ADMIN" ||
      req.user.sub !== SUPER_ADMIN_SUBJECT
    ) {
      throw new ForbiddenException({
        error: "Forbidden: Super Admin access required",
      });
    }
    return true;
  }
}
