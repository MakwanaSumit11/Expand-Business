import { ModulePlaceholder } from "@/components/layout/ModulePlaceholder";

export default function MembershipPage() {
  return (
    <ModulePlaceholder
      title="Membership"
      description="Paid VIP membership tiers, subscription passes, and member wallet perks."
      apiEndpoint="/api/v1/membership"
    />
  );
}
