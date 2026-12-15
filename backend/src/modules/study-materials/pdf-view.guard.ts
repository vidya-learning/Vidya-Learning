import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Inject,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { AccessService } from "../management/access.service";
import type { FastifyRequest } from "fastify";
import { verifyAccessToken, type JwtPayload } from "../auth/jwt";
import { isStudent } from "../auth/roles";

export type PdfViewRequest = FastifyRequest & {
  user?: JwtPayload;
};

/**
 * PDF viewers cannot send Authorization headers on <iframe>/<embed> requests,
 * so this guard also accepts a short-lived student access token as `access_token`.
 */
@Injectable()
export class PdfViewGuard implements CanActivate {
  constructor(@Inject(ConfigService) private readonly config: ConfigService,
    @Inject(AccessService) private readonly access: AccessService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<PdfViewRequest>();
    const query = req.query as Record<string, unknown> | undefined;
    const bearer = req.headers.authorization?.startsWith("Bearer ")
      ? req.headers.authorization.slice("Bearer ".length).trim()
      : undefined;
    const queryToken =
      typeof query?.access_token === "string" ? query.access_token : undefined;
    const token = bearer || queryToken;

    if (token) {
      try {
        const payload = verifyAccessToken(token, this.config);
        if (isStudent(payload)) {
          await this.access.session(payload);
          req.user = payload;
          return true;
        }
      } catch {
        // invalid or expired token
      }
    }

    throw new UnauthorizedException({ error: "Unauthorized" });
  }
}
