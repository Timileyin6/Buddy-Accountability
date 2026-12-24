// Runs Supabase CLI database commands against the project in .env.local (SUPABASE_DB_URL),
// without printing the connection string.
//   node scripts/db.mjs push    apply new migrations in supabase/migrations
//   node scripts/db.mjs status  list which migrations are applied
//   node scripts/db.mjs types   print TypeScript types for the database
import { spawnSync } from "node:child_process";
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });
const url = process.env.SUPABASE_DB_URL;
if (!url) {
  console.error("SUPABASE_DB_URL is missing from .env.local");
  process.exit(1);
}

const commands = {
  push: ["db", "push", `--remote=${url}`, "--yes"],
  types: ["gen", "types", "typescript", `--remote=${url}`, "--schema", "public"],
  status: ["migration", "list", `--remote=${url}`],
};
const args = commands[process.argv[2]];
if (!args) {
  console.error(`Usage: node scripts/db.mjs <${Object.keys(commands).join("|")}>`);
  process.exit(1);
}

const result = spawnSync("npx", ["supabase", ...args], { stdio: "pipe", shell: true, encoding: "utf8" });
const hide = (s) => (s ?? "").split(url).join("<SUPABASE_DB_URL>");
process.stdout.write(hide(result.stdout));
process.stderr.write(hide(result.stderr));
process.exit(result.status ?? 1);
