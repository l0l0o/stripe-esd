"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const UPGRADE_LABELS: Record<string, string> = {
  inferior_monthly: "Passer au Plan Supérieur (Mensuel)",
  inferior_yearly: "Passer au Plan Supérieur (Annuel)",
  superior_monthly: "Passer en Annuel",
};

export function UpgradeButton({ currentPlanKey }: { currentPlanKey: string }) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const label = UPGRADE_LABELS[currentPlanKey];
  if (!label) return null;

  const handleUpgrade = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/stripe/upgrade", { method: "POST" });
      if (!res.ok) {
        console.error("[upgrade]", await res.text());
        return;
      }
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleUpgrade}
      disabled={loading}
      className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 font-medium text-white transition-colors hover:bg-indigo-500 disabled:opacity-50"
    >
      {loading ? "Changement en cours..." : label}
    </button>
  );
}
