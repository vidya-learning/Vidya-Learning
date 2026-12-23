import "reflect-metadata";
import fastifyMultipart from "@fastify/multipart";
import fastifyStatic from "@fastify/static";
import { NestFactory } from "@nestjs/core";
import {
  FastifyAdapter,
  NestFastifyApplication,
} from "@nestjs/platform-fastify";
import type { Type } from "@nestjs/common";
import { DbService } from "./db/db.service";
import { registerSecurityEvents } from "./modules/management/security-events";
import { HttpErrorFilter } from "./common/http-exception.filter";
import {
  avatarsDir,
  doubtsDir,
  ensureUploadsDirs,
  UPLOADS_URL_PREFIX,
} from "./common/uploads";
import { setupApiDocs } from "./docs";
import { maxPdfBytes } from "./modules/study-materials/pdf-storage";
import { registerRequestProtection } from "./common/request-protection";

export type ApiSurface = "student" | "admin" | "combined";

export type CreateApiAppOptions = {
  module: Type<unknown>;
  surface: ApiSurface;
  docsTitle: string;
  docsDescription: string;
  /** Local server URL shown in Swagger (e.g. http://localhost:4100). */
  docsServerUrl?: string;
};

/**
 * Comma-separated browser origins. Empty/unset keeps the permissive dev
 * behaviour (reflect any origin); production deployments should set this.
 */
export function resolveCorsOrigins(): boolean | string[] {
  const raw = process.env.CORS_ORIGINS?.trim();
  if (!raw) return true;
  return raw
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

/** Shared Fastify setup for both the student API and the admin API. */
export async function createApiApp(
  options: CreateApiAppOptions,
): Promise<NestFastifyApplication> {
  const app = await NestFactory.create<NestFastifyApplication>(
    options.module,
    new FastifyAdapter({ logger: true }),
  );
  registerSecurityEvents(
    app.getHttpAdapter().getInstance(),
    app.get(DbService),
  );
  registerRequestProtection(app.getHttpAdapter().getInstance());
  app.getHttpAdapter().getInstance().addHook("onResponse", async (request: any, reply: any) => {
    request.log.info({
      event: "http.request",
      method: request.method,
      path: request.url.split("?")[0],
      statusCode: reply.statusCode,
      durationMs: Date.now() - request.startTime,
    });
  });

  // Fastify's CORS defaults only allow GET/HEAD/POST. The mobile web build
  // needs DELETE (bookmark removal) and PUT/PATCH (progress/profile updates),
  // otherwise the browser blocks the request during preflight and Axios
  // reports it as a network failure.
  app.enableCors({
    origin: resolveCorsOrigins(),
    methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "Accept", "Range"],
  });

  // Multipart: avatars are capped in StudentsService; PDFs use MAX_PDF_SIZE_MB.
  // (Plugin typings resolve a second fastify copy, hence the casts.)
  await app.register(fastifyMultipart as never, {
    limits: { fileSize: Math.max(5 * 1024 * 1024, maxPdfBytes()), files: 1 },
  });

  // Avatars and doubt photos are served as small static uploads. Study-material
  // PDFs are streamed by the authenticated /api/.../view route, never from a
  // static directory or a database blob.
  ensureUploadsDirs();
  await app.register(fastifyStatic as never, {
    root: avatarsDir(),
    prefix: `${UPLOADS_URL_PREFIX}/avatars/`,
    decorateReply: false,
  });
  await app.register(fastifyStatic as never, {
    root: doubtsDir(),
    prefix: `${UPLOADS_URL_PREFIX}/doubts/`,
    decorateReply: false,
  });

  app.useGlobalFilters(new HttpErrorFilter());
  setupApiDocs(app, {
    title: options.docsTitle,
    description: options.docsDescription,
    serverUrl: options.docsServerUrl,
  });
  return app;
}

export async function listenOn(
  app: NestFastifyApplication,
  port: number,
): Promise<void> {
  await app.listen(port, "0.0.0.0");
}
