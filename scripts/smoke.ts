import dotenv from "dotenv";
dotenv.config({ path: ".env.local", quiet: true });
dotenv.config({ quiet: true });

const base = (process.argv[2] || process.env.SMOKE_URL || "http://localhost:3001").replace(/\/$/, "");
const check = async (path: string, init?: RequestInit, expected = 200) => {
  const response = await fetch(`${base}${path}`, init);
  if (response.status !== expected) throw new Error(`${path} returned ${response.status}, expected ${expected}`);
  console.log(`PASS ${path} ${response.status}`);
  return response;
};

async function main() {
  const health = await check("/api/health");
  const payload = await health.json() as { ok?: boolean };
  if (payload.ok !== true) throw new Error("Health response is invalid");
  await check("/login");
  await check("/api/lifesium/map", undefined, 401);
  const password = process.env.SMOKE_PASSWORD;
  if (!password) {
    console.log("SKIP authenticated checks: provide SMOKE_PASSWORD in the process environment to test a real login.");
    return;
  }
  const login = await check("/api/auth/login", { method: "POST", headers: { "content-type": "application/json", origin: base }, body: JSON.stringify({ password }) });
  const setCookie = login.headers.getSetCookie?.()[0] || login.headers.get("set-cookie");
  if (!setCookie) throw new Error("Login did not set a session cookie");
  const cookie = setCookie.split(";")[0];
  await check("/today", { headers: { cookie } });
  await check("/api/lifesium/map", { headers: { cookie } });
}

main().catch((error) => { console.error(error instanceof Error ? error.message : "Smoke check failed"); process.exitCode = 1; });
