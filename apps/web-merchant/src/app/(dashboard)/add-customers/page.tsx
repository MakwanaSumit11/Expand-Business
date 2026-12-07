import { ModulePlaceholder } from "@/components/layout/ModulePlaceholder";

export default function AddCustomersPage() {
  return (
    <ModulePlaceholder
      title="Add customers"
      description="Add single customers, record manual bills, upload CSVs, or copy your POS webhook API key."
      apiEndpoint="/api/v1/add-customers"
    />
  );
}
