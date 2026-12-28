import type { FastifyInstance } from "fastify";
import type { DbService } from "../db/db.service";
import { newId } from "./ids";
import type { AuthedRequest } from "../modules/auth/jwt.guard";
import { verifyAccessToken } from "../modules/auth/jwt";

/** Persist only route identifiers and outcomes. Never record credentials, tokens or request bodies. */
export function registerSecurityEvents(server: FastifyInstance, db: DbService) {
  let hasSourceColumn: boolean | null = null;

  server.addHook("onSend", async (request, reply, payload) => {
    const route = request.routeOptions.url ?? "";
    if (reply.statusCode < 400 && /\/auth\/(login)$/.test(route) && typeof payload === "string") {
      try {
        const data = JSON.parse(payload) as { accessToken?: string };
        if (data.accessToken) (request as AuthedRequest).user = verifyAccessToken(data.accessToken);
      } catch {
        // Non-token responses cannot identify an authenticated actor.
      }
    }
    return payload;
  });

  server.addHook("onResponse", async (request, reply) => {
    const route = request.routeOptions.url;
    if (!route?.startsWith("/api/")) return;
    const mutation = ["POST", "PUT", "PATCH", "DELETE"].includes(request.method);
    // Record all API failures (including unauthorized reads) and all mutations.
    if (!mutation && reply.statusCode < 400) return;
    const actor = (request as AuthedRequest).user;
    const id = (request.params as { id?: string } | undefined)?.id;
    const resource = id ? `${route} [${String(id).slice(0, 100)}]` : route;
    const values = [newId(), actor?.sub ?? null, actor?.role ?? null,
      `${request.method} ${route}`, resource,
      reply.statusCode < 400 ? "success" : "failure", reply.statusCode] as const;
    try {
      if (hasSourceColumn !== false) {
        try {
          await db.query(`INSERT INTO security_events
            (id,actor_id,actor_role,action,resource,outcome,status_code,source)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [...values, "superadmin"]);
          hasSourceColumn = true;
          return;
        } catch (err) {
          // Backward-compatible before migration 030 adds `source`.
          if ((err as { code?: string }).code !== "42703") throw err;
          hasSourceColumn = false;
        }
      }
      await db.query(`INSERT INTO security_events
        (id,actor_id,actor_role,action,resource,outcome,status_code)
        VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [...values]);
    } catch {
      request.log.error("Unable to persist security event");
    }
  });
}
