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
    if (!isTeacher(req.user)) {
      throw new ForbiddenException({
        error: "Forbidden: Teacher access required",
      });
    }
    return true;
  }
}
