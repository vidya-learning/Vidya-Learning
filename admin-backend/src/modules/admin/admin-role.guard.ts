import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import { isAdmin } from "../auth/roles";
import type { AuthedRequest } from "../auth/jwt.guard";

/**
 * RBAC gate for admin-only routes. Must be used **after** `JwtAuthGuard`,
 * e.g. `@UseGuards(JwtAuthGuard, AdminRoleGuard)`. Student tokens get **403**.
 */
@Injectable()
export class AdminRoleGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<AuthedRequest>();
    if (!isAdmin(req.user)) {
      throw new ForbiddenException({
        error: "Forbidden: Admin access required",
      });
    }
    return true;
  }
}
