import { type NestFastifyApplication } from "@nestjs/platform-fastify";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";

export type ApiDocsOptions = {
  title?: string;
  description?: string;
  version?: string;
  serverUrl?: string;
};

const DEFAULT_DESCRIPTION =
  "Vidya API (`/api/v1`). Student + Admin surfaces. Students log in with provisioned " +
  "credentials (no self-registration); admins/principals self-register an organisation. " +
  "JWT access + rotating refresh tokens. Modules: student auth, admin auth (organisation " +
  "signup), super-admin auth (single platform operator), students (onboarding, profile, avatar, settings, reading progress, " +
  "bookmarks), schools directory, curriculum (classes -> subjects -> chapters -> sections), " +
  "notifications, and support complaints. Health checks at /health and /health/db.";

/**
 * OpenAPI + Swagger UI without @fastify/static. Nest's default SwaggerModule.setup() needs @fastify/static; we serve the UI
 * from a CDN and the OpenAPI JSON from /docs-json instead.
 */
export function setupApiDocs(
  app: NestFastifyApplication,
  options: ApiDocsOptions = {},
): void {
  const {
    title = "Vidya API",
    description = DEFAULT_DESCRIPTION,
    version = "0.2.0",
    serverUrl = "http://localhost:4000",
  } = options;
  const swaggerConfig = new DocumentBuilder()
    .setTitle(title)
    .setDescription(description)
    .setVersion(version)
    .addBearerAuth()
    .addServer("/", "Current host")
    .addServer(serverUrl, "Local")
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  const fastify = app.getHttpAdapter().getInstance();

  fastify.get("/docs-json", async (_request, reply) => {
    return reply.type("application/json").send(document);
  });

  fastify.get("/docs", async (_request, reply) => {
    return reply.type("text/html").send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${title} Docs</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5.17.14/swagger-ui.css" />
  <style>body { margin: 0; background: #fafafa; }</style>
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5.17.14/swagger-ui-bundle.js" crossorigin></script>
  <script>
    window.ui = SwaggerUIBundle({
      url: '/docs-json',
      dom_id: '#swagger-ui',
      deepLinking: true,
      persistAuthorization: true,
      tryItOutEnabled: true,
      displayRequestDuration: true,
      presets: [SwaggerUIBundle.presets.apis],
      layout: 'BaseLayout',
    });
  </script>
</body>
</html>`);
  });
}
