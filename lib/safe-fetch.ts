import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

type SafeFetchOptions = RequestInit & { maxBytes?: number; maxRedirects?: number; timeoutMs?: number };

function isPrivateAddress(address: string): boolean {
  const ipType = isIP(address);
  if (ipType === 4) {
    const octets = address.split(".").map(Number);
    const [a, b] = octets;
    return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || (a === 192 && b === 0) || (a >= 224);
  }
  if (ipType === 6) {
    const normalized = address.toLowerCase().split("%")[0];
    if (normalized === "::" || normalized === "::1" || normalized.startsWith("fc") || normalized.startsWith("fd") || normalized.startsWith("fe8") || normalized.startsWith("fe9") || normalized.startsWith("fea") || normalized.startsWith("feb") || normalized.startsWith("ff")) return true;
    const mapped = normalized.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    return mapped ? isPrivateAddress(mapped[1]) : false;
  }
  return true;
}

async function validateTarget(value: string) {
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password || url.port && url.port !== "443") throw new Error("External fetch target is not allowed");
  const hostname = url.hostname.toLowerCase();
  if (hostname === "localhost" || hostname.endsWith(".localhost") || hostname.endsWith(".local") || hostname.endsWith(".internal")) throw new Error("Local network targets are not allowed");
  const addresses = isIP(hostname) ? [{ address: hostname }] : await lookup(hostname, { all: true, verbatim: true });
  if (!addresses.length || addresses.some(({ address }) => isPrivateAddress(address))) throw new Error("Private network targets are not allowed");
  return url;
}

export async function safeFetch(input: string | URL, options: SafeFetchOptions = {}) {
  const { maxBytes = 1_000_000, maxRedirects = 2, timeoutMs = 8000, ...requestOptions } = options;
  let target = await validateTarget(String(input));
  let response: Response | undefined;
  for (let redirect = 0; redirect <= maxRedirects; redirect += 1) {
    response = await fetch(target, { ...requestOptions, redirect: "manual", signal: requestOptions.signal || AbortSignal.timeout(timeoutMs) });
    if (![301, 302, 303, 307, 308].includes(response.status)) break;
    const location = response.headers.get("location");
    if (!location || redirect === maxRedirects) throw new Error("External fetch redirect limit exceeded");
    await response.body?.cancel();
    target = await validateTarget(new URL(location, target).toString());
  }
  if (!response) throw new Error("External fetch failed");
  const declaredLength = Number(response.headers.get("content-length") || 0);
  if (declaredLength > maxBytes) { await response.body?.cancel(); throw new Error("External response exceeded size limit"); }
  if (!response.body) return response;
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) { await reader.cancel(); throw new Error("External response exceeded size limit"); }
    chunks.push(value);
  }
  const body = Buffer.concat(chunks.map((chunk) => Buffer.from(chunk)));
  return new Response(body, { status: response.status, statusText: response.statusText, headers: response.headers });
}
