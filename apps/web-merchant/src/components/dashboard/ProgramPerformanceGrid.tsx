import Link from "next/link";
import {
  Presentation,
  HeartHandshake,
  Megaphone,
  Smile,
  QrCode,
  UserPlus,
} from "lucide-react";
import type { DashboardBenchmarksDto } from "@business-expand/shared";

interface ProgramCardConfig {
  title: string;
  href: string;
  ctaLabel: string;
  bgClass: string;
  borderClass: string;
  metricBorderClass: string;
  Icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  metrics: { value: string; label: string }[];
}

function formatCurrency(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(0)}`;
  }
}

export function ProgramPerformanceGrid({
  programs,
  currency = "INR",
}: {
  programs: DashboardBenchmarksDto["programs"] | null;
  currency?: string;
}) {
  const loyalty = programs?.loyalty ?? {
    redemptions: 0,
    redemptionRate: 0,
    estRevenueGain: 0,
  };
  const campaign = programs?.campaign ?? {
    totalSent: 0,
    customersVisited: 0,
    approxRevenueGain: 0,
  };
  const feedback = programs?.feedback ?? {
    totalFeedbacks: 0,
    averageRating: 0,
    negativePercent: 0,
  };
  const autoCampaign = programs?.autoCampaign ?? {
    activeCount: 0,
    totalCount: 5,
    customersVisited: 0,
    approxRevenueGain: 0,
  };
  const qrCodes = programs?.qrCodes ?? {
    activeCount: 0,
    customersCaptured: 0,
    approxRevenue: 0,
  };
  const referral = programs?.referral ?? {
    potentialCustomers: 0,
    newCustomers: 0,
    approxRevenue: 0,
  };

  const cards: ProgramCardConfig[] = [
    {
      title: "Loyalty",
      href: "/loyalty",
      ctaLabel: "View More",
      bgClass: "bg-[#FFF7ED]",
      borderClass: "border-[#FDE8D3]",
      metricBorderClass: "border-[#FDE8D3]",
      Icon: HeartHandshake,
      metrics: [
        { value: String(loyalty.redemptions), label: "No. of Redemptions" },
        { value: `${loyalty.redemptionRate}%`, label: "Redemption Rate" },
        {
          value: formatCurrency(loyalty.estRevenueGain, currency),
          label: "Est. Revenue Gain",
        },
      ],
    },
    {
      title: "Campaign",
      href: "/campaigns",
      ctaLabel: "View More",
      bgClass: "bg-[#F1F7FF]",
      borderClass: "border-[#DCE8FA]",
      metricBorderClass: "border-[#E2EEFD]",
      Icon: Megaphone,
      metrics: [
        { value: String(campaign.totalSent), label: "Total Sent" },
        { value: String(campaign.customersVisited), label: "Customer's Visited" },
        {
          value: formatCurrency(campaign.approxRevenueGain, currency),
          label: "Approx. Revenue Gain",
        },
      ],
    },
    {
      title: "Feedback",
      href: "/feedback",
      ctaLabel: "View More",
      bgClass: "bg-[#EDFCF3]",
      borderClass: "border-[#D3F3DF]",
      metricBorderClass: "border-[#D8F5E3]",
      Icon: Smile,
      metrics: [
        { value: String(feedback.totalFeedbacks), label: "Total Feedbacks" },
        {
          value: feedback.averageRating ? feedback.averageRating.toFixed(1) : "0",
          label: "Average Rating",
        },
        { value: `${feedback.negativePercent}%`, label: "Negative Feedback" },
      ],
    },
    {
      title: "Auto-campaign",
      href: "/auto-campaigns",
      ctaLabel: "View More",
      bgClass: "bg-[#F3F6FF]",
      borderClass: "border-[#E1E7FF]",
      metricBorderClass: "border-[#E6ECFF]",
      Icon: Megaphone,
      metrics: [
        {
          value: `${autoCampaign.activeCount} / ${autoCampaign.totalCount}`,
          label: "Currently Active",
        },
        {
          value: String(autoCampaign.customersVisited),
          label: "Customers visited",
        },
        {
          value: formatCurrency(autoCampaign.approxRevenueGain, currency),
          label: "Approx. Revenue Gain",
        },
      ],
    },
    {
      title: "QR Codes",
      href: "/qr-code",
      ctaLabel: qrCodes.activeCount > 0 ? "View More" : "Create your first QR",
      bgClass: "bg-[#ECFEFC]",
      borderClass: "border-[#CCFBF1]",
      metricBorderClass: "border-[#D5FAF4]",
      Icon: QrCode,
      metrics: [
        { value: String(qrCodes.activeCount), label: "Active QR codes" },
        {
          value: String(qrCodes.customersCaptured),
          label: "Customers captured",
        },
        {
          value: formatCurrency(qrCodes.approxRevenue, currency),
          label: "Approx. Revenue",
        },
      ],
    },
    {
      title: "Referral",
      href: "/referrals",
      ctaLabel: "View More",
      bgClass: "bg-[#FFF1F3]",
      borderClass: "border-[#FFE0E6]",
      metricBorderClass: "border-[#FFE5EA]",
      Icon: UserPlus,
      metrics: [
        {
          value: String(referral.potentialCustomers),
          label: "Potential Customers",
        },
        { value: String(referral.newCustomers), label: "New Customers" },
        {
          value: formatCurrency(referral.approxRevenue, currency),
          label: "Approx. Revenue",
        },
      ],
    },
  ];

  return (
    <section className="space-y-4 pt-1">
      <div className="flex items-center gap-2">
        <Presentation className="h-4 w-4 text-slate-700" strokeWidth={1.75} />
        <h2 className="text-[15px] font-semibold text-slate-900">
          See how your programs are performing
        </h2>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {cards.map((card) => {
          const Icon = card.Icon;
          return (
            <div
              key={card.title}
              className={`rounded-2xl border ${card.borderClass} ${card.bgClass} p-5`}
            >
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Icon className="h-4 w-4 text-slate-800" strokeWidth={1.8} />
                  <h3 className="text-[14px] font-semibold text-slate-900">
                    {card.title}
                  </h3>
                </div>
                <Link
                  href={card.href}
                  className="text-[12.5px] font-medium text-slate-800 underline underline-offset-4 hover:text-slate-950"
                >
                  {card.ctaLabel}
                </Link>
              </div>

              <div className="grid grid-cols-3 gap-3">
                {card.metrics.map((metric) => (
                  <div
                    key={metric.label}
                    className={`rounded-xl border ${card.metricBorderClass} bg-white px-4 py-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.02)]`}
                  >
                    <div className="text-[21px] leading-tight font-bold text-slate-900">
                      {metric.value}
                    </div>
                    <div className="mt-1.5 text-[11.5px] leading-snug text-[#475569]">
                      {metric.label}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
