import { spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

// Driver for the `higgsfield` CLI (Gabriel's established path, see CONTENT MACHINE higgsfield-generate
// skill). The Factory runs locally on his Mac, so shelling out is valid. Auth is only ever checked
// through `higgsfield account status`; credentials and .env files are never read here.

export type CliStatus = { installed: boolean; authenticated: boolean; needsWorkspace?: boolean; binary: string | null; version: string | null; detail: string };
export type CliResult = { code: number | null; stdout: string; stderr: string; error?: string };

const candidates = () => [
  process.env.HIGGSFIELD_BIN || '',
  'higgsfield',
  path.join(os.homedir(), '.local/bin/higgsfield'),
  path.join(os.homedir(), '.higgsfield/bin/higgsfield'),
  '/usr/local/bin/higgsfield',
  '/opt/homebrew/bin/higgsfield',
].filter(Boolean);

let cachedBinary: string | null | undefined;

export function run(bin: string, args: string[], opts: { stdin?: string; timeoutMs?: number } = {}): Promise<CliResult> {
  return new Promise((resolve) => {
    let stdout = '', stderr = '', settled = false;
    const done = (r: CliResult) => { if (!settled) { settled = true; clearTimeout(timer); resolve(r); } };
    const child = spawn(bin, args, { stdio: ['pipe', 'pipe', 'pipe'], env: process.env });
    const timer = setTimeout(() => { child.kill('SIGKILL'); done({ code: null, stdout, stderr, error: `timeout after ${opts.timeoutMs}ms` }); }, opts.timeoutMs ?? 30_000);
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    child.on('error', (e: any) => done({ code: null, stdout, stderr, error: e.code === 'ENOENT' ? 'ENOENT' : String(e) }));
    child.on('close', (code) => done({ code, stdout, stderr }));
    if (opts.stdin != null) child.stdin.end(opts.stdin); else child.stdin.end();
  });
}

export async function findBinary(force = false): Promise<string | null> {
  if (!force && cachedBinary !== undefined) return cachedBinary;
  for (const bin of candidates()) {
    const r = await run(bin, ['--version'], { timeoutMs: 8_000 });
    if (r.error !== 'ENOENT' && (r.code === 0 || r.stdout || r.stderr)) { cachedBinary = bin; return bin; }
  }
  cachedBinary = null;
  return null;
}

export async function cliStatus(): Promise<CliStatus> {
  const bin = await findBinary(true);
  if (!bin) return { installed: false, authenticated: false, binary: null, version: null, detail: 'higgsfield CLI not found. Install: curl -fsSL https://raw.githubusercontent.com/higgsfield-ai/cli/main/install.sh | sh' };
  const v = await run(bin, ['--version'], { timeoutMs: 8_000 });
  const version = (v.stdout || v.stderr).trim().split('\n')[0] || null;
  const a = await run(bin, ['account', 'status'], { timeoutMs: 20_000 });
  const text = `${a.stdout}\n${a.stderr}`;
  const needsWorkspace = /no workspace selected/i.test(text);
  const loggedOut = /session expired|not authenticated|not logged in|no response received|auth login/i.test(text);
  const authenticated = !loggedOut && (a.code === 0 || needsWorkspace);
  const detail = authenticated ? (needsWorkspace ? 'Logged in, but no workspace selected. Run: higgsfield workspace list, then higgsfield workspace set <id>' : text.trim().slice(0, 400)) : 'Not authenticated. Run: higgsfield auth login';
  return { installed: true, authenticated, needsWorkspace, binary: bin, version, detail };
}

export async function listWorkspaces(): Promise<CliResult> {
  const bin = await findBinary();
  if (!bin) return { code: null, stdout: '', stderr: '', error: 'not_installed' };
  return run(bin, ['workspace', 'list'], { timeoutMs: 20_000 });
}

export async function setWorkspace(id: string): Promise<CliResult> {
  const bin = await findBinary();
  if (!bin) return { code: null, stdout: '', stderr: '', error: 'not_installed' };
  return run(bin, ['workspace', 'set', id], { timeoutMs: 20_000 });
}

export async function listModels(): Promise<{ ok: boolean; models: any[]; error?: string }> {
  const bin = await findBinary();
  if (!bin) return { ok: false, models: [], error: 'not_installed' };
  const r = await run(bin, ['model', 'list', '--json'], { timeoutMs: 30_000 });
  if (r.code !== 0) return { ok: false, models: [], error: (r.stderr || r.stdout || r.error || 'model list failed').slice(0, 400) };
  try { const j = JSON.parse(r.stdout); return { ok: true, models: Array.isArray(j) ? j : j.models || j.data || [] }; } catch { return { ok: false, models: [], error: 'could not parse model list JSON' }; }
}

export type GenerateRequest = {
  jobSetType: string;
  prompt: string;
  imagePaths?: string[];          // local file paths or UUIDs, auto-uploaded by the CLI
  soulId?: string;
  params?: Record<string, string | number>; // e.g. { aspect_ratio: '4:5', resolution: '2k' }
  waitTimeout?: string;
  timeoutMs?: number;
};
export type GenerateResult = { ok: boolean; jobIds: string[]; urls: string[]; credits: number | null; raw: unknown; error?: string };

const URL_RE = /^https?:\/\/\S+$/i;
function collect(node: unknown, urls: Set<string>, ids: Set<string>, state: { credits: number | null }, key = '') {
  if (typeof node === 'string') {
    if (URL_RE.test(node) && /(png|jpe?g|webp|gif|mp4|cloudfront|\/hf_)/i.test(node)) urls.add(node);
    return;
  }
  if (Array.isArray(node)) { node.forEach((n) => collect(n, urls, ids, state, key)); return; }
  if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
      // Verified against a real run: each job has `result_url` (full PNG) and `min_result_url` (small
      // webp thumbnail). Only the full-size one is a deliverable.
      if (/^min_|thumb|preview/i.test(k)) continue;
      // Verified: with reference images attached, `params.medias[].url` holds the UPLOADED REFERENCE,
      // which looks exactly like a result URL. Never read inputs, only the job's own result.
      if (k === 'params' || k === 'medias' || k === 'reference_elements' || k === 'input' || k === 'inputs') continue;
      if ((k === 'id' || k === 'job_id' || k === 'jobId') && typeof v === 'string') ids.add(v);
      if (/^(cost|credits|credit_cost)$/i.test(k) && typeof v === 'number') state.credits = (state.credits || 0) + v;
      collect(v, urls, ids, state, k);
    }
  }
}

export async function generate(req: GenerateRequest): Promise<GenerateResult> {
  const bin = await findBinary();
  if (!bin) return { ok: false, jobIds: [], urls: [], credits: null, raw: null, error: 'not_installed' };
  const args = ['generate', 'create', req.jobSetType];
  for (const img of req.imagePaths || []) args.push('--image', img);
  if (req.soulId) args.push('--soul-id', req.soulId);
  for (const [k, v] of Object.entries(req.params || {})) args.push(`--${k}`, String(v));
  args.push('--wait', '--wait-timeout', req.waitTimeout || '20m', '--json');
  // prompt goes through stdin: no argv length limits, no leading-dash parsing surprises
  const r = await run(bin, args, { stdin: req.prompt, timeoutMs: req.timeoutMs ?? 22 * 60_000 });
  if (r.code !== 0) return { ok: false, jobIds: [], urls: [], credits: null, raw: null, error: (r.stderr || r.stdout || r.error || 'generate failed').trim().slice(0, 600) };
  let raw: unknown = null;
  try { raw = JSON.parse(r.stdout); } catch { return { ok: false, jobIds: [], urls: [], credits: null, raw: r.stdout, error: 'could not parse generate output as JSON' }; }
  const urls = new Set<string>(), ids = new Set<string>(), state = { credits: null as number | null };
  collect(raw, urls, ids, state);
  if (!urls.size) return { ok: false, jobIds: [...ids], urls: [], credits: state.credits, raw, error: 'job finished but no media URL found in output' };
  return { ok: true, jobIds: [...ids], urls: [...urls], credits: state.credits, raw };
}

export async function downloadTo(url: string, destDir: string, fileBase: string): Promise<string> {
  fs.mkdirSync(destDir, { recursive: true });
  const res = await fetch(url);
  if (!res.ok) throw new Error(`download failed (${res.status}) for ${url.slice(0, 80)}`);
  const ext = (url.match(/\.(png|jpe?g|webp|gif|mp4)(\?|$)/i)?.[1] || 'png').toLowerCase();
  const dest = path.join(destDir, `${fileBase}.${ext}`);
  fs.writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
  return dest;
}
