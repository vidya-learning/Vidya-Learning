import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import { isAdmin, isTeacher } from "./roles";
import type { AuthedRequest } from "./jwt.guard";

@Injectable()
export class StaffRoleGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<AuthedRequest>();
    if (!isAdmin(req.user) && !isTeacher(req.user)) {
      throw new ForbiddenException({
        error: "Forbidden: Staff access required",
      });
    }
    return true;
  }
}
