// Start script for Render (see render.yaml).
//   1. applies database migrations
//   2. loads the demo data ONCE, only if SEED_DEMO_DATA=true and the database has no employees
//      (prisma/seed.ts empties every table first, so it must never run against real data)
//   3. starts Next.js on Render's port
import { spawnSync, spawn } from "node:child_process";
import pg from "pg";

const run = (cmd, args) => {
  const r = spawnSync(cmd, args, { stdio: "inherit", env: process.env });
  if (r.status !== 0) {
    console.error(`[start] "${cmd} ${args.join(" ")}" failed`);
    process.exit(r.status ?? 1);
  }
};

if (!process.env.APP_URL && process.env.RENDER_EXTERNAL_URL) {
  process.env.APP_URL = process.env.RENDER_EXTERNAL_URL;
}

const key = Buffer.from(process.env.ENCRYPTION_KEY ?? "", "base64");
if (key.length !== 32) {
  console.error("[start] ENCRYPTION_KEY must be 32 bytes, base64 encoded. Set it in the Render dashboard → Environment.");
  process.exit(1);
}

console.log("[start] Applying database migrations…");
run("npx", ["prisma", "migrate", "deploy"]);

if (process.env.SEED_DEMO_DATA === "true") {
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  const { rows } = await client.query('SELECT COUNT(*)::int AS n FROM "employees"');
  await client.end();
  if (rows[0].n === 0) {
    console.log("[start] Database is empty, loading demo data…");
    run("npx", ["tsx", "prisma/seed.ts"]);
  } else {
    console.log(`[start] Database already has ${rows[0].n} employees, skipping demo data.`);
  }
}

console.log(`[start] Starting Rosier People on port ${process.env.PORT ?? 3000}`);
const app = spawn("npx", ["next", "start", "-p", process.env.PORT ?? "3000"], { stdio: "inherit", env: process.env });
for (const sig of ["SIGTERM", "SIGINT"]) process.on(sig, () => app.kill(sig));
app.on("exit", (code) => process.exit(code ?? 0));
