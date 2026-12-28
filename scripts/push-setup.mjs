// Sets up web push, without printing any secret:
//   node scripts/push-setup.mjs keys     make the VAPID keys and cron secret in .env.local (once)
//   node scripts/push-setup.mjs deploy   upload the send-push Edge Function and its secrets, and
//                                        tell the database (Vault) where to find it
// "deploy" needs SUPABASE_ACCESS_TOKEN in .env.local (Supabase → Account → Access Tokens).
import { spawnSync } from "node:child_process";
import { generateKeyPairSync, randomBytes } from "node:crypto";
import { appendFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { config } from "dotenv";
import pg from "pg";

const ENV = ".env.local";
config({ path: ENV, quiet: true });

const b64url = (buf) => Buffer.from(buf).toString("base64url");

function keys() {
  const added = [];
  const add = (name, value, comment) => {
    if (process.env[name]) return;
    appendFileSync(ENV, `\n${comment ? `# ${comment}\n` : ""}${name}=${value}\n`);
    process.env[name] = value;
    added.push(name);
  };
  if (!process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) {
    const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
    const pub = publicKey.export({ format: "jwk" });
    const priv = privateKey.export({ format: "jwk" });
    const raw = Buffer.concat([Buffer.from([4]), Buffer.from(pub.x, "base64url"), Buffer.from(pub.y, "base64url")]);
    add("NEXT_PUBLIC_VAPID_PUBLIC_KEY", b64url(raw), "Web push (Phase 11). The public key is safe for the browser.");
    add("VAPID_PRIVATE_KEY", priv.d);
  }
  add("PUSH_CRON_SECRET", b64url(randomBytes(32)), "Shared by the Supabase cron job and the send-push Edge Function.");
  console.log(added.length ? `Added to ${ENV}: ${added.join(", ")}` : `Push keys already in ${ENV}.`);
}

function projectRef() {
  const host = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname;
  return host.split(".")[0];
}

function supabaseCli(args) {
  const res = spawnSync("npx", ["supabase", ...args], { stdio: "pipe", shell: true, encoding: "utf8" });
  const hide = (s) =>
    [process.env.SUPABASE_ACCESS_TOKEN, process.env.VAPID_PRIVATE_KEY, process.env.PUSH_CRON_SECRET]
      .filter(Boolean)
      .reduce((out, secret) => out.split(secret).join("<secret>"), s ?? "");
  process.stdout.write(hide(res.stdout));
  process.stderr.write(hide(res.stderr));
  if (res.status !== 0) process.exit(res.status ?? 1);
}

async function deploy() {
  for (const name of ["SUPABASE_ACCESS_TOKEN", "NEXT_PUBLIC_VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "PUSH_CRON_SECRET", "SUPABASE_DB_URL"]) {
    if (!process.env[name]) {
      console.error(`${name} is missing from ${ENV}.${name === "SUPABASE_ACCESS_TOKEN" ? "" : " Run: node scripts/push-setup.mjs keys"}`);
      process.exit(1);
    }
  }
  const ref = projectRef();

  // Function secrets, from a temporary file so they never appear on a command line.
  const file = join(tmpdir(), `buddy-push-${process.pid}.env`);
  writeFileSync(
    file,
    [
      `CRON_SECRET=${process.env.PUSH_CRON_SECRET}`,
      `VAPID_PUBLIC_KEY=${process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY}`,
      `VAPID_PRIVATE_KEY=${process.env.VAPID_PRIVATE_KEY}`,
      `VAPID_SUBJECT=${process.env.VAPID_SUBJECT ?? "mailto:buddy@example.com"}`,
    ].join("\n"),
  );
  try {
    supabaseCli(["secrets", "set", `--remote=${ref}`, "--env-file", file, "--yes"]);
  } finally {
    rmSync(file, { force: true });
  }

  supabaseCli(["functions", "deploy", "send-push", `--remote=${ref}`, "--no-verify-jwt", "--use-api", "--yes"]);

  // Where the database's cron job sends its call, and the secret it sends with it.
  const db = new pg.Client({ connectionString: process.env.SUPABASE_DB_URL, ssl: { rejectUnauthorized: false } });
  await db.connect();
  const url = `${process.env.NEXT_PUBLIC_SUPABASE_URL.replace(/\/$/, "")}/functions/v1/send-push`;
  for (const [name, value] of [
    ["push_sender_url", url],
    ["push_sender_secret", process.env.PUSH_CRON_SECRET],
  ]) {
    const existing = await db.query("select id from vault.secrets where name = $1", [name]);
    if (existing.rows[0]) await db.query("select vault.update_secret($1, $2)", [existing.rows[0].id, value]);
    else await db.query("select vault.create_secret($1, $2)", [value, name]);
  }
  await db.end();
  console.log("Push is set up: the cron job now calls send-push every minute when something is waiting.");
}

const cmd = process.argv[2];
if (cmd === "keys") keys();
else if (cmd === "deploy") await deploy();
else {
  console.error("Usage: node scripts/push-setup.mjs <keys|deploy>");
  process.exit(1);
}
