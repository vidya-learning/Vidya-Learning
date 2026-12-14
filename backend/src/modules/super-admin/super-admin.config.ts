import type { ConfigService } from "@nestjs/config";

/**
 * The Vidya super administrator is a single, platform-level operator who does
 * not belong to any organisation. Because only one person runs the platform,
 * the identity is intentionally hard-coded here (with env overrides) instead
 * of being provisioned through the database like school accounts.
 *
 * Change these values in production via:
 *   SUPER_ADMIN_EMAIL / SUPER_ADMIN_PASSWORD / SUPER_ADMIN_NAME
 *   SUPER_ADMIN_TOKEN_TTL (defaults to 12h)
 */
export const SUPER_ADMIN_SUBJECT = "super-admin";
export const DEFAULT_SUPER_ADMIN_EMAIL = "superadmin@vidya.app";
export const DEFAULT_SUPER_ADMIN_PASSWORD = "SuperAdmin@123";
export const DEFAULT_SUPER_ADMIN_NAME = "Vidya Super Admin";
export const DEFAULT_SUPER_ADMIN_TOKEN_TTL = "12h";

/** Capabilities the platform console exposes. Kept server-side as the source of truth. */
export const SUPER_ADMIN_PERMISSIONS = [
  "organisations:read",
  "organisations:create",
  "organisations:manage",
  "app:settings",
  "security:events",
  "audit:read",
  "users:manage",
] as const;

export type SuperAdminPermission = (typeof SUPER_ADMIN_PERMISSIONS)[number];

export type SuperAdminIdentity = {
  email: string;
  name: string;
  password: string;
  tokenTtl: string;
};

const readString = (
  config: ConfigService | undefined,
  key: string,
  fallback: string
): string => {
  const value = config?.get<string>(key) ?? process.env[key];
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
};

/** Resolve the single super-admin identity from config, falling back to the hard-coded defaults. */
export const superAdminIdentity = (
  config?: ConfigService
): SuperAdminIdentity => {
  const rawPassword =
    config?.get<string>("SUPER_ADMIN_PASSWORD") ??
    process.env.SUPER_ADMIN_PASSWORD;
  return {
    email: readString(config, "SUPER_ADMIN_EMAIL", DEFAULT_SUPER_ADMIN_EMAIL).toLowerCase(),
    name: readString(config, "SUPER_ADMIN_NAME", DEFAULT_SUPER_ADMIN_NAME),
    // Passwords are compared verbatim, so do not trim them; only fall back when empty.
    password:
      typeof rawPassword === "string" && rawPassword.length > 0
        ? rawPassword
        : DEFAULT_SUPER_ADMIN_PASSWORD,
    tokenTtl: readString(
      config,
      "SUPER_ADMIN_TOKEN_TTL",
      DEFAULT_SUPER_ADMIN_TOKEN_TTL
    ),
  };
};
