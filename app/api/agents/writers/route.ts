import { NextRequest, NextResponse } from 'next/server';
import { getPrisma } from '../../../../lib/prisma';
import { buildWriterSystemPrompt } from '../../../../lib/writing/prompt';

const seedWriters = [
  ['instagram-reel-writer', 'Instagram Reel writer', 'openai_gpt4o'],
  ['youtube-long-form-writer', 'YouTube long-form writer', 'openai_gpt4o'],
  ['instagram-carousel-writer', 'Instagram carousel writer', 'openai_gpt4o'],
  ['x-thread-writer', 'X thread writer', 'openai_gpt4o'],
  ['x-post-writer', 'X post writer', 'openai_gpt4o'],
  ['linkedin-post-writer', 'LinkedIn post writer', 'openai_gpt4o'],
  ['tiktok-short-writer', 'TikTok short writer', 'openai_gpt4o'],
] as const;

async function ensureSeedWriters(db: ReturnType<typeof getPrisma>) {
  for (const [name, role, modelId] of seedWriters) {
    await db.agent.upsert({ where: { name }, create: { name, role, defaultModel: 'gpt_4o', allowedTools: [], status: 'active' }, update: { role, status: 'active' } });
    await db.agentModelBinding.upsert({ where: { agentName: name }, create: { agentName: name, modelId }, update: {} });
  }
}

export async function GET() {
  const db = getPrisma();
  await ensureSeedWriters(db);
  const [agents, bindings, prompts, models] = await Promise.all([
    db.agent.findMany({ where: { OR: [{ role: 'writer' }, { name: { in: seedWriters.map(([name]) => name) } }], status: { not: 'archived' } }, orderBy: { name: 'asc' } }),
    db.agentModelBinding.findMany({ include: { model: { include: { provider: true } } } }),
    db.setting.findMany({ where: { key: { startsWith: 'agent_prompt_' } } }),
    db.aiModel.findMany({ where: { active: true }, include: { provider: true }, orderBy: { displayName: 'asc' } }),
  ]);
  return NextResponse.json({ agents: agents.map((agent) => { const additive = prompts.find((item) => item.key === `agent_prompt_${agent.name}`)?.value; return { ...agent, binding: bindings.find((item) => item.agentName === agent.name) || null, prompt: typeof additive === 'string' ? additive : '', assembledPrompt: buildWriterSystemPrompt(agent.name, undefined, typeof additive === 'string' ? additive : undefined) }; }), models });
}

function slug(value: string) { return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60); }

export async function POST(request: NextRequest) {
  const body = await request.json();
  const name = slug(String(body.name || ''));
  const prompt = String(body.prompt || '').trim();
  if (!name || !prompt) return NextResponse.json({ error: 'Name and prompt are required' }, { status: 400 });
  const db = getPrisma();
  try {
    const agent = await db.agent.create({ data: { name, role: 'writer', defaultModel: 'gpt_4o', allowedTools: [], status: 'active' } });
    const modelId = String(body.modelId || 'openai_gpt4o');
    await db.agentModelBinding.create({ data: { agentName: name, modelId } });
    await db.setting.create({ data: { key: `agent_prompt_${name}`, value: prompt } });
    return NextResponse.json({ agent }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 400 });
  }
}

export async function PATCH(request: NextRequest) {
  const body = await request.json();
  const name = String(body.name || '');
  if (!name) return NextResponse.json({ error: 'Agent name is required' }, { status: 400 });
  const db = getPrisma();
  if (typeof body.prompt === 'string') await db.setting.upsert({ where: { key: `agent_prompt_${name}` }, create: { key: `agent_prompt_${name}`, value: body.prompt }, update: { value: body.prompt } });
  if (body.modelId) await db.agentModelBinding.upsert({ where: { agentName: name }, create: { agentName: name, modelId: String(body.modelId) }, update: { modelId: String(body.modelId) } });
  if (body.status) await db.agent.update({ where: { name }, data: { status: String(body.status) } });
  return NextResponse.json({ ok: true });
}
