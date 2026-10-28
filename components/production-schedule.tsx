"use client";
import { useState } from "react";
import { toast } from "sonner";

function toInputDate(value: string | Date | null) {
  if (!value) return "";
  return new Date(value).toISOString().slice(0, 10);
}

export default function ProductionSchedule({
  pieceId,
  productionDate,
  plannedPublishAt,
}: {
  pieceId: string;
  productionDate: string | Date | null;
  plannedPublishAt: string | Date | null;
}) {
  const [production, setProduction] = useState(toInputDate(productionDate));
  const [release, setRelease] = useState(toInputDate(plannedPublishAt));
  const [saving, setSaving] = useState<"production" | "release" | null>(null);

  async function save(key: "productionDate" | "plannedPublishAt", value: string, which: "production" | "release") {
    setSaving(which);
    try {
      const response = await fetch(`/api/pieces/${pieceId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ [key]: value || null }),
      });
      if (!response.ok) throw new Error();
      toast.success("Schedule saved");
    } catch {
      toast.error("Could not save the date");
    } finally {
      setSaving(null);
    }
  }

  return (
    <div className="production-schedule">
      <label>
        <small>Production date</small>
        <input
          type="date"
          value={production}
          disabled={saving === "production"}
          onChange={(event) => {
            setProduction(event.target.value);
            save("productionDate", event.target.value, "production");
          }}
        />
      </label>
      <label>
        <small>Release date</small>
        <input
          type="date"
          value={release}
          disabled={saving === "release"}
          onChange={(event) => {
            setRelease(event.target.value);
            save("plannedPublishAt", event.target.value, "release");
          }}
        />
      </label>
    </div>
  );
}
