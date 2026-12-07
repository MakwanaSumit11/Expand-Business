import { ModulePlaceholder } from "@/components/layout/ModulePlaceholder";

export default function QrCodePage() {
  return (
    <ModulePlaceholder
      title="QR Code"
      description="Generate branded table/counter QR codes for check-in, loyalty lookup, and feedback."
      apiEndpoint="/api/v1/qr-code"
    />
  );
}
