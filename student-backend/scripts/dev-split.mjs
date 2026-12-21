#!/usr/bin/env node
/**
 * Runs the student API and admin API side by side in watch mode.
 * Use `npm run dev:student` / `npm run dev:admin` to run one at a time.
 */
import { spawn } from "node:child_process";

const isWindows = process.platform === "win32";
const npm = isWindows ? "npm.cmd" : "npm";

const targets = [
  { name: "student", script: "dev:student" },
  { name: "admin", script: "dev:admin" },
];

const children = targets.map(({ name, script }) => {
  const child = spawn(npm, ["run", script], {
    stdio: "inherit",
    shell: isWindows,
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
