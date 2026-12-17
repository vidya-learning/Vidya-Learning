#!/usr/bin/env node
/**
 * Runs the compiled student API and admin API as two separate processes.
 * Build first with `npm run build`.
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const entries = [
  { name: "student", file: join(root, "dist", "main.student.js") },
  { name: "admin", file: join(root, "dist", "main.admin.js") },
];

for (const entry of entries) {
  if (!existsSync(entry.file)) {
    console.error(`Missing ${entry.file}. Run "npm run build" first.`);
    process.exit(1);
  }
}

const children = entries.map(({ name, file }) => {
  const child = spawn(process.execPath, ["--import", "reflect-metadata", file], {
    stdio: "inherit",
    cwd: root,
    env: process.env,
  });
  child.on("exit", (code) => {
    if (code && code !== 0) console.error(`[${name}] exited with code ${code}`);
  });
  return child;
});

let shuttingDown = false;
const shutdown = (signal) => {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) child.kill(signal);
};
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

let remaining = children.length;
for (const child of children) {
  child.on("close", () => {
    remaining -= 1;
    if (remaining === 0) process.exit(0);
  });
}
