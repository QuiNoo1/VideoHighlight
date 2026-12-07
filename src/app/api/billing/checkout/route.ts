import { NextResponse } from "next/server";
import { PRICING_PLANS } from "@/lib/constants";
import { env } from "@/lib/env";
import { mutateDb } from "@/lib/store";
import { uid } from "@/lib/utils";
import type { BillingInterval, PlanTier } from "@/types";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      planTier,
      billingInterval = "YEARLY",
      topUpCredits,
    } = body as {
      planTier?: PlanTier;
      billingInterval?: BillingInterval;
      topUpCredits?: number;
    };

    const now = new Date().toISOString();

    if (typeof topUpCredits === "number" && topUpCredits > 0) {
      const updated = mutateDb((db) => {
        db.user.credits += topUpCredits;
        db.user.updatedAt = now;
        const tx = {
          id: uid("tx"),
          userId: db.user.id,
          amount: topUpCredits,
          balanceAfter: db.user.credits,
          type: "TOP_UP" as const,
          description: `Credit Pack Top-Up (+${topUpCredits} credits)`,
          projectId: null,
          stripeRef: env.stripeSecretKey ? "cs_live_pending" : `cs_demo_${Date.now().toString(36)}`,
          createdAt: now,
        };
        db.creditTransactions.unshift(tx);
        return { user: db.user, transaction: tx };
      });

      return NextResponse.json({
        mode: env.stripeSecretKey ? "stripe" : "demo",
        ...updated,
      });
    }

    const plan = PRICING_PLANS.find((p) => p.tier === planTier);
    if (!plan) {
      return NextResponse.json({ error: "Invalid plan tier selected." }, { status: 400 });
    }

    const updated = mutateDb((db) => {
      db.user.planTier = plan.tier;
      db.user.billingInterval = billingInterval;
      db.user.monthlyCreditLimit = plan.credits;
      db.user.credits = Math.max(db.user.credits, plan.credits);
      db.user.updatedAt = now;

      const tx = {
        id: uid("tx"),
        userId: db.user.id,
        amount: plan.credits,
        balanceAfter: db.user.credits,
        type: "SUBSCRIPTION_GRANT" as const,
        description: `Upgraded to ${plan.name} (${billingInterval === "YEARLY" ? "Yearly — 60% Off" : "Monthly"})`,
        projectId: null,
        stripeRef: env.stripeSecretKey ? "sub_live_pending" : `sub_demo_${Date.now().toString(36)}`,
        createdAt: now,
      };
      db.creditTransactions.unshift(tx);
      return { user: db.user, transaction: tx };
    });

    return NextResponse.json({
      mode: env.stripeSecretKey ? "stripe" : "demo",
      checkoutUrl: null,
      ...updated,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Billing request failed" },
      { status: 500 }
    );
  }
}
