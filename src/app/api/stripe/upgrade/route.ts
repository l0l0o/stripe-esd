import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { stripe } from "@/lib/stripe";
import Stripe from "stripe";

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

export async function POST(req: Request) {
  try {
    const session = await auth();
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
    }

    const { targetPlanKey } = await req.json();

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
    });

    if (!user?.stripeSubscriptionId || !user?.stripePriceId) {
      return NextResponse.json({ error: "Aucun abonnement actif" }, { status: 400 });
    }

    const currentPlanKey = Object.entries(PRICE_IDS).find(
      ([, id]) => id === user.stripePriceId
    )?.[0];

    if (!currentPlanKey) {
      return NextResponse.json({ error: "Plan actuel introuvable" }, { status: 400 });
    }

    const allowedTargets = UPGRADE_PATHS[currentPlanKey] ?? [];
    if (!allowedTargets.includes(targetPlanKey)) {
      return NextResponse.json({ error: "Upgrade non autorisé" }, { status: 400 });
    }

    const targetPriceId = PRICE_IDS[targetPlanKey];
    const subscription = await stripe.subscriptions.retrieve(user.stripeSubscriptionId);

    const updatedSub = await stripe.subscriptions.update(
      user.stripeSubscriptionId,
      {
        items: [{ id: subscription.items.data[0].id, price: targetPriceId }],
        proration_behavior: "always_invoice",
        expand: ["latest_invoice.payment_intent"],
      }
    );

    const invoice = updatedSub.latest_invoice as Stripe.Invoice;
    const paymentIntent = invoice?.payment_intent as Stripe.PaymentIntent | null;

    // Si une facture a été émise et que le paiement a échoué, on annule l'upgrade
    if (invoice && invoice.status !== "paid" && paymentIntent?.status === "requires_payment_method") {
      await stripe.subscriptions.update(user.stripeSubscriptionId, {
        items: [{ id: updatedSub.items.data[0].id, price: user.stripePriceId! }],
        proration_behavior: "none",
      });
      return NextResponse.json({ error: "Paiement refusé" }, { status: 402 });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        stripePriceId: targetPriceId,
        stripeStatus: "active",
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[stripe/upgrade]", error);
    return NextResponse.json(
      { error: "Erreur lors du changement de plan" },
      { status: 500 },
    );
  }
}
