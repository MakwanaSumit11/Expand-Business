import type {
  CampaignButtonInput,
  CreditChannelDto,
} from "@business-expand/shared";

export interface ProviderSendRequest {
  channel: CreditChannelDto;
  toPhone?: string | null;
  toEmail?: string | null;
  subject?: string;
  body: string;
  headerText?: string | null;
  footerText?: string | null;
  metaTemplateName?: string | null;
  mediaUrl?: string | null;
  buttons?: CampaignButtonInput[];
  useTemplate?: boolean;
  customerName?: string | null;
  storeName?: string;
}

export interface ProviderSendResult {
  success: boolean;
  sandbox: boolean;
  providerMsgId: string;
  errorMessage?: string;
}
