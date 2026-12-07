import { ModulePlaceholder } from "@/components/layout/ModulePlaceholder";

export default function AutoCampaignsPage() {
  return (
    <ModulePlaceholder
      title="Auto Campaigns"
      description="Configure up to 5 automated lifecycle journeys: Welcome, Birthday, Anniversary, Win-back, and Post-Visit."
      apiEndpoint="/api/v1/auto-campaigns"
    />
  );
}
