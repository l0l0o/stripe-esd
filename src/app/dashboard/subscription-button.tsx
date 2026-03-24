"use client";

import { useState } from "react";

const PLAN_STYLES: Record<string, string> = {
  inferior_monthly:
    "w-full rounded-lg border border-zinc-300 bg-white px-4 py-2.5 font-medium text-zinc-900 transition-colors hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50 dark:hover:bg-zinc-800",
  inferior_yearly:
    "w-full rounded-lg bg-zinc-900 px-4 py-2.5 font-medium text-white transition-colors hover:bg-zinc-700 disabled:opacity-50 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200",
  superior_monthly:
    "w-full rounded-lg border border-indigo-400 bg-white px-4 py-2.5 font-medium text-indigo-600 transition-colors hover:bg-indigo-50 disabled:opacity-50 dark:border-indigo-500 dark:bg-zinc-900 dark:text-indigo-400",
  superior_yearly:
    "w-full rounded-lg bg-indigo-600 px-4 py-2.5 font-medium text-white transition-colors hover:bg-indigo-500 disabled:opacity-50",
};

export function SubscriptionButton({
  isSubscribed,
  plan,
  label,
}: {
  isSubscribed: boolean;
  plan: "inferior_monthly" | "inferior_yearly" | "superior_monthly" | "superior_yearly";
  label: string;
}) {
  const [loading, setLoading] = useState(false);

  const handleClick = async () => {
    setLoading(true);
    try {
      const endpoint = isSubscribed
        ? "/api/stripe/portal"
        : "/api/stripe/checkout";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      if (!res.ok) {
        const text = await res.text();
        console.error("[subscription]", res.status, text);
        return;
      }
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <button onClick={handleClick} disabled={loading} className={PLAN_STYLES[plan]}>
      {loading ? "Redirection..." : isSubscribed ? "Gérer mon abonnement" : label}
    </button>
  );
}
