interface ModulePlaceholderProps {
  title: string;
  description: string;
  apiEndpoint: string;
}

export function ModulePlaceholder({
  title,
  description,
  apiEndpoint,
}: ModulePlaceholderProps) {
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>
        <p className="mt-1 text-sm text-slate-600">{description}</p>
      </div>

      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8">
        <p className="text-sm font-medium text-slate-700">
          Partner 1 (Frontend) implements UI here.
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Target API contract: <code className="rounded bg-slate-100 px-1.5 py-0.5">{apiEndpoint}</code>
        </p>
      </div>
    </div>
  );
}
