import "reflect-metadata";
import { Transport, type MicroserviceOptions } from "@nestjs/microservices";
import { AppModule } from "./app.module";
import { createApiApp, listenOn } from "./bootstrap";
import { loadRootEnv } from "./config/env";
import {
  ADMIN_PROTO_PACKAGE,
  STUDENT_PROTO_PACKAGE,
  adminGrpcPort,
  adminProtoPath,
  grpcLoaderOptions,
  studentGrpcPort,
  studentProtoPath,
} from "./grpc/grpc.config";

loadRootEnv();

/**
 * Legacy combined entry point (single process, single REST port). Kept for
 * local smoke scripts that expect everything on port 4000; the split APIs are
 * `main.student.ts` and `main.admin.ts`.
 */
async function bootstrap() {
  const app = await createApiApp({
    module: AppModule,
    surface: "combined",
    docsTitle: "Vidya API (combined)",
    docsDescription:
      "Legacy combined API containing both student and admin routes. Production " +
      "deployments run the student API (main.student) and admin API (main.admin) " +
      "as separate services.",
  });

  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.GRPC,
    options: {
      package: STUDENT_PROTO_PACKAGE,
      protoPath: studentProtoPath(),
      url: `0.0.0.0:${studentGrpcPort()}`,
      loader: grpcLoaderOptions,
    },
  });
  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.GRPC,
    options: {
      package: ADMIN_PROTO_PACKAGE,
      protoPath: adminProtoPath(),
      url: `0.0.0.0:${adminGrpcPort()}`,
      loader: grpcLoaderOptions,
    },
  });

  await app.startAllMicroservices();
  const port = Number(process.env.PORT ?? 4000);
  await listenOn(app, port);
  console.log(
    `Combined API ready: REST :${port}, gRPC student :${studentGrpcPort()}, admin :${adminGrpcPort()}`,
  );
}

bootstrap().catch((err) => {
  console.error(err);
  process.exit(1);
});
