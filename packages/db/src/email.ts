export interface DailySummaryEmailPayload {
  merchantId: string;
  merchantName: string;
  recipientEmail: string;
  currency: string;
  today?: {
    sales: number;
    orders: number;
    customers: number;
    rewardsRedeemed: number;
  };
  yesterday: {
    sales: number;
    orders: number;
    customers: number;
    rewardsRedeemed: number;
  };
  capturePercent30d: number;
  requestedAt: string;
}

/**
 * Dispatches the merchant summary email via Resend when RESEND_API_KEY is configured,
 * or logs a sandbox preview in local development.
 */
export async function dispatchDailySummaryEmail(
  data: DailySummaryEmailPayload
): Promise<{ sentViaResend: boolean; errorMessage?: string }> {
  const subject = `${data.merchantName} — Business Summary Report`;
  const todaySection = data.today
    ? `
      <h3>Today's Highlights</h3>
      <p><strong>Sales:</strong> ${data.currency} ${data.today.sales}</p>
      <p><strong>Orders:</strong> ${data.today.orders}</p>
      <p><strong>Customers:</strong> ${data.today.customers}</p>
      <p><strong>Rewards Redeemed:</strong> ${data.today.rewardsRedeemed}</p>
    `
    : "";

  const html = `
    <h2>${data.merchantName} Business Summary</h2>
    ${todaySection}
    <h3>Yesterday's Highlights</h3>
    <p><strong>Sales:</strong> ${data.currency} ${data.yesterday.sales}</p>
    <p><strong>Orders:</strong> ${data.yesterday.orders}</p>
    <p><strong>Customers:</strong> ${data.yesterday.customers}</p>
    <p><strong>Rewards Redeemed:</strong> ${data.yesterday.rewardsRedeemed}</p>
    <hr />
    <p><strong>30-day Mobile Capture Rate:</strong> ${data.capturePercent30d}%</p>
  `.trim();

  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (resendKey) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from:
          process.env.EMAIL_FROM?.trim() ||
          "Business Expand <onboarding@resend.dev>",
        to: [data.recipientEmail],
        subject,
        html,
      }),
    });

    if (!res.ok) {
      const bodyText = await res.text().catch(() => "");
      throw new Error(`Resend API error (${res.status}): ${bodyText}`);
    }

    console.log(
      `[email-reports] sent report to ${data.recipientEmail} via Resend`
    );
    return { sentViaResend: true };
  }

  console.log(
    `[email-reports] (sandbox) "${subject}" -> ${data.recipientEmail}`,
    {
      today: data.today,
      yesterday: data.yesterday,
      capturePercent30d: data.capturePercent30d,
    }
  );
  return { sentViaResend: false };
}
