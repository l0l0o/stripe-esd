import { auth, signOut } from "@/auth";
import { redirect } from "next/navigation";
import { stripe } from "@/lib/stripe";
import { prisma } from "@/lib/db";
import { SubscriptionButton } from "./subscription-button";
import { CancelButton } from "./cancel-button";
import { UpgradePanel, UpgradeOption } from "./upgrade-panel";

function formatPrice(amount: number | null, currency: string) {
  if (amount === null) return "";
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(amount / 100);
}

const PRICE_IDS: Record<string, string> = {
  inferior_monthly: process.env.STRIPE_PRICE_ID_INFERIOR_MONTHLY!,
  inferior_yearly: process.env.STRIPE_PRICE_ID_INFERIOR_YEARLY!,
  superior_monthly: process.env.STRIPE_PRICE_ID_SUPERIOR_MONTHLY!,
  superior_yearly: process.env.STRIPE_PRICE_ID_SUPERIOR_YEARLY!,
};

const UPGRADE_PATHS: Record<string, string[]> = {
  inferior_monthly: ["inferior_yearly", "superior_monthly", "superior_yearly"],
  inferior_yearly: ["superior_yearly"],
  superior_monthly: ["superior_yearly"],
  superior_yearly: [],
};

export default async function DashboardPage() {
  const session = await auth();

  if (!session?.user) {
    redirect("/auth/signin");
  }

  const [inferiorMonthly, inferiorYearly, superiorMonthly, superiorYearly, dbUser] =
    await Promise.all([
      stripe.prices.retrieve(process.env.STRIPE_PRICE_ID_INFERIOR_MONTHLY!),
      stripe.prices.retrieve(process.env.STRIPE_PRICE_ID_INFERIOR_YEARLY!),
      stripe.prices.retrieve(process.env.STRIPE_PRICE_ID_SUPERIOR_MONTHLY!),
      stripe.prices.retrieve(process.env.STRIPE_PRICE_ID_SUPERIOR_YEARLY!),
      prisma.user.findUnique({ where: { email: session.user.email } }),
    ]);

  const priceObjects: Record<string, typeof inferiorMonthly> = {
    inferior_monthly: inferiorMonthly,
    inferior_yearly: inferiorYearly,
    superior_monthly: superiorMonthly,
    superior_yearly: superiorYearly,
  };

  const PLAN_NAMES: Record<string, string> = {
    [process.env.STRIPE_PRICE_ID_INFERIOR_MONTHLY!]: "Plan Inférieur — Mensuel",
    [process.env.STRIPE_PRICE_ID_INFERIOR_YEARLY!]: "Plan Inférieur — Annuel",
    [process.env.STRIPE_PRICE_ID_SUPERIOR_MONTHLY!]: "Plan Supérieur — Mensuel",
    [process.env.STRIPE_PRICE_ID_SUPERIOR_YEARLY!]: "Plan Supérieur — Annuel",
  };

  const PRICE_KEYS: Record<string, string> = {
    [process.env.STRIPE_PRICE_ID_INFERIOR_MONTHLY!]: "inferior_monthly",
    [process.env.STRIPE_PRICE_ID_INFERIOR_YEARLY!]: "inferior_yearly",
    [process.env.STRIPE_PRICE_ID_SUPERIOR_MONTHLY!]: "superior_monthly",
    [process.env.STRIPE_PRICE_ID_SUPERIOR_YEARLY!]: "superior_yearly",
  };

  let activePriceId = dbUser?.stripePriceId ?? null;

  if (!activePriceId && dbUser?.stripeCustomerId) {
    const subscriptions = await stripe.subscriptions.list({
      customer: dbUser.stripeCustomerId,
      status: "active",
      limit: 1,
    });
    const sub = subscriptions.data[0];
    if (sub) {
      activePriceId = sub.items.data[0]?.price.id ?? null;
      await prisma.user.update({
        where: { id: dbUser.id },
        data: {
          stripeSubscriptionId: sub.id,
          stripePriceId: activePriceId,
          stripeStatus: sub.status,
          isSubscribed: true,
        },
      });
    }
  }

  const currentPlanKey = activePriceId ? (PRICE_KEYS[activePriceId] ?? null) : null;
  const currentPlanName = currentPlanKey ? (PLAN_NAMES[activePriceId!] ?? "Plan inconnu") : null;

  // Calcul des options d'upgrade avec prorations
  let upgradeOptions: UpgradeOption[] = [];

  if (currentPlanKey && dbUser?.stripeSubscriptionId && dbUser?.stripeCustomerId) {
    const availableKeys = UPGRADE_PATHS[currentPlanKey] ?? [];

    if (availableKeys.length > 0) {
      const subscription = await stripe.subscriptions.retrieve(dbUser.stripeSubscriptionId);
      const itemId = subscription.items.data[0].id;

      upgradeOptions = await Promise.all(
        availableKeys.map(async (planKey) => {
          const targetPriceId = PRICE_IDS[planKey];
          const priceObj = priceObjects[planKey];

          const upcoming = await stripe.invoices.createPreview({
            customer: dbUser.stripeCustomerId!,
            subscription: dbUser.stripeSubscriptionId!,
            subscription_details: {
              items: [{ id: itemId, price: targetPriceId }],
              proration_behavior: "always_invoice",
            },
          });

          return {
            planKey,
            planName: PLAN_NAMES[targetPriceId],
            fullAmount: priceObj.unit_amount ?? 0,
            proratedAmount: upcoming.amount_due,
            currency: upcoming.currency,
          };
        })
      );
    }
  }

  const labels = {
    inferior_monthly: `Mensuel — ${formatPrice(inferiorMonthly.unit_amount, inferiorMonthly.currency)} / mois`,
    inferior_yearly: `Annuel — ${formatPrice(inferiorYearly.unit_amount, inferiorYearly.currency)} / an`,
    superior_monthly: `Mensuel — ${formatPrice(superiorMonthly.unit_amount, superiorMonthly.currency)} / mois`,
    superior_yearly: `Annuel — ${formatPrice(superiorYearly.unit_amount, superiorYearly.currency)} / an`,
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 dark:bg-black">
      <div className="w-full max-w-lg rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
        <h1 className="mb-2 text-2xl font-semibold text-zinc-900 dark:text-zinc-50">
          Dashboard
        </h1>
        <p className="mb-2 text-zinc-600 dark:text-zinc-400">
          Bienvenue, {session.user.name} !
        </p>
        <p className="mb-6 text-sm">
          {currentPlanName ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 font-medium text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
              {currentPlanName}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-zinc-100 px-3 py-1 font-medium text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
              <span className="h-1.5 w-1.5 rounded-full bg-zinc-400" />
              Aucun abonnement actif
            </span>
          )}
        </p>

        <div className="mb-6 rounded-lg bg-zinc-50 p-4 dark:bg-zinc-900">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            <span className="font-medium text-zinc-900 dark:text-zinc-50">
              Email :
            </span>{" "}
            {session.user.email}
          </p>
        </div>

        {currentPlanKey ? (
          <>
            <UpgradePanel options={upgradeOptions} />
            <div className="mb-3">
              <CancelButton />
            </div>
          </>
        ) : (
          <div className="mb-6 grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-2 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
              <p className="mb-1 text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                Plan Inférieur
              </p>
              <SubscriptionButton isSubscribed={false} plan="inferior_monthly" label={labels.inferior_monthly} />
              <SubscriptionButton isSubscribed={false} plan="inferior_yearly" label={labels.inferior_yearly} />
            </div>
            <div className="flex flex-col gap-2 rounded-xl border border-indigo-200 p-4 dark:border-indigo-900">
              <p className="mb-1 text-sm font-semibold text-indigo-700 dark:text-indigo-400">
                Plan Supérieur
              </p>
              <SubscriptionButton isSubscribed={false} plan="superior_monthly" label={labels.superior_monthly} />
              <SubscriptionButton isSubscribed={false} plan="superior_yearly" label={labels.superior_yearly} />
            </div>
          </div>
        )}

        <form
          action={async () => {
            "use server";
            await signOut({ redirectTo: "/" });
          }}
        >
          <button
            type="submit"
            className="w-full rounded-lg border border-zinc-300 px-4 py-2.5 font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            Se déconnecter
          </button>
        </form>
      </div>
    </div>
  );
}
