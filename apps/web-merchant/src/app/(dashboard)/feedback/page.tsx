import { ModulePlaceholder } from "@/components/layout/ModulePlaceholder";

export default function FeedbackPage() {
  return (
    <ModulePlaceholder
      title="Feedback"
      description="Post-visit ratings, negative feedback alerts, and smart routing to Google Reviews."
      apiEndpoint="/api/v1/feedback"
    />
  );
}
