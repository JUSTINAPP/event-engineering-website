/**
 * Run the site against a local Supabase in Docker, so nothing touches the live database.
 *
 *   npm run dev:local
 *
 * The first run downloads Supabase and loads the WordPress export. The local keys
 * are only passed to the processes started here, never saved to a file.
 * `npx supabase stop` stops it and keeps its data.
 */
import { createClient } from "@supabase/supabase-js";
import { spawnSync } from "node:child_process";
import { connect } from "node:net";

const port = process.env.PORT ?? "3000";

function stop(message: string): never {
  console.error(`\n${message}\n`);
  process.exit(1);
}

function run(command: string, env = process.env) {
  if (spawnSync(command, { shell: true, stdio: "inherit", env }).status !== 0) stop(`This failed: ${command}`);
}

const output = (command: string) => spawnSync(command, { shell: true, encoding: "utf8" });

const inUse = () =>
  new Promise<boolean>((resolve) => {
    const socket = connect(Number(port), "localhost");
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
  });

async function main() {
  if (output("docker info").status !== 0) stop("Docker isn't running. Open Docker Desktop, wait for it to start, then try again.");
  // That server may be using the live database, and the sign-in link below would open it
  if (await inUse()) stop(`Something is already running on port ${port}. Stop it first:\n  kill $(lsof -tiTCP:${port} -sTCP:LISTEN)`);

  run("npx --yes supabase start > /dev/null");
  run("npx supabase migration up");

  const status = Object.fromEntries([...output("npx supabase status -o env").stdout.matchAll(/^(\w+)="?(.*?)"?$/gm)].map((m) => [m[1], m[2]]));
  const { API_URL: url, PUBLISHABLE_KEY, SECRET_KEY } = status;
  if (!url || !PUBLISHABLE_KEY || !SECRET_KEY) stop("Couldn't read the local Supabase keys. Try `npx supabase stop`, then run this again.");
  if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) stop(`Expected a local Supabase, not ${url}`);

  // These win over .env.local
  const env = {
    ...process.env,
    PORT: port,
    NEXT_PUBLIC_SUPABASE_URL: url,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE_KEY,
    SUPABASE_SECRET_KEY: SECRET_KEY,
    NEXT_PUBLIC_MEDIA_URL: "",
    // So test enquiries don't email anyone
    RESEND_API_KEY: "",
    FORMS_EMAIL_FROM: "",
    FORMS_EMAIL_TO: "",
  };

  const db = createClient(url, SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const { count, error } = await db.from("projects").select("id", { count: "exact", head: true });
  if (error) stop(`Local Supabase: ${error.message}`);
  if (!count) run("npm run -s db:import", env);

  // Someone else to hand enquiries to
  run('npm run -s staff:add -- sam@example.com --name="Sam TEST"', env);

  console.log("\nUsing the local database. Sign in to /admin with this link:");
  run("npm run -s staff:add -- cooper@example.com --name=Cooper --link", env);
  run("npm run dev", env);
}

main();
