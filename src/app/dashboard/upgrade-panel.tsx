"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export type UpgradeOption = {
  planKey: string;
  planName: string;
  fullAmount: number;
  proratedAmount: number;
  currency: string;
};

function formatPrice(amount: number, currency: string) {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(amount / 100);
}

function UpgradeCard({ option }: { option: UpgradeOption }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const handleUpgrade = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/stripe/upgrade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetPlanKey: option.planKey }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Erreur lors du changement de plan");
        return;
      }
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-between rounded-xl border border-indigo-100 bg-indigo-50 p-4 dark:border-indigo-900 dark:bg-indigo-950/40">
      <div>
        <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
          {option.planName}
        </p>
        <div className="mt-0.5 flex items-baseline gap-2">
          <span className="text-xs text-zinc-400 line-through dark:text-zinc-500">
            {formatPrice(option.fullAmount, option.currency)}
          </span>
          <span className="text-sm font-medium text-indigo-600 dark:text-indigo-400">
            {formatPrice(option.proratedAmount, option.currency)} aujourd&apos;hui
          </span>
        </div>
        {error && (
          <p className="mt-1 text-xs text-red-500">{error}</p>
        )}
      </div>
      <button
        onClick={handleUpgrade}
        disabled={loading}
        className="ml-4 shrink-0 rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-indigo-500 disabled:opacity-50"
      >
        {loading ? "..." : "Choisir"}
      </button>
    </div>
  );
}

export function UpgradePanel({ options }: { options: UpgradeOption[] }) {
  if (options.length === 0) return null;

  return (
    <div className="mb-6">
      <p className="mb-2 text-sm font-medium text-zinc-500 dark:text-zinc-400">
        Évoluer vers
      </p>
      <div className="flex flex-col gap-2">
        {options.map((option) => (
          <UpgradeCard key={option.planKey} option={option} />
        ))}
      </div>
    </div>
  );
}
