import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
const files = readdirSync(join(__dirname, "migrations")).filter(f => f.endsWith(".sql")).sort();
if (!files.length || files[0] !== "001_init.sql") throw new Error("Migration baseline missing");
for (const file of files) if (!readFileSync(join(__dirname, "migrations", file), "utf8").trim()) throw new Error(`Empty migration: ${file}`);
console.log(`Validated ${files.length} migrations.`);
