import { ModulePlaceholder } from "@/components/layout/ModulePlaceholder";

export default function LoyaltyPage() {
  return (
    <ModulePlaceholder
      title="Activate Loyalty"
      description="Choose Cashback (Basic / Lifetime Spent), Amount Spent, or Visit Made with live mobile preview."
      apiEndpoint="/api/v1/loyalty"
    />
  );
}
