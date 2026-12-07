import { ModulePlaceholder } from "@/components/layout/ModulePlaceholder";

export default function WhatsappChatPage() {
  return (
    <ModulePlaceholder
      title="Whatsapp Chat"
      description="Two-way WhatsApp inbox for replying to customer messages and tracking conversation threads."
      apiEndpoint="/api/v1/whatsapp-chat"
    />
  );
}
