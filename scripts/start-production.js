require("dotenv").config({ path: ".env.local", quiet: true });
require("dotenv").config({ quiet: true });
const { spawn } = require("node:child_process");

const args = process.argv.slice(2);
if (!args.includes("dev")) {
  const authOff = process.env.AUTH_DISABLED === "true";
  const missing = [
    ...(authOff ? [] : [["ADMIN_PASSWORD_HASH", (process.env.ADMIN_PASSWORD_HASH || "").trim()]]),
    ...(authOff ? [] : [["SESSION_SECRET or NEXTAUTH_SECRET", process.env.SESSION_SECRET || process.env.NEXTAUTH_SECRET]]),
    ["DATABASE_URL", process.env.DATABASE_URL || process.env.DIRECT_URL],
    ["CRON_SECRET", process.env.CRON_SECRET],
  ].filter(([, value]) => !value).map(([name]) => name);
  if (missing.length) {
    console.error(`Refusing to start production without: ${missing.join(", ")}`);
    process.exit(1);
  }
}

const nextBin = require.resolve("next/dist/bin/next");
const child = spawn(process.execPath, [nextBin, "start", ...args], { stdio: "inherit", env: process.env });
child.on("exit", (code, signal) => process.exit(signal ? 1 : (code ?? 0)));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
