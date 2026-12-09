import { sendEmailMessage } from "./email.js";
import { sendSmsMessage } from "./sms.js";
import type { ProviderSendRequest, ProviderSendResult } from "./types.js";
import { sendWhatsappMessage } from "./whatsapp.js";

export type { ProviderSendRequest, ProviderSendResult } from "./types.js";

export async function dispatchMessageThroughProvider(
  req: ProviderSendRequest
): Promise<ProviderSendResult> {
  if (req.channel === "EMAIL") {
    return sendEmailMessage(req);
  }
  if (req.channel === "SMS") {
    return sendSmsMessage(req);
  }
  return sendWhatsappMessage(req);
}
