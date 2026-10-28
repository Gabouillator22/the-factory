import { NextResponse } from "next/server";
import { getPrisma } from "../../../../lib/prisma";

export async function GET() {
  const prisma = getPrisma();
  const [providers, binding] = await Promise.all([
    prisma.aiProvider.findMany({ include: { models: { where: { active: true } } }, orderBy: { id: "asc" } }),
    prisma.agentModelBinding.findUnique({ where: { agentName: "dm-agent" }, include: { model: true } }),
  ]);
  return NextResponse.json({
    providers: providers.map((provider) => ({ id: provider.id, displayName: provider.displayName, enabled: provider.enabled, configured: provider.id === "ollama" || Boolean(provider.apiKeyEnvVar && process.env[provider.apiKeyEnvVar]), models: provider.models.map(({ id, modelName, displayName, tier }) => ({ id, modelName, displayName, tier })) })),
    binding: binding ? { modelId: binding.modelId, displayName: binding.model.displayName } : null,
  });
}

export async function PATCH(request: Request) {
  let body: any; try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  const modelId = String(body.modelId || ""); const prisma = getPrisma();
  const model = await prisma.aiModel.findUnique({ where: { id: modelId }, include: { provider: true } });
  if (!model?.active || !model.provider.enabled || (model.provider.id !== "ollama" && (!model.provider.apiKeyEnvVar || !process.env[model.provider.apiKeyEnvVar]))) return NextResponse.json({ error: "Choose an enabled model whose provider credentials are configured." }, { status: 400 });
  const binding = await prisma.agentModelBinding.upsert({ where: { agentName: "dm-agent" }, create: { agentName: "dm-agent", modelId, temperature: 0.4, maxTokens: 240 }, update: { modelId, temperature: 0.4, maxTokens: 240 } });
  return NextResponse.json({ binding: { agentName: binding.agentName, modelId: binding.modelId, displayName: model.displayName } });
}
