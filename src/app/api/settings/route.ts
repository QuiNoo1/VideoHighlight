import { NextResponse } from "next/server";
import { getSystemCapabilities } from "@/lib/env";
import { getDb, mutateDb } from "@/lib/store";
import type { SocialPlatform } from "@/types";

export async function GET() {
  const db = getDb();
  return NextResponse.json({
    user: db.user,
    brandKit: db.brandKit,
    socialAccounts: db.socialAccounts,
    creditTransactions: db.creditTransactions,
    capabilities: getSystemCapabilities(),
  });
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const now = new Date().toISOString();

    const result = mutateDb((db) => {
      if (body.user) {
        if (typeof body.user.name === "string" && body.user.name.trim()) {
          db.user.name = body.user.name.trim();
        }
        if (typeof body.user.email === "string" && body.user.email.trim()) {
          db.user.email = body.user.email.trim();
        }
        db.user.updatedAt = now;
      }

      if (body.brandKit) {
        db.brandKit = {
          ...db.brandKit,
          ...body.brandKit,
          updatedAt: now,
        };
      }

      if (body.socialToggle) {
        const { platform, handle, connect } = body.socialToggle as {
          platform: SocialPlatform;
          handle?: string;
          connect: boolean;
        };
        const account = db.socialAccounts.find((a) => a.platform === platform);
        if (account) {
          account.connected = connect;
          if (handle && handle.trim()) {
            account.handle = handle.trim().startsWith("@") ? handle.trim() : `@${handle.trim()}`;
          }
          account.connectedAt = connect ? now : null;
          account.followersLabel = connect
            ? account.followersLabel === "Not connected"
              ? "54.8K followers"
              : account.followersLabel
            : "Not connected";
        }
      }

      return {
        user: db.user,
        brandKit: db.brandKit,
        socialAccounts: db.socialAccounts,
      };
    });

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update settings" },
      { status: 500 }
    );
  }
}
