"use client";
import { Select } from './ui/select'; import useSWR from "swr";
import { GlassCard, Skeleton } from "./ui";
const fetcher = (url: string) => fetch(url).then((r) => r.json());
export default function AiSettings() {
  const { data, mutate } = useSWR("/api/settings/ai", fetcher);
  if (!data) return <Skeleton />;
  const keyReady = (p: any) =>
    p.id === "ollama" || Boolean(p.apiKeyEnvVar && "configured");
  async function patch(body: any) {
    await fetch("/api/settings/ai", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    mutate();
  }
  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">CONTROL PLANE</p>
          <h1>AI providers</h1>
          <p className="muted">
            Switch providers, models and budgets without changing agent logic.
          </p>
        </div>
      </div>
      <div className="cards-grid">
        {data.providers.map((p: any) => (
          <GlassCard key={p.id}>
            <div className="section-head">
              <div>
                <p className="eyebrow">PROVIDER</p>
                <h2>{p.displayName}</h2>
              </div>
              <span className={`status ${p.enabled ? "posted" : ""}`}>
                {p.enabled ? "enabled" : "disabled"}
              </span>
            </div>
            <p className="muted">
              {p.apiKeyEnvVar || "local endpoint"} ·{" "}
              {keyReady(p) ? "key configured ✓" : "key needs verification"}
            </p>
            <label>
              Monthly budget (USD)
              <input
                type="number"
                defaultValue={p.monthlyBudgetUsd}
                onBlur={(e) =>
                  patch({
                    providerId: p.id,
                    enabled: p.enabled,
                    monthlyBudgetUsd: e.target.value,
                    baseUrl: p.baseUrl,
                  })
                }
              />
            </label>
            <button
              className="button"
              onClick={() =>
                patch({
                  providerId: p.id,
                  enabled: !p.enabled,
                  monthlyBudgetUsd: p.monthlyBudgetUsd,
                  baseUrl: p.baseUrl,
                })
              }
            >
              {p.enabled ? "Disable" : "Enable"}
            </button>
          </GlassCard>
        ))}
      </div>
      <GlassCard>
        <p className="eyebrow">AGENTS → MODELS</p>
        <h2>Bindings</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Agent</th>
                <th>Provider / model</th>
                <th>Tier</th>
                <th>Max tokens</th>
              </tr>
            </thead>
            <tbody>
              {data.bindings.map((b: any) => (
                <tr key={b.agentName}>
                  <td>{b.agentName}</td>
                  <td>
                    <Select
                      value={b.modelId}
                      onChange={(e) =>
                        patch({
                          agentName: b.agentName,
                          modelId: e.target.value,
                          temperature: b.temperature,
                          maxTokens: b.maxTokens,
                        })
                      }
                    >
                      {data.providers.flatMap((p: any) =>
                        p.models.map((m: any) => (
                          <option key={m.id} value={m.id}>
                            {p.displayName} · {m.displayName}
                          </option>
                        )),
                      )}
                    </Select>
                  </td>
                  <td>{b.model.tier}</td>
                  <td>
                    <input
                      type="number"
                      defaultValue={b.maxTokens}
                      onBlur={(e) =>
                        patch({
                          agentName: b.agentName,
                          modelId: b.modelId,
                          temperature: b.temperature,
                          maxTokens: e.target.value,
                        })
                      }
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>
      <GlassCard>
        <p className="eyebrow">MONTHLY USAGE</p>
        <div className="cards-grid">
          {data.usage.map((u: any) => (
            <div key={u.providerId}>
              <strong>${Number(u._sum.cost || 0).toFixed(4)}</strong>
              <p className="muted">
                {u.providerId} · {u._count._all} calls
              </p>
            </div>
          ))}
        </div>
      </GlassCard>
    </>
  );
}
