import * as grpc from "@grpc/grpc-js";

export const SERVICE_AUTH_METADATA_KEY = "authorization";

/** Adds the shared service credential to outgoing gRPC metadata when configured. */
export function serviceAuthMetadata(): grpc.Metadata {
  const metadata = new grpc.Metadata();
  const token = process.env.GRPC_SERVICE_TOKEN?.trim();
  if (token) metadata.set(SERVICE_AUTH_METADATA_KEY, `Bearer ${token}`);
  return metadata;
}

export const grpcCallOptions = (deadlineMs: number): grpc.CallOptions => ({
  deadline: new Date(Date.now() + deadlineMs),
});
