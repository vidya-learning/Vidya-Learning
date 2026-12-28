import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import { AppSuperAdminModule } from "./app.superadmin.module";
import { HttpErrorFilter } from "./common/http-exception.filter";
import { registerRequestProtection } from "./common/request-protection";
import { registerSecurityEvents } from "./common/security-events";
import { setupApiDocs } from "./docs";
import { DbService } from "./db/db.service";
import { loadRootEnv } from "./config/env";

loadRootEnv();

async function bootstrap() {
  const port = Number(process.env.SUPERADMIN_API_PORT ?? 4101);
  const app = await NestFactory.create<NestFastifyApplication>(AppSuperAdminModule, new FastifyAdapter({ logger: true }));
  const server = app.getHttpAdapter().getInstance();
  registerRequestProtection(server);
  registerSecurityEvents(server, app.get(DbService));
  const corsOrigins = process.env.CORS_ORIGINS?.split(",").map((value) => value.trim()).filter(Boolean);
  app.enableCors({ origin: corsOrigins?.length ? corsOrigins : true,
    methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "Accept"] });
  app.useGlobalFilters(new HttpErrorFilter());
  setupApiDocs(app, { title: "Vidya Superadmin API", description: "Platform administration API", serverUrl: `http://localhost:${port}` });
  await app.listen(port, "0.0.0.0");
  console.log(`Superadmin API ready: REST :${port}`);
}

bootstrap().catch((error) => { console.error(error); process.exit(1); });
