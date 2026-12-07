export default async function CustomerReferPage({
  params,
}: {
  params: Promise<{ storeSlug: string }>;
}) {
  const { storeSlug } = await params;

  return (
    <main className="p-6">
      <div className="rounded-2xl bg-white p-6 shadow-sm">
        <h1 className="text-xl font-bold text-slate-900">
          Refer friends to {storeSlug}
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Partner 1: display customer&apos;s unique referral code &amp; WhatsApp
          share button.
        </p>
      </div>
    </main>
  );
}
