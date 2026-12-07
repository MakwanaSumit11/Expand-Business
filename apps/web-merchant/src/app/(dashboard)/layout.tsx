import { Bell, User } from "lucide-react";
import { Sidebar } from "@/components/layout/Sidebar";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <div className="bg-amber-100 px-4 py-2 text-center text-xs font-medium text-amber-950">
        Verify your email address to keep your account secure.{" "}
        <button className="font-semibold underline">Resend</button>
      </div>

      <div className="flex flex-1">
        <Sidebar />
        <div className="flex flex-1 flex-col">
          <header className="flex h-14 items-center justify-end gap-3 border-b border-slate-200 bg-white px-6">
            <span className="text-xs font-medium text-teal-600">
              Customer life cycle
            </span>
            <button className="rounded-md border border-slate-200 p-2 text-slate-600 hover:bg-slate-50">
              <Bell className="h-4 w-4" />
            </button>
            <button className="rounded-md border border-slate-200 p-2 text-slate-600 hover:bg-slate-50">
              <User className="h-4 w-4" />
            </button>
          </header>

          <main className="flex-1 p-6">{children}</main>
        </div>
      </div>
    </div>
  );
}
