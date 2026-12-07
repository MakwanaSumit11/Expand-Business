import { ModulePlaceholder } from "@/components/layout/ModulePlaceholder";

export default function CustomerInsightsPage() {
  return (
    <ModulePlaceholder
      title="Customer insights"
      description="Customer directory, lifecycle segmentation (New, Active, At-Risk, Lapsed), and visit history."
      apiEndpoint="/api/v1/customer-insights"
    />
  );
}
