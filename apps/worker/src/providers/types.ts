import type { CreditChannelDto } from "@business-expand/shared";

export interface ProviderSendRequest {
  channel: CreditChannelDto;
  toPhone?: string | null;
  toEmail?: string | null;
  subject?: string;
  body: string;
}

export interface ProviderSendResult {
  success: boolean;
  sandbox: boolean;
  providerMsgId: string;
  errorMessage?: string;
}
