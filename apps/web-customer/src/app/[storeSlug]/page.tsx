export default async function StoreCheckinPage({
  params,
}: {
  params: Promise<{ storeSlug: string }>;
}) {
  const { storeSlug } = await params;

  return (
    <main className="p-6">
      <div className="rounded-2xl bg-white p-6 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-teal-600">
          QR Loyalty Check-In
        </p>
        <h1 className="mt-1 text-xl font-bold text-slate-900">
          Welcome to {storeSlug}
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Enter your mobile number to view your points, cashback, and rewards.
        </p>
      </div>
    </main>
  );
}
