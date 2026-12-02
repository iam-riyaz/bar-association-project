import { createHmac, randomBytes, timingSafeEqual } from "crypto";
import type {
  CreatePaymentOrderInput,
  PaymentGatewayProvider,
  PaymentOrderResult,
  VerifyPaymentSignatureInput,
} from "./index";

export class RazorpayGatewayProvider implements PaymentGatewayProvider {
  private readonly keyId: string;
  private readonly keySecret: string;
  private readonly webhookSecret: string;

  constructor() {
    this.keyId = process.env.RAZORPAY_KEY_ID ?? "";
    this.keySecret = process.env.RAZORPAY_KEY_SECRET ?? "dev_razorpay_test_secret";
    this.webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET ?? "dev_razorpay_webhook_secret";
  }

  async createOrder(input: CreatePaymentOrderInput): Promise<PaymentOrderResult> {
    if (this.keyId && process.env.RAZORPAY_KEY_SECRET) {
      const authHeader = Buffer.from(`${this.keyId}:${this.keySecret}`).toString("base64");
      const response = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          Authorization: `Basic ${authHeader}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: input.amountInPaise,
          currency: input.currency,
          receipt: input.receiptRef,
          notes: input.notes ?? {},
        }),
      });

      if (!response.ok) {
        throw new Error(`Razorpay order creation failed with status ${response.status}`);
      }

      const data = (await response.json()) as {
        id: string;
        amount: number;
        currency: "INR";
        status: string;
      };
      return {
        providerOrderId: data.id,
        amountInPaise: data.amount,
        currency: data.currency,
        status: data.status,
      };
    }

    // Deterministic test-mode order for local development without live Razorpay credentials
    return {
      providerOrderId: `order_test_${randomBytes(8).toString("hex")}`,
      amountInPaise: input.amountInPaise,
      currency: input.currency,
      status: "created",
    };
  }

  computePaymentSignature(orderId: string, paymentId: string): string {
    return createHmac("sha256", this.keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");
  }

  verifySignature(input: VerifyPaymentSignatureInput): boolean {
    const expected = this.computePaymentSignature(input.providerOrderId, input.providerPaymentId);
    const a = Buffer.from(expected);
    const b = Buffer.from(input.signature);
    return a.length === b.length && timingSafeEqual(a, b);
  }

  verifyWebhookSignature(rawBody: string, signature: string): boolean {
    const expected = createHmac("sha256", this.webhookSecret).update(rawBody).digest("hex");
    const a = Buffer.from(expected);
    const b = Buffer.from(signature);
    return a.length === b.length && timingSafeEqual(a, b);
  }
}

export const paymentGateway = new RazorpayGatewayProvider();
