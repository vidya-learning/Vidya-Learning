import "reflect-metadata";
import { Transport, type MicroserviceOptions } from "@nestjs/microservices";
import { AppAdminModule } from "./app.admin.module";
import { createApiApp, listenOn } from "./bootstrap";
import { loadRootEnv } from "./config/env";
import {
  ADMIN_PROTO_PACKAGE,
  adminGrpcPort,
  adminProtoPath,
  grpcLoaderOptions,
} from "./grpc/grpc.config";

loadRootEnv();

async function bootstrap() {
  const port = Number(process.env.ADMIN_API_PORT ?? 4100);
  const grpcPort = adminGrpcPort();

  const app = await createApiApp({
    module: AppAdminModule,
    surface: "admin",
    docsTitle: "Vidya Admin API",
    docsDescription:
      "Staff/admin API: principal and faculty auth, student/teacher onboarding, " +
      "management (accounts, assignments, settings, security events), super-admin " +
      "organisations, attendance, activities/tasks, results, announcements and " +
      "study materials. Reads class progress over the internal gRPC ProgressService.",
    docsServerUrl: `http://localhost:${port}`,
  });

  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.GRPC,
    options: {
      package: ADMIN_PROTO_PACKAGE,
      protoPath: adminProtoPath(),
      url: `0.0.0.0:${grpcPort}`,
      loader: grpcLoaderOptions,
    },
  });

  await app.startAllMicroservices();
  await listenOn(app, port);
  console.log(`Admin API ready: REST :${port}, gRPC :${grpcPort}`);
}

bootstrap().catch((err) => {
  console.error(err);
  process.exit(1);
});
