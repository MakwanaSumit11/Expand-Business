import { ModulePlaceholder } from "@/components/layout/ModulePlaceholder";

export default function SmartInsightsPage() {
  return (
    <ModulePlaceholder
      title="Smart Insights"
      description="Actionable retention alerts, capture rate warnings, and AI/rule-based recommendations."
      apiEndpoint="/api/v1/smart-insights"
    />
  );
}
