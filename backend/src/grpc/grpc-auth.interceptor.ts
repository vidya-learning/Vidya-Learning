import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
} from "@nestjs/common";
import { RpcException } from "@nestjs/microservices";
import * as grpc from "@grpc/grpc-js";
import { type Observable } from "rxjs";

const BEARER_PREFIX = /^Bearer\s+/i;

/**
 * Optional shared-secret gate for internal gRPC calls. When
 * `GRPC_SERVICE_TOKEN` is set, callers must send `authorization: Bearer <token>`
 * (or `x-internal-token`) in gRPC metadata. When unset (local dev), calls are
 * accepted without credentials — keep gRPC ports on a private network.
 */
@Injectable()
export class GrpcServiceAuthInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const expected = process.env.GRPC_SERVICE_TOKEN?.trim();
    if (!expected || context.getType() !== "rpc") return next.handle();

    const metadata = context.switchToRpc().getContext<grpc.Metadata>();
    const authHeader = metadata?.get("authorization")?.[0]?.toString() ?? "";
    const internalHeader = metadata?.get("x-internal-token")?.[0]?.toString() ?? "";
    const supplied = authHeader
      ? authHeader.replace(BEARER_PREFIX, "").trim()
      : internalHeader.trim();

    if (supplied !== expected) {
      throw new RpcException({
        code: grpc.status.UNAUTHENTICATED,
        message: "Invalid service credential",
      });
    }
    return next.handle();
  }
}
