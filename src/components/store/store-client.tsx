"use client";

import React, { useMemo, useState } from "react";
import {
  Cpu,
  ShoppingCart,
  CheckCircle2,
  Package,
  Search,
  Plus,
  Minus,
  Trash2,
  ShieldCheck,
  Truck,
  X,
} from "lucide-react";
import { PortalNavbar } from "@/components/shared/portal-navbar";
import { GroupFooter } from "@/components/shared/group-footer";
import { FaqSection } from "@/components/shared/faq-section";
import { FeedbackShowcase } from "@/components/shared/feedback-showcase";
import { RazorpayPayButton } from "@/components/shared/razorpay-pay-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BUSINESS } from "@/config/business";
import { formatINR, cn } from "@/lib/utils";
import type { FAQItem, FeedbackItem, Product } from "@/types";
import { useToast } from "@/components/ui/toast";

interface CartItem {
  product: Product;
  qty: number;
}

const SAMPLE_ORDER_STATUS: Record<string, { title: string; stage: string; progress: number; updated: string }> = {
  "DIT-HW-1088": {
    title: "Custom Coding & Engineering Desktop Build",
    stage: "In Development / Hardware Assembly",
    progress: 55,
    updated: "24 Dec 2026 · Running MemTest86 & thermal burn-in",
  },
  "DIT-PRJ-2041": {
    title: "Cold-Chain IoT Telemetry Node (14 units)",
    stage: "Testing & QA",
    progress: 80,
    updated: "22 Dec 2026 · Passed 48-hr MQTT reconnect stress test",
  },
};

export function StoreClient({
  products: rawProducts,
  faqs: rawFaqs,
  feedbackItems = [],
}: {
  products: Product[];
  faqs: FAQItem[];
  feedbackItems?: FeedbackItem[];
}) {
  const products = useMemo(() => rawProducts.filter((p) => p.isVisible !== false), [rawProducts]);
  const faqs = useMemo(() => rawFaqs.filter((f) => f.isVisible !== false), [rawFaqs]);
  const { toast } = useToast();
  const [category, setCategory] = useState<string>("all");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [buyer, setBuyer] = useState({ name: "", email: "", phone: "" });
  const [trackCode, setTrackCode] = useState("DIT-HW-1088");
  const [trackResult, setTrackResult] = useState<{
    found: boolean;
    orderNumber: string;
    title?: string;
    stage?: string;
    progress?: number;
    updated?: string;
  } | null>(null);

  const visibleProducts = useMemo(() => {
    if (category === "all") return products;
    if (category === "pc-laptops") return products.filter((p) => p.category === "custom-pc" || p.category === "laptop");
    return products.filter((p) => p.category === category);
  }, [products, category]);

  const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);
  const cartTotal = cart.reduce((sum, item) => sum + item.product.price * item.qty, 0);

  function addToCart(product: Product) {
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, qty: i.qty + 1 } : i
        );
      }
      return [...prev, { product, qty: 1 }];
    });
    toast({ title: "Added to cart", description: product.name, kind: "success" });
    setCartOpen(true);
  }

  function updateQty(productId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((i) => (i.product.id === productId ? { ...i, qty: i.qty + delta } : i))
        .filter((i) => i.qty > 0)
    );
  }

  function handleTrackLookup(e: React.FormEvent) {
    e.preventDefault();
    const key = trackCode.trim().toUpperCase();
    const match = SAMPLE_ORDER_STATUS[key];
    if (match) {
      setTrackResult({ found: true, orderNumber: key, ...match });
    } else {
      setTrackResult({ found: false, orderNumber: key });
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <PortalNavbar
        brandTitle="Dubey IT Hardware Store"
        brandHref="/store"
        accent="emerald"
        items={[
          { label: "Embedded Kits", href: "#embedded-kits" },
          { label: "Institute Lab Kits", href: "#lab-kits" },
          { label: "Custom PCs & Laptops", href: "#pcs" },
          { label: "Track Order", href: "#track" },
        ]}
        ctaLabel={cartCount > 0 ? `Cart (${cartCount})` : "Client Login"}
        ctaHref={cartCount > 0 ? "#catalog" : "/portal"}
      />

      {/* Store Hero */}
      <section className="bg-slate-950 text-white py-14 sm:py-18 relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-grid-dark opacity-60" />
        <div className="pointer-events-none absolute right-0 top-0 h-80 w-80 rounded-full bg-emerald-600/25 blur-[110px]" />

        <div className="container relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
          <div className="max-w-2xl space-y-4">
            <Badge variant="dark" className="border-emerald-400/40 text-emerald-200">
              Lab-Tested Hardware · Thane West Pickup &amp; Pan-India Shipping
            </Badge>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-[1.1]">
              Embedded Kits, College Lab Packs &amp;{" "}
              <span className="text-emerald-400">Custom PC Builds</span>
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Every Arduino, ESP32, STM32 kit and custom desktop is bench-tested before dispatch—with
              official Non-GST invoices and real warranty support.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <a
                href="#catalog"
                className="inline-flex h-11 items-center rounded-xl bg-emerald-600 px-6 text-sm font-semibold text-white hover:bg-emerald-500 transition-colors"
              >
                Shop Hardware Catalog
              </a>
              <button
                type="button"
                onClick={() => setCartOpen(true)}
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-5 text-sm font-semibold text-white hover:bg-slate-800"
              >
                <ShoppingCart className="h-4 w-4 text-emerald-400" />
                Cart ({cartCount}) · {formatINR(cartTotal)}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 w-full lg:w-80">
            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
              <ShieldCheck className="h-5 w-5 text-emerald-400 mb-2" />
              <p className="text-sm font-bold">100% Pre-Tested</p>
              <p className="text-[11px] text-slate-400 mt-0.5">Every sensor &amp; board verified</p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4">
              <Truck className="h-5 w-5 text-teal-400 mb-2" />
              <p className="text-sm font-bold">Fast Dispatch</p>
              <p className="text-[11px] text-slate-400 mt-0.5">24–48 hrs for starter kits</p>
            </div>
          </div>
        </div>
      </section>

      {/* Catalog Filters + Grid */}
      <section id="catalog" className="py-14">
        <div className="container">
          <div id="embedded-kits" />
          <div id="lab-kits" />
          <div id="pcs" />

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
            <h2 className="text-2xl font-bold text-slate-900">Hardware &amp; Systems Catalog</h2>
            <div className="flex flex-wrap gap-2">
              {[
                { key: "all", label: "All Items" },
                { key: "embedded-kit", label: "Embedded Kits" },
                { key: "lab-kit", label: "Institute Lab Kits" },
                { key: "pc-laptops", label: "Custom PCs & Laptops" },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setCategory(tab.key)}
                  className={cn(
                    "rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-all",
                    category === tab.key
                      ? "border-emerald-600 bg-emerald-600 text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {visibleProducts.map((product) => (
              <div
                key={product.id}
                id={product.slug}
                className="flex flex-col rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm hover:shadow-md transition-shadow"
              >
                <div className="relative flex h-36 items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-950 p-6 text-white">
                  <Cpu className="h-14 w-14 text-emerald-400/80" />
                  {product.badge ? (
                    <span className="absolute top-3 left-3 rounded-full bg-emerald-500 px-2.5 py-0.5 text-[10px] font-bold text-slate-950">
                      {product.badge}
                    </span>
                  ) : null}
                  <span className="absolute bottom-3 right-3 rounded-md bg-black/50 px-2 py-0.5 text-[10px] font-mono text-emerald-200">
                    {product.inStock ? "IN STOCK" : "OUT OF STOCK"}
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-5 space-y-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                      {product.categoryLabel}
                    </p>
                    <h3 className="text-lg font-bold text-slate-900 mt-0.5">{product.name}</h3>
                    <p className="text-xs text-slate-600 mt-1">{product.shortDescription}</p>
                  </div>

                  <ul className="space-y-1 text-xs text-slate-700 flex-1">
                    {product.specs.slice(0, 3).map((spec) => (
                      <li key={spec} className="flex items-start gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{spec}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-[10px] uppercase text-slate-400">Standard Price</p>
                      <p className="text-xl font-bold text-slate-900">{formatINR(product.price)}</p>
                    </div>
                    <Button
                      variant="emerald"
                      size="sm"
                      disabled={!product.inStock}
                      onClick={() => addToCart(product)}
                    >
                      <ShoppingCart className="h-3.5 w-3.5" />
                      {product.inStock ? "Add to Cart" : "Out of Stock"}
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Order Tracking Lookup */}
      <section id="track" className="py-14 bg-white border-y border-slate-200">
        <div className="container max-w-2xl">
          <div className="text-center mb-6">
            <Badge variant="emerald" className="mb-2">
              Live Dispatch &amp; Build Status
            </Badge>
            <h2 className="text-2xl font-bold text-slate-900">Track Your Hardware Order</h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              Try sample order IDs <span className="font-mono text-slate-900">DIT-HW-1088</span> or{" "}
              <span className="font-mono text-slate-900">DIT-PRJ-2041</span>.
            </p>
          </div>

          <form onSubmit={handleTrackLookup} className="flex flex-col sm:flex-row gap-2.5">
            <Input
              value={trackCode}
              onChange={(e) => setTrackCode(e.target.value)}
              placeholder="Enter Order ID (e.g., DIT-HW-1088)"
              className="flex-1 font-mono"
            />
            <Button type="submit" variant="emerald">
              <Search className="h-4 w-4" />
              Check Status
            </Button>
          </form>

          {trackResult ? (
            <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-5">
              {trackResult.found ? (
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-mono text-emerald-700">{trackResult.orderNumber}</p>
                      <h3 className="font-bold text-slate-900">{trackResult.title}</h3>
                    </div>
                    <Badge variant="emerald">{trackResult.stage}</Badge>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-600 transition-all"
                      style={{ width: `${trackResult.progress}%` }}
                    />
                  </div>
                  <p className="text-xs text-slate-600">Latest update: {trackResult.updated}</p>
                </div>
              ) : (
                <p className="text-sm text-slate-600">
                  Order <span className="font-mono font-semibold">{trackResult.orderNumber}</span> not
                  found in quick lookup. Sign in to the{" "}
                  <a href="/portal" className="text-emerald-700 underline">
                    Client Dashboard
                  </a>{" "}
                  or WhatsApp {BUSINESS.phone}.
                </p>
              )}
            </div>
          ) : null}
        </div>
      </section>

      {/* Slide-over Cart Drawer */}
      {cartOpen ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs">
          <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div className="flex items-center gap-2 font-bold text-slate-900">
                <Package className="h-5 w-5 text-emerald-600" />
                Your Hardware Cart ({cartCount})
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {cart.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-12">
                  Your cart is empty. Add kits or custom PCs to checkout.
                </p>
              ) : (
                cart.map(({ product, qty }) => (
                  <div
                    key={product.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-900 truncate">{product.name}</p>
                      <p className="text-xs text-emerald-700 font-semibold mt-0.5">
                        {formatINR(product.price)} × {qty} = {formatINR(product.price * qty)}
                      </p>
                      <div className="mt-2 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => updateQty(product.id, -1)}
                          className="h-6 w-6 rounded border border-slate-300 inline-flex items-center justify-center hover:bg-slate-100"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="text-xs font-semibold w-5 text-center">{qty}</span>
                        <button
                          type="button"
                          onClick={() => updateQty(product.id, 1)}
                          className="h-6 w-6 rounded border border-slate-300 inline-flex items-center justify-center hover:bg-slate-100"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => updateQty(product.id, -qty)}
                      className="text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>

            {cart.length > 0 ? (
              <div className="border-t border-slate-200 p-5 space-y-3 bg-slate-50">
                <div className="space-y-2">
                  <Input
                    placeholder="Full Name / College Name"
                    value={buyer.name}
                    onChange={(e) => setBuyer({ ...buyer, name: e.target.value })}
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      type="email"
                      placeholder="Email for invoice"
                      value={buyer.email}
                      onChange={(e) => setBuyer({ ...buyer, email: e.target.value })}
                    />
                    <Input
                      placeholder="Phone / WhatsApp"
                      value={buyer.phone}
                      onChange={(e) => setBuyer({ ...buyer, phone: e.target.value })}
                    />
                  </div>
                </div>
                <div className="flex justify-between text-base font-bold text-slate-900 pt-1">
                  <span>Order Total (Non-GST)</span>
                  <span className="text-emerald-700">{formatINR(cartTotal)}</span>
                </div>
                <RazorpayPayButton
                  label={`Checkout ${formatINR(cartTotal)}`}
                  purposeType="store_order"
                  itemId={cart.map((c) => c.product.id).join(",")}
                  itemTitle={`Hardware Order (${cartCount} items)`}
                  amount={cartTotal}
                  totalFee={cartTotal}
                  cartItems={cart.map((c) => ({ productId: c.product.id, qty: c.qty }))}
                  payerName={buyer.name || "Store Customer"}
                  payerEmail={buyer.email || "buyer@dubeyitgroup.in"}
                  payerPhone={buyer.phone || undefined}
                  variant="emerald"
                  size="lg"
                  className="w-full"
                  onSuccess={() => {
                    setCart([]);
                    setCartOpen(false);
                  }}
                />
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      <FeedbackShowcase
        items={feedbackItems}
        verticalFilter="Store"
        title="Verified Buyer & College Lab Feedback"
        subtitle="Honest hardware kit and custom PC build reviews from engineers and polytechnics."
      />
      <FaqSection faqs={faqs} />
      <GroupFooter portalName={BUSINESS.entities.store} currentPath="/store" />
    </div>
  );
}
