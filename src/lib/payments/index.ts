export interface CreatePaymentOrderInput {
  amountInPaise: number;
  currency: "INR";
  receiptRef: string;
  idempotencyKey: string;
  notes?: Record<string, string>;
}

export interface PaymentOrderResult {
  providerOrderId: string;
  amountInPaise: number;
  currency: "INR";
  status: string;
}

export interface VerifyPaymentSignatureInput {
  providerOrderId: string;
  providerPaymentId: string;
  signature: string;
}

/**
 * Backend payment gateway abstraction (Razorpay primary implementation in Phase 12).
 * Enforces server-side order creation, cryptographic signature verification, and webhook validation.
 */
export interface PaymentGatewayProvider {
  createOrder(input: CreatePaymentOrderInput): Promise<PaymentOrderResult>;
  verifySignature(input: VerifyPaymentSignatureInput): boolean;
  verifyWebhookSignature(rawBody: string, signature: string): boolean;
}
