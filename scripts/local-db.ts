/**
 * Local PostgreSQL without Docker (embedded-postgres). Alternative to `docker compose up -d`.
 * Usage: pnpm db:local   (keeps running; Ctrl+C to stop). Data lives in .local-db/.
 */
import EmbeddedPostgres from "embedded-postgres";
import { existsSync } from "node:fs";

const dir = ".local-db/data";
const pg = new EmbeddedPostgres({
  databaseDir: dir,
  user: "roy",
  password: "roy",
  port: Number(process.env.LOCAL_DB_PORT ?? 5432),
  persistent: true,
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
});

async function main() {
  if (!existsSync(`${dir}/PG_VERSION`)) await pg.initialise();
  await pg.start();
  try {
    await pg.createDatabase("roy");
  } catch {
    /* already exists */
  }
  console.log(
    `PostgreSQL ready: postgresql://roy:roy@localhost:${process.env.LOCAL_DB_PORT ?? 5432}/roy`,
  );
  const stop = async () => {
    await pg.stop();
    process.exit(0);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}
main();
