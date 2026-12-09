"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, QrCode, Store } from "lucide-react";
import { getPublicApiBaseUrl } from "@/lib/public-api";

interface PublicStoreItem {
  id: string;
  name: string;
  slug: string;
  primaryColor: string;
}

export default function CustomerHomePage() {
  const router = useRouter();
  const [slug, setSlug] = useState("");
  const [stores, setStores] = useState<PublicStoreItem[]>([]);

  useEffect(() => {
    let active = true;
    fetch(`${getPublicApiBaseUrl()}/api/v1/public`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { stores?: PublicStoreItem[] } | null) => {
        if (!active || !data?.stores) return;
        setStores(data.stores);
        if (data.stores[0]?.slug) {
          setSlug((prev) => prev || data.stores![0].slug);
        }
      })
      .catch(() => {
        // API offline; user can still enter slug manually
      });
    return () => {
      active = false;
    };
  }, []);

  function handleOpenStore(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = slug.trim().toLowerCase().replace(/\s+/g, "-");
    if (!cleaned) return;
    router.push(`/${encodeURIComponent(cleaned)}`);
  }

  return (
    <main className="flex min-h-screen flex-col justify-between px-4 py-8">
      <div className="space-y-5">
        <div className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200">
          <div className="bg-teal-600 px-6 pt-8 pb-10 text-white">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/20">
                <QrCode className="h-6 w-6" />
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-white/80">
                  Customer QR Microsite
                </p>
                <h1 className="text-xl font-bold leading-tight">
                  Business Expand
                </h1>
              </div>
            </div>
            <p className="mt-4 text-xs leading-relaxed text-white/90">
              Select your store below or enter its store slug to check in, view
              your loyalty wallet, and redeem rewards.
            </p>
          </div>

          <form
            onSubmit={handleOpenStore}
            className="-mt-4 space-y-4 rounded-t-3xl bg-white p-6"
          >
            {stores.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Your Stores
                </p>
                <div className="space-y-2">
                  {stores.map((s) => (
                    <Link
                      key={s.id}
                      href={`/${encodeURIComponent(s.slug)}`}
                      className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 hover:border-teal-500 hover:bg-teal-50/40"
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className="h-3 w-3 rounded-full"
                          style={{ backgroundColor: s.primaryColor || "#0D9488" }}
                        />
                        <span>{s.name}</span>
                      </div>
                      <span className="font-mono text-[11px] text-slate-500">
                        /{s.slug} →
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Or Enter Store Slug
              </label>
              <div className="relative">
                <Store className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="e.g. sumit-ki-dukan-0e10"
                  className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3 text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                />
              </div>
            </div>

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-teal-700"
            >
              Open Store Microsite
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>

      <p className="pt-8 text-center text-[11px] text-slate-400">
        Powered by{" "}
        <span className="font-semibold text-slate-500">Business Expand</span>
      </p>
    </main>
  );
}
