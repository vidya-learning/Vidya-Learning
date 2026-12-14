import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from "@nestjs/common";
import type { AuthedRequest } from "../auth/jwt.guard";

export const isStaffRole = (role?: string) =>
  role === "ADMIN" || role === "SUPER_ADMIN" || role === "TEACHER";

@Injectable()
export class StaffRoleGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<AuthedRequest>();
    if (!isStaffRole(req.user?.role)) {
      throw new ForbiddenException({ error: "Staff access required" });
    }
    return true;
  }
}
