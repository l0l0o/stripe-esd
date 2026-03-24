"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function CancelButton() {
  const [loading, setLoading] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const router = useRouter();

  const handleCancel = async () => {
    if (!confirm) {
      setConfirm(true);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/stripe/cancel", { method: "POST" });
      if (!res.ok) {
        console.error("[cancel]", await res.text());
        return;
      }
      router.refresh();
    } finally {
      setLoading(false);
      setConfirm(false);
    }
  };

  return (
    <button
      onClick={handleCancel}
      disabled={loading}
      className="w-full rounded-lg border border-red-300 px-4 py-2.5 font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950"
    >
      {loading
        ? "Résiliation en cours..."
        : confirm
          ? "Confirmer la résiliation ?"
          : "Résilier mon abonnement"}
    </button>
  );
}
