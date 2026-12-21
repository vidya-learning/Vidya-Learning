import * as grpc from "@grpc/grpc-js";
import * as protoLoader from "@grpc/proto-loader";
import { grpcLoaderOptions } from "./grpc.config";

/** Loads a unary service client constructor from a proto package path. */
export function loadGrpcService(
  protoPath: string,
  packageName: string,
  serviceName: string,
): grpc.ServiceClientConstructor {
  const definition = protoLoader.loadSync(protoPath, grpcLoaderOptions);
  const loaded = grpc.loadPackageDefinition(definition) as Record<string, unknown>;
  const pkg = packageName
    .split(".")
    .reduce<unknown>(
      (acc, part) =>
        acc && typeof acc === "object"
          ? (acc as Record<string, unknown>)[part]
          : undefined,
      loaded,
    );
  const ctor =
    pkg && typeof pkg === "object"
      ? (pkg as Record<string, unknown>)[serviceName]
      : undefined;
  if (typeof ctor !== "function") {
    throw new Error(
      `gRPC service ${packageName}.${serviceName} not found in ${protoPath}`,
    );
  }
  return ctor as grpc.ServiceClientConstructor;
}
