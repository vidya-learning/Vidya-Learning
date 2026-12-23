import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";

type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();
const WINDOW_MS = 60_000;
const GENERAL_LIMIT = 120;
const AUTH_LIMIT = 10;

/** Small process-local guard for auth abuse. Production deployments should also
 * enforce the same limits at the edge/load balancer. */
export function registerRequestProtection(fastify: FastifyInstance): void {
  fastify.addHook("onRequest", async (request: FastifyRequest, reply: FastifyReply) => {
    (request as FastifyRequest & { startTime?: number }).startTime = Date.now();
    const path = request.url.split("?")[0];
    const authRoute = /\/(auth|admin\/auth|super-admin\/auth)\//.test(path);
    const key = `${request.ip}:${authRoute ? "auth" : "api"}`;
    const now = Date.now();
    const current = buckets.get(key);
    const bucket = !current || current.resetAt <= now
      ? { count: 0, resetAt: now + WINDOW_MS }
      : current;
    bucket.count += 1;
    buckets.set(key, bucket);
    if (bucket.count > (authRoute ? AUTH_LIMIT : GENERAL_LIMIT)) {
      reply.header("Retry-After", Math.ceil((bucket.resetAt - now) / 1000));
      return reply.code(429).send({ error: "Too many requests. Please try again later." });
    }
  });
}
