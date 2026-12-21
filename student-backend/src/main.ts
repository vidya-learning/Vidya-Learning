import "reflect-metadata";
import { Transport, type MicroserviceOptions } from "@nestjs/microservices";
import { AppStudentModule } from "./app.student.module";
import { createApiApp, listenOn } from "./bootstrap";
import { loadRootEnv } from "./config/env";
import {
  STUDENT_PROTO_PACKAGE,
  grpcLoaderOptions,
  studentGrpcPort,
  studentProtoPath,
} from "./grpc/grpc.config";

loadRootEnv();

async function bootstrap() {
  const port = Number(process.env.STUDENT_API_PORT ?? process.env.PORT ?? 4000);
  const grpcPort = studentGrpcPort();

  const app = await createApiApp({
    module: AppStudentModule,
    surface: "student",
    docsTitle: "Vidya Student API",
    docsDescription:
      "Student-facing API: auth, profile, curriculum, learning, activities/tasks " +
      "(read/submit), results (read), announcements (read), attendance (self), " +
      "notifications, support and study materials. Reads published admin content " +
      "over the internal gRPC ContentService.",
    docsServerUrl: `http://localhost:${port}`,
  });

  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.GRPC,
    options: {
      package: STUDENT_PROTO_PACKAGE,
      protoPath: studentProtoPath(),
      url: `0.0.0.0:${grpcPort}`,
      loader: grpcLoaderOptions,
    },
  });

  await app.startAllMicroservices();
  await listenOn(app, port);
  console.log(`Student API ready: REST :${port}, gRPC :${grpcPort}`);
}

bootstrap().catch((err) => {
  console.error(err);
  process.exit(1);
});
