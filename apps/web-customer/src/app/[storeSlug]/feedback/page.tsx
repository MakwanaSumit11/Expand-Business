"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  HeartHandshake,
  Phone,
  Send,
  Star,
} from "lucide-react";
import {
  SubmitFeedbackSchema,
  type PublicFeedbackResponseDto,
  type PublicStoreSummaryDto,
} from "@business-expand/shared";
import { publicApi } from "@/lib/public-api";

const RATING_LABELS = [
  "",
  "Needs improvement",
  "Below expectations",
  "It was okay",
  "Really good!",
  "Loved it!",
];

export default function CustomerFeedbackPage({
  params,
}: {
  params: Promise<{ storeSlug: string }>;
}) {
  const { storeSlug } = use(params);

  const [store, setStore] = useState<PublicStoreSummaryDto | null>(null);
  const [rating, setRating] = useState<number>(0);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [phone, setPhone] = useState("");
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PublicFeedbackResponseDto | null>(null);

  useEffect(() => {
    void publicApi
      .getStoreInfo(storeSlug)
      .then((res) => setStore(res.data.store))
      .catch(() => {
        // Store fallback if offline
      });
  }, [storeSlug]);

  const primaryColor = store?.primaryColor || "#0D9488";
  const storeName = store?.name || storeSlug.replace(/-/g, " ");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const parsed = SubmitFeedbackSchema.safeParse({
      rating,
      comment: comment.trim() || undefined,
      phone: phone.trim() || undefined,
    });
    if (!parsed.success) {
      setError("Please select a star rating between 1 and 5.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await publicApi.submitFeedback(storeSlug, parsed.data);
      setResult(res.data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not submit feedback."
      );
    } finally {
      setSubmitting(false);
    }
  }

  const displayStar = hoverRating || rating;

  return (
    <main className="flex min-h-screen flex-col justify-between px-4 py-6">
      <div className="space-y-4">
        <Link
          href={`/${encodeURIComponent(storeSlug)}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Check-in
        </Link>

        <div className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200">
          <div
            className="px-6 py-7 text-white"
            style={{ backgroundColor: primaryColor }}
          >
            <p className="text-[11px] font-semibold uppercase tracking-wider text-white/80">
              Quick Visit Feedback
            </p>
            <h1 className="mt-1 text-xl font-bold">{storeName}</h1>
            <p className="mt-1 text-xs text-white/85">
              Takes 10 seconds — your feedback helps us serve you better.
            </p>
          </div>

          {result ? (
            <div className="space-y-4 p-6 text-center">
              {result.feedback.routedTo === "GOOGLE_REVIEW" ? (
                <>
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                    <CheckCircle2 className="h-7 w-7" />
                  </div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Thank you for the {result.feedback.rating}★ rating!
                  </h2>
                  <p className="text-xs text-slate-600">
                    We&apos;re thrilled you enjoyed your visit at {storeName}.
                    {result.googleReviewUrl
                      ? " Would you share a quick review on Google?"
                      : ""}
                  </p>
                  {result.googleReviewUrl && (
                    <a
                      href={result.googleReviewUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-sm"
                      style={{ backgroundColor: primaryColor }}
                    >
                      <ExternalLink className="h-4 w-4" />
                      Leave a Google Review
                    </a>
                  )}
                </>
              ) : (
                <>
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-600">
                    <HeartHandshake className="h-7 w-7" />
                  </div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Thank you for sharing this with us
                  </h2>
                  <p className="text-xs leading-relaxed text-slate-600">
                    {result.message ||
                      "Your feedback has been sent directly to our store manager so we can make your next visit much better."}
                  </p>
                </>
              )}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5 p-6">
              <div className="text-center">
                <p className="text-sm font-semibold text-slate-800">
                  How was your experience today?
                </p>
                <div className="mt-3 flex items-center justify-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onMouseEnter={() => setHoverRating(star)}
                      onMouseLeave={() => setHoverRating(0)}
                      onClick={() => setRating(star)}
                      aria-label={`Rate ${star} stars`}
                      className="p-1 transition-transform hover:scale-110"
                    >
                      <Star
                        className={`h-9 w-9 ${
                          star <= displayStar
                            ? "fill-amber-400 text-amber-400"
                            : "fill-slate-100 text-slate-300"
                        }`}
                      />
                    </button>
                  ))}
                </div>
                <p className="mt-2 min-h-[18px] text-xs font-medium text-teal-700">
                  {displayStar ? RATING_LABELS[displayStar] : "Tap a star"}
                </p>
              </div>

              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                  {error}
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Comments (Optional)
                </label>
                <textarea
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Tell us what you loved or what we can improve..."
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-900 outline-none focus:border-teal-600"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Mobile Number (Optional)
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3 text-sm text-slate-900 outline-none focus:border-teal-600"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || rating === 0}
                className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95 disabled:opacity-50"
                style={{ backgroundColor: primaryColor }}
              >
                <Send className="h-4 w-4" />
                {submitting ? "Submitting..." : "Submit Feedback"}
              </button>
            </form>
          )}
        </div>
      </div>

      <p className="pt-8 text-center text-[11px] text-slate-400">
        Powered by{" "}
        <span className="font-semibold text-slate-500">Expand Business</span>
      </p>
    </main>
  );
}
