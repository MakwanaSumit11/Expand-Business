export default async function CustomerFeedbackPage({
  params,
}: {
  params: Promise<{ storeSlug: string }>;
}) {
  const { storeSlug } = await params;

  return (
    <main className="p-6">
      <div className="rounded-2xl bg-white p-6 shadow-sm">
        <h1 className="text-xl font-bold text-slate-900">
          Rate your visit at {storeSlug}
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Partner 1: render 1–5 star selector; 4–5★ routes to Google Reviews,
          1–3★ submits internal feedback.
        </p>
      </div>
    </main>
  );
}
