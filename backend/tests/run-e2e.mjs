// Local, self-contained E2E runner.
//
// Starts an in-memory MongoDB and the real backend (NODE_ENV=test) on a
// throwaway port, then runs tests/e2e-api.mjs against it. No external
// database or SMTP account is required, and nothing is sent: the backend
// writes outgoing mail to tests/.mail.jsonl so the suite can follow the
// real invitation and reset links.
//
//   npm run test:e2e:local
//
// Never point this at production data — it creates institutions, users and
// plans in the database it starts.
import { MongoMemoryServer } from "mongodb-memory-server";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_ROOT = path.resolve(HERE, "..");
const PORT = Number(process.env.E2E_PORT || 5099);
const MAIL_LOG = path.join(HERE, ".mail.jsonl");
const SERVER_LOG = path.join(HERE, ".server.log");
const SA_EMAIL = "superadmin@towsoth.dev";
const SA_PASSWORD = "SuperAdmin@123";

const waitForHealth = async (url, timeoutMs = 60000) => {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch { /* server not up yet */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Backend did not become healthy within ${timeoutMs}ms. See ${SERVER_LOG}.`);
};

const run = (command, args, env, cwd) =>
  new Promise((resolve) => {
    const child = spawn(command, args, { cwd, env, stdio: "inherit" });
    child.on("exit", (code, signal) => resolve(code ?? (signal ? 1 : 0)));
  });

const main = async () => {
  const mongo = await MongoMemoryServer.create({ instance: { dbName: "towsoth_e2e_test" } });
  const uri = mongo.getUri("towsoth_e2e_test");
  fs.writeFileSync(MAIL_LOG, "");
  fs.writeFileSync(SERVER_LOG, "");

  const env = {
    ...process.env,
    NODE_ENV: "test",
    PORT: String(PORT),
    MONGO_URI: uri,
    MONGO_TEST_URI: uri,
    CLIENT_ORIGIN: "http://localhost:3000",
    APP_URL: "http://localhost:3000",
    TRUST_PROXY_HOPS: "0",
    JWT_ACCESS_SECRET: randomBytes(48).toString("hex"),
    JWT_REFRESH_SECRET: randomBytes(48).toString("hex"),
    SUPER_ADMIN_NAME: "Super Admin",
    SUPER_ADMIN_EMAIL: SA_EMAIL,
    SUPER_ADMIN_PASSWORD: SA_PASSWORD,
    TEST_MAIL_LOG: MAIL_LOG,
    E2E_SERVER_LOG: SERVER_LOG,
    E2E_BASE: `http://localhost:${PORT}/api`,
    E2E_ORIGIN: "http://localhost:3000",
    E2E_SA_EMAIL: SA_EMAIL,
    E2E_SA_PASSWORD: SA_PASSWORD,
  };

  const serverLog = fs.createWriteStream(SERVER_LOG, { flags: "a" });
  const server = spawn(process.execPath, ["server.js"], { cwd: BACKEND_ROOT, env, stdio: ["ignore", "pipe", "pipe"] });
  server.stdout.pipe(serverLog);
  server.stderr.pipe(serverLog);
  server.on("error", (err) => console.error(`Server failed to start: ${err.message}`));

  let code = 1;
  try {
    await waitForHealth(`http://localhost:${PORT}/api/health`);
    code = await run(process.execPath, [path.join(HERE, "e2e-api.mjs")], env, BACKEND_ROOT);
  } catch (err) {
    console.error(`\n❌  ${err.message}`);
  } finally {
    server.kill();
    await mongo.stop();
    serverLog.end();
  }

  if (code !== 0) console.error(`\nServer log: ${SERVER_LOG}`);
  process.exit(code);
};

main().catch((err) => {
  console.error(`❌  E2E runner failed: ${err.message}`);
  process.exit(1);
});
