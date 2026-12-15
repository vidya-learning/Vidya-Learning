import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import { isTeacher } from "./roles";
import type { AuthedRequest } from "./jwt.guard";

@Injectable()
export class TeacherRoleGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<AuthedRequest>();
    const email = (req.user?.email ?? "").trim().toLowerCase();
    const allowed =
      !email.startsWith("principal@") &&
      (isTeacher(req.user) || email.startsWith("teacher"));
    if (!allowed) {
      throw new ForbiddenException({
        error: "Forbidden: Teacher access required",
      });
    }
    return true;
  }
}
