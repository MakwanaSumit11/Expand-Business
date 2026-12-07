import { ModulePlaceholder } from "@/components/layout/ModulePlaceholder";

export default function ReferralsPage() {
  return (
    <ModulePlaceholder
      title="Referrals"
      description="Word-of-mouth referral incentives, share links, and reward conversion tracking."
      apiEndpoint="/api/v1/referrals"
    />
  );
}
