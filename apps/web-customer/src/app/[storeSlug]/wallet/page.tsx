export default async function CustomerWalletPage({
  params,
}: {
  params: Promise<{ storeSlug: string }>;
}) {
  const { storeSlug } = await params;

  return (
    <main className="p-6">
      <div className="rounded-2xl bg-slate-900 p-6 text-white shadow-sm">
        <p className="text-xs uppercase tracking-wide text-teal-300">
          {storeSlug} Rewards
        </p>
        <h1 className="mt-2 text-2xl font-bold">0 PTS</h1>
        <p className="mt-1 text-xs text-slate-300">
          Digital loyalty card &amp; reward redemptions
        </p>
      </div>
    </main>
  );
}
