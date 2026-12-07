import { ModulePlaceholder } from "@/components/layout/ModulePlaceholder";

export default function CampaignsPage() {
  return (
    <ModulePlaceholder
      title="Campaigns"
      description="Create and track WhatsApp, SMS, and Email broadcast campaigns with revenue attribution."
      apiEndpoint="/api/v1/campaigns"
    />
  );
}
