// The login must accept the right password even if the stored hash has stray whitespace (a common copy and paste artefact).
import { hashSync } from "bcryptjs";
let failures = 0;
const check = (name: string, ok: boolean, extra = "") => { console.log(ok ? "PASS" : "FAIL", name, extra); if (!ok) failures += 1; };
async function attempt(password: string, storedHash: string, ip: string) {
  process.env.ADMIN_PASSWORD_HASH = storedHash;
  process.env.SESSION_SECRET = "test-session-secret-0000000000000000";
  const { POST } = await import("../app/api/auth/login/route");
  const response = await POST(new Request("http://localhost:3000/api/auth/login", { method: "POST", headers: { origin: "http://localhost:3000", host: "localhost:3000", "content-type": "application/json", "x-forwarded-for": ip }, body: JSON.stringify({ password }) }));
  return response.status;
}
(async () => {
  const hash = hashSync("correct horse battery staple", 10);
  check("clean hash, right password", await attempt("correct horse battery staple", hash, "1.1.1.1") === 200);
  check("hash with trailing newline, right password", await attempt("correct horse battery staple", hash + "\n", "1.1.1.2") === 200);
  check("hash with leading space, right password", await attempt("correct horse battery staple", " " + hash, "1.1.1.3") === 200);
  check("wrong password refused", await attempt("nope", hash, "1.1.1.4") === 401);
  process.exit(failures ? 1 : 0);
})();
