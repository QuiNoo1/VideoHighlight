"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Check,
  Coins,
  CreditCard,
  Crown,
  KeyRound,
  Link2,
  Loader2,
  Palette,
  Save,
  Server,
  Sparkles,
  Upload,
} from "lucide-react";
import { ApiKeysForm } from "@/components/api-keys-panel";
import { AppShell } from "@/components/app-shell";
import { useToast } from "@/components/providers";
import { Badge, Button, Skeleton } from "@/components/ui/primitives";
import { BRAND_FONTS, PRICING_PLANS, SOCIAL_PLATFORMS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type {
  BillingInterval,
  BrandKitRecord,
  CreditTransactionRecord,
  PlanTier,
  SocialAccountRecord,
  SocialPlatform,
  SystemCapabilities,
  UserRecord,
} from "@/types";

type SettingsTab = "brand" | "apikeys" | "accounts" | "billing";

function SettingsContent() {
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const initialTab = (searchParams.get("tab") as SettingsTab) || "brand";
  const [tab, setTab] = useState<SettingsTab>(
    ["brand", "apikeys", "accounts", "billing"].includes(initialTab) ? initialTab : "brand"
  );

  const [user, setUser] = useState<UserRecord | null>(null);
  const [brandKit, setBrandKit] = useState<BrandKitRecord | null>(null);
  const [socialAccounts, setSocialAccounts] = useState<SocialAccountRecord[]>([]);
  const [transactions, setTransactions] = useState<CreditTransactionRecord[]>([]);
  const [capabilities, setCapabilities] = useState<SystemCapabilities | null>(null);
  const [loading, setLoading] = useState(true);

  const [savingBrand, setSavingBrand] = useState(false);
  const [yearly, setYearly] = useState(true);
  const [upgradingTier, setUpgradingTier] = useState<string | null>(null);

  const loadSettings = useCallback(async () => {
    try {
      const res = await fetch("/api/settings", { cache: "no-store" });
      const data = await res.json();
      setUser(data.user || null);
      setBrandKit(data.brandKit || null);
      setSocialAccounts(data.socialAccounts || []);
      setTransactions(data.creditTransactions || []);
      setCapabilities(data.capabilities || null);
      if (data.user?.billingInterval === "MONTHLY") setYearly(false);
    } catch {
      toast({ title: "Failed to load settings", variant: "error" });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleSaveBrandKit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!brandKit) return;
    setSavingBrand(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ brandKit }),
      });
      if (!res.ok) throw new Error("Save failed");
      toast({
        title: "Brand Kit saved!",
        description: "New watermark, fonts & accent colors will apply across your clips.",
        variant: "success",
      });
    } catch {
      toast({ title: "Could not save Brand Kit", variant: "error" });
    } finally {
      setSavingBrand(false);
    }
  };

  const handleLogoUpload = (file: File | null) => {
    if (!file || !brandKit) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setBrandKit({ ...brandKit, logoUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleToggleSocial = async (platform: SocialPlatform, currentlyConnected: boolean) => {
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          socialToggle: { platform, connect: !currentlyConnected },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error("Failed");
      setSocialAccounts(data.socialAccounts || []);
      toast({
        title: !currentlyConnected ? "Account connected" : "Account disconnected",
        variant: "success",
      });
    } catch {
      toast({ title: "Could not update social account", variant: "error" });
    }
  };

  const handlePlanCheckout = async (planTier: PlanTier) => {
    setUpgradingTier(planTier);
    try {
      const billingInterval: BillingInterval = yearly ? "YEARLY" : "MONTHLY";
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planTier, billingInterval }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Checkout failed");
      setUser(data.user);
      if (data.transaction) {
        setTransactions((prev) => [data.transaction, ...prev]);
      }
      toast({
        title: `Switched to ${planTier} Plan!`,
        description:
          data.mode === "demo"
            ? "Updated instantly in Demo Billing mode & replenished monthly credits."
            : "Stripe subscription activated.",
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "Plan update failed",
        description: err instanceof Error ? err.message : "Try again",
        variant: "error",
      });
    } finally {
      setUpgradingTier(null);
    }
  };

  const handleTopUp = async () => {
    setUpgradingTier("TOPUP");
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topUpCredits: 25 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Top-up failed");
      setUser(data.user);
      if (data.transaction) {
        setTransactions((prev) => [data.transaction, ...prev]);
      }
      toast({
        title: "+25 Video Credits Added!",
        description: `New balance: ${data.user.credits} credits.`,
        variant: "success",
      });
    } catch {
      toast({ title: "Credit top-up failed", variant: "error" });
    } finally {
      setUpgradingTier(null);
    }
  };

  return (
    <AppShell user={user}>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight">
              Settings, Brand Kit & Billing
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Customize your creator identity, connect social accounts, and manage Stripe credits.
            </p>
          </div>

          <div className="inline-flex items-center p-1 rounded-2xl border border-border bg-card">
            {(
              [
                { id: "brand", label: "Brand Kit", icon: Palette },
                { id: "apikeys", label: "AI API Keys", icon: KeyRound },
                { id: "accounts", label: "Social Accounts", icon: Link2 },
                { id: "billing", label: "Billing & Credits", icon: CreditCard },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={cn(
                    "flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all",
                    tab === t.id
                      ? "bg-violet-600 text-white shadow"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Icon className="w-4 h-4" />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {loading ? (
          <Skeleton className="h-[460px] w-full" />
        ) : (
          <>
            {/* TAB 1: BRAND KIT */}
            {tab === "brand" && brandKit && (
              <div className="grid lg:grid-cols-12 gap-6">
                <form
                  onSubmit={handleSaveBrandKit}
                  className="lg:col-span-7 rounded-2xl border border-border bg-card p-6 space-y-5"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="font-display font-bold text-lg">Brand Identity</h2>
                    <Badge>Applied to all clips</Badge>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-semibold text-muted-foreground">
                        Brand Kit Name
                      </label>
                      <input
                        type="text"
                        value={brandKit.name}
                        onChange={(e) => setBrandKit({ ...brandKit, name: e.target.value })}
                        className="mt-1.5 w-full h-10 px-3 rounded-xl border border-input bg-background text-sm"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-muted-foreground">
                        Watermark Handle / Text
                      </label>
                      <input
                        type="text"
                        value={brandKit.watermarkText}
                        onChange={(e) =>
                          setBrandKit({ ...brandKit, watermarkText: e.target.value })
                        }
                        className="mt-1.5 w-full h-10 px-3 rounded-xl border border-input bg-background text-sm"
                      />
                    </div>
                  </div>

                  {/* Watermark Logo Upload */}
                  <div>
                    <label className="text-xs font-semibold text-muted-foreground">
                      Watermark Logo (PNG / SVG)
                    </label>
                    <div className="mt-1.5 flex items-center gap-3">
                      <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-border bg-background hover:bg-secondary cursor-pointer text-xs font-semibold">
                        <Upload className="w-3.5 h-3.5 text-violet-400" />
                        Upload Logo
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => handleLogoUpload(e.target.files?.[0] || null)}
                        />
                      </label>
                      {brandKit.logoUrl && (
                        <>
                          <img
                            src={brandKit.logoUrl}
                            alt="Uploaded logo"
                            className="h-9 w-auto rounded border border-border bg-slate-950 p-1"
                          />
                          <button
                            type="button"
                            onClick={() => setBrandKit({ ...brandKit, logoUrl: null })}
                            className="text-xs text-rose-400 hover:underline"
                          >
                            Remove
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Font & Watermark Position */}
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-semibold text-muted-foreground">
                        Brand Font Family
                      </label>
                      <select
                        value={brandKit.fontFamily}
                        onChange={(e) => setBrandKit({ ...brandKit, fontFamily: e.target.value })}
                        className="mt-1.5 w-full h-10 px-3 rounded-xl border border-input bg-background text-sm"
                      >
                        {BRAND_FONTS.map((f) => (
                          <option key={f} value={f}>
                            {f}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-muted-foreground">
                        Watermark Position
                      </label>
                      <select
                        value={brandKit.watermarkPosition}
                        onChange={(e) =>
                          setBrandKit({
                            ...brandKit,
                            watermarkPosition: e.target
                              .value as BrandKitRecord["watermarkPosition"],
                          })
                        }
                        className="mt-1.5 w-full h-10 px-3 rounded-xl border border-input bg-background text-sm"
                      >
                        <option value="top-left">Top Left</option>
                        <option value="top-right">Top Right</option>
                        <option value="bottom-left">Bottom Left</option>
                        <option value="bottom-right">Bottom Right</option>
                      </select>
                    </div>
                  </div>

                  {/* Brand Colors */}
                  <div className="grid grid-cols-3 gap-3">
                    {(
                      [
                        { key: "primaryColor", label: "Primary Color" },
                        { key: "secondaryColor", label: "Secondary Color" },
                        { key: "captionAccent", label: "Active Word Pop" },
                      ] as const
                    ).map((item) => (
                      <div key={item.key} className="rounded-xl border border-border bg-background p-3">
                        <label className="text-[11px] font-semibold text-muted-foreground block mb-2">
                          {item.label}
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={brandKit[item.key]}
                            onChange={(e) =>
                              setBrandKit({ ...brandKit, [item.key]: e.target.value })
                            }
                            className="w-8 h-8 rounded cursor-pointer border-0 bg-transparent"
                          />
                          <span className="text-xs font-mono uppercase">{brandKit[item.key]}</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Opacity Slider */}
                  <div>
                    <div className="flex justify-between text-xs font-semibold mb-1">
                      <span className="text-muted-foreground">Watermark Opacity</span>
                      <span className="font-mono">{Math.round(brandKit.watermarkOpacity * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.2}
                      max={1}
                      step={0.05}
                      value={brandKit.watermarkOpacity}
                      onChange={(e) =>
                        setBrandKit({
                          ...brandKit,
                          watermarkOpacity: parseFloat(e.target.value),
                        })
                      }
                      className="w-full accent-violet-500"
                    />
                  </div>

                  <div className="pt-2">
                    <Button type="submit" disabled={savingBrand}>
                      {savingBrand ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Save className="w-4 h-4" />
                      )}
                      Save Brand Kit
                    </Button>
                  </div>
                </form>

                {/* Live 9:16 Brand Preview */}
                <div className="lg:col-span-5 rounded-2xl border border-border bg-card p-6 flex flex-col items-center justify-center">
                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-4">
                    Live 9:16 Brand Kit Preview
                  </p>
                  <div
                    className="w-[230px] aspect-[9/16] rounded-[1.75rem] border-4 border-slate-800 bg-gradient-to-b from-slate-900 via-indigo-950 to-slate-950 relative overflow-hidden shadow-2xl"
                    style={{ fontFamily: brandKit.fontFamily }}
                  >
                    <div
                      className={cn(
                        "absolute z-10",
                        brandKit.watermarkPosition === "top-left" && "top-3 left-3",
                        brandKit.watermarkPosition === "top-right" && "top-3 right-3",
                        brandKit.watermarkPosition === "bottom-left" && "bottom-12 left-3",
                        brandKit.watermarkPosition === "bottom-right" && "bottom-12 right-3"
                      )}
                      style={{ opacity: brandKit.watermarkOpacity }}
                    >
                      {brandKit.logoUrl ? (
                        <img
                          src={brandKit.logoUrl}
                          alt="Brand logo preview"
                          className="h-6 w-auto rounded object-contain"
                        />
                      ) : (
                        <span
                          className="px-2 py-0.5 rounded text-[10px] font-bold text-white"
                          style={{ backgroundColor: brandKit.primaryColor }}
                        >
                          {brandKit.watermarkText}
                        </span>
                      )}
                    </div>

                    <div className="absolute top-12 inset-x-3">
                      <div
                        className="rounded-lg bg-black/75 border px-2.5 py-1.5 text-center"
                        style={{ borderColor: brandKit.primaryColor }}
                      >
                        <p className="text-[10px] font-extrabold text-white">
                          Your Branded Hook Title Here
                        </p>
                      </div>
                    </div>

                    <div className="absolute bottom-14 inset-x-3 text-center">
                      <span className="text-lg font-black uppercase text-white mr-1.5">
                        VIRAL
                      </span>
                      <span
                        className="text-lg font-black uppercase"
                        style={{ color: brandKit.captionAccent }}
                      >
                        CLIPS
                      </span>
                    </div>

                    <div className="absolute bottom-3 inset-x-0 flex justify-center">
                      <span
                        className="px-3 py-1 rounded-full text-[9px] font-bold text-white"
                        style={{ backgroundColor: brandKit.primaryColor }}
                      >
                        Follow for Part 2
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 1B: AI API KEYS (BYOK) */}
            {tab === "apikeys" && (
              <div className="rounded-2xl border border-border bg-card p-6">
                <div className="mb-5">
                  <h2 className="font-display font-bold text-lg text-foreground">
                    AI API Keys (Transcript Thật · Dịch Chuẩn Ngữ Cảnh · Lồng Tiếng Studio)
                  </h2>
                  <p className="text-xs text-muted-foreground mt-1">
                    Nhập trực tiếp trên web mà không cần sửa `.env` hay deploy lại Vercel.
                  </p>
                </div>
                <ApiKeysForm />
              </div>
            )}

            {/* TAB 2: CONNECTED SOCIAL ACCOUNTS */}
            {tab === "accounts" && (
              <div className="grid sm:grid-cols-2 gap-4">
                {SOCIAL_PLATFORMS.map((plat) => {
                  const acc = socialAccounts.find((a) => a.platform === plat.id);
                  const connected = Boolean(acc?.connected);
                  return (
                    <div
                      key={plat.id}
                      className="rounded-2xl border border-border bg-card p-5 flex items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span
                            className={cn(
                              "px-2.5 py-0.5 rounded-full text-xs font-bold border",
                              plat.bgClass
                            )}
                          >
                            {plat.name}
                          </span>
                          {connected && (
                            <span className="text-[11px] text-emerald-400 font-semibold inline-flex items-center gap-1">
                              <Check className="w-3 h-3" /> Connected
                            </span>
                          )}
                        </div>
                        <p className="text-sm font-bold text-foreground">
                          {connected ? acc?.handle : "Not linked yet"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {connected
                            ? `${acc?.followersLabel} • Ready for auto-publishing`
                            : `Connect your ${plat.name} OAuth account to auto-schedule clips`}
                        </p>
                      </div>

                      <Button
                        size="sm"
                        variant={connected ? "outline" : "primary"}
                        onClick={() => handleToggleSocial(plat.id, connected)}
                      >
                        {connected ? "Disconnect" : "Connect OAuth"}
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* TAB 3: BILLING & CREDITS */}
            {tab === "billing" && user && (
              <div className="space-y-6">
                {/* Credit Meter Banner */}
                <div className="rounded-2xl border border-violet-500/30 bg-gradient-to-r from-violet-600/12 via-card to-cyan-500/10 p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
                  <div className="space-y-2 flex-1">
                    <div className="flex items-center gap-2">
                      <Badge className="bg-violet-500/15 text-violet-400 border-violet-500/30">
                        <Crown className="w-3 h-3" /> {user.planTier} Plan ({user.billingInterval})
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        1 credit = 1 video up to 20 mins
                      </span>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="font-display font-extrabold text-3xl text-foreground">
                        {user.credits}
                      </span>
                      <span className="text-sm text-muted-foreground">
                        / {user.monthlyCreditLimit} monthly credits remaining
                      </span>
                    </div>
                    <div className="h-2.5 max-w-md rounded-full bg-secondary overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-400"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.round((user.credits / Math.max(1, user.monthlyCreditLimit)) * 100)
                          )}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <Button
                      variant="outline"
                      onClick={handleTopUp}
                      disabled={upgradingTier === "TOPUP"}
                    >
                      {upgradingTier === "TOPUP" ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Coins className="w-4 h-4 text-amber-400" />
                      )}
                      Top Up +25 Credits ($19)
                    </Button>
                  </div>
                </div>

                {/* Plan Switcher */}
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-display font-bold text-lg">Subscription Plans</h2>
                    <div className="inline-flex items-center gap-2 p-1 rounded-xl border border-border bg-card text-xs font-semibold">
                      <button
                        onClick={() => setYearly(false)}
                        className={cn(
                          "px-3 py-1.5 rounded-lg",
                          !yearly ? "bg-violet-600 text-white" : "text-muted-foreground"
                        )}
                      >
                        Monthly
                      </button>
                      <button
                        onClick={() => setYearly(true)}
                        className={cn(
                          "px-3 py-1.5 rounded-lg flex items-center gap-1.5",
                          yearly ? "bg-violet-600 text-white" : "text-muted-foreground"
                        )}
                      >
                        Yearly
                        <span className="px-1.5 py-0.5 rounded bg-emerald-400 text-slate-950 text-[10px] font-black">
                          -60%
                        </span>
                      </button>
                    </div>
                  </div>

                  <div className="grid md:grid-cols-3 gap-4">
                    {PRICING_PLANS.map((plan) => {
                      const isCurrent = user.planTier === plan.tier;
                      const price = yearly ? plan.yearlyPrice : plan.monthlyPrice;
                      return (
                        <div
                          key={plan.tier}
                          className={cn(
                            "rounded-2xl border p-5 flex flex-col justify-between",
                            isCurrent
                              ? "border-violet-500 bg-violet-500/10"
                              : "border-border bg-card"
                          )}
                        >
                          <div>
                            <div className="flex items-center justify-between">
                              <h3 className="font-display font-bold text-lg">{plan.name}</h3>
                              {isCurrent && (
                                <Badge className="bg-emerald-500/15 text-emerald-400 border-emerald-500/30">
                                  Current
                                </Badge>
                              )}
                            </div>
                            <p className="font-display font-extrabold text-3xl mt-3">
                              ${price}
                              <span className="text-xs font-normal text-muted-foreground">/mo</span>
                            </p>
                            <p className="text-xs font-semibold text-violet-400 mt-1">
                              {plan.credits} credits / month
                            </p>
                            <ul className="mt-4 space-y-2 text-xs text-muted-foreground">
                              {plan.features.slice(0, 4).map((f) => (
                                <li key={f} className="flex items-start gap-2">
                                  <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                                  <span>{f}</span>
                                </li>
                              ))}
                            </ul>
                          </div>

                          <Button
                            size="sm"
                            variant={isCurrent ? "outline" : "primary"}
                            disabled={upgradingTier === plan.tier}
                            onClick={() => handlePlanCheckout(plan.tier)}
                            className="mt-5 w-full"
                          >
                            {upgradingTier === plan.tier ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Sparkles className="w-3.5 h-3.5" />
                            )}
                            {isCurrent ? "Renew / Switch Interval" : `Upgrade to ${plan.name}`}
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Credit Usage History */}
                <div className="rounded-2xl border border-border bg-card overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-border flex items-center justify-between">
                    <h3 className="font-display font-bold text-sm">Credit Usage History</h3>
                    <span className="text-xs text-muted-foreground">
                      {transactions.length} transactions
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-secondary/40 text-muted-foreground uppercase text-[10px]">
                        <tr>
                          <th className="px-5 py-3">Description</th>
                          <th className="px-5 py-3">Type</th>
                          <th className="px-5 py-3">Credits</th>
                          <th className="px-5 py-3">Balance After</th>
                          <th className="px-5 py-3">Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/70">
                        {transactions.map((tx) => (
                          <tr key={tx.id} className="hover:bg-secondary/20">
                            <td className="px-5 py-3 font-medium text-foreground">
                              {tx.description}
                            </td>
                            <td className="px-5 py-3 text-muted-foreground">{tx.type}</td>
                            <td
                              className={cn(
                                "px-5 py-3 font-mono font-bold",
                                tx.amount > 0 ? "text-emerald-400" : "text-rose-400"
                              )}
                            >
                              {tx.amount > 0 ? `+${tx.amount}` : tx.amount}
                            </td>
                            <td className="px-5 py-3 font-mono">{tx.balanceAfter}</td>
                            <td className="px-5 py-3 text-muted-foreground">
                              {new Date(tx.createdAt).toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Environment Capabilities Diagnostics */}
                {capabilities && (
                  <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
                    <h3 className="font-display font-bold text-sm flex items-center gap-2">
                      <Server className="w-4 h-4 text-cyan-400" />
                      Runtime Infrastructure Status
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
                      {[
                        { label: "Database", val: capabilities.database },
                        { label: "AI Engine", val: capabilities.ai },
                        { label: "Job Queue", val: capabilities.queue },
                        { label: "Storage", val: capabilities.storage },
                        { label: "Billing", val: capabilities.stripe },
                        { label: "FFmpeg", val: capabilities.ffmpeg ? "detected" : "fallback" },
                      ].map((item) => (
                        <div
                          key={item.label}
                          className="rounded-xl border border-border bg-background p-2.5"
                        >
                          <p className="text-[10px] uppercase text-muted-foreground">
                            {item.label}
                          </p>
                          <p className="font-mono font-bold text-foreground mt-0.5">{item.val}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background p-8">
          <Skeleton className="h-[500px] w-full max-w-6xl mx-auto" />
        </div>
      }
    >
      <SettingsContent />
    </Suspense>
  );
}
