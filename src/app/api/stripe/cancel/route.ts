import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { stripe } from "@/lib/stripe";

export async function POST() {
  try {
    const session = await auth();
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
    });

    if (!user?.stripeSubscriptionId) {
      return NextResponse.json({ error: "Aucun abonnement actif" }, { status: 400 });
    }

    await stripe.subscriptions.cancel(user.stripeSubscriptionId);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        stripeSubscriptionId: null,
        stripePriceId: null,
        stripeStatus: "canceled",
        isSubscribed: false,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[stripe/cancel]", error);
    return NextResponse.json(
      { error: "Erreur lors de la résiliation" },
      { status: 500 },
    );
  }
}
