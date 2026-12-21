import { join } from "node:path";
import type { Options } from "@grpc/proto-loader";

export const STUDENT_PROTO_PACKAGE = "vidya.student.v1";
export const ADMIN_PROTO_PACKAGE = "vidya.admin.v1";
export const STUDENT_PROGRESS_SERVICE = "ProgressService";
export const ADMIN_CONTENT_SERVICE = "ContentService";

/**
 * proto-loader options shared by servers and clients. Field names are exposed
 * in camelCase so handlers can return plain Nest/JS objects.
 */
export const grpcLoaderOptions: Options = {
  keepCase: false,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true,
};

const backendRoot = (): string => join(__dirname, "..", "..");

export const studentProtoPath = (): string =>
  join(backendRoot(), "proto", "student.proto");

export const adminProtoPath = (): string =>
  join(backendRoot(), "proto", "admin.proto");

export const studentGrpcPort = (): number =>
  Number(process.env.STUDENT_GRPC_PORT ?? 50051);

export const adminGrpcPort = (): number =>
  Number(process.env.ADMIN_GRPC_PORT ?? 50052);

export const studentGrpcUrl = (): string =>
  process.env.STUDENT_GRPC_URL ?? `127.0.0.1:${studentGrpcPort()}`;

export const adminGrpcUrl = (): string =>
  process.env.ADMIN_GRPC_URL ?? `127.0.0.1:${adminGrpcPort()}`;

export type GrpcMode = "auto" | "grpc" | "db";

function parseMode(raw: string | undefined): GrpcMode {
  const value = (raw ?? "").trim().toLowerCase();
  if (value === "grpc" || value === "db" || value === "auto") return value;
  return "auto";
}

/**
 * - `auto` (default): call the peer service over gRPC, fall back to the shared
 *   database when it is unavailable.
 * - `grpc`: require gRPC and fail with 503 when the peer is down.
 * - `db`: skip gRPC and read the shared database directly.
 */
export const contentGrpcMode = (): GrpcMode =>
  parseMode(process.env.CONTENT_GRPC_MODE);

export const progressGrpcMode = (): GrpcMode =>
  parseMode(process.env.PROGRESS_GRPC_MODE);

export const grpcDeadlineMs = (mode: GrpcMode): number =>
  mode === "grpc" ? 3000 : 800;
