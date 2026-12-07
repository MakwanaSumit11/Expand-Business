import { ModulePlaceholder } from "@/components/layout/ModulePlaceholder";

export default function SettingsPage() {
  return (
    <ModulePlaceholder
      title="Settings & Credits"
      description="Configure Business Hours, store branding (logo & banner), and refill SMS/Email/WhatsApp credits."
      apiEndpoint="/api/v1/merchants"
    />
  );
}
