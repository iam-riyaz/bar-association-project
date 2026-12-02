export type NotificationChannel = "IN_APP" | "EMAIL" | "SMS" | "WHATSAPP";

export interface DispatchNotificationInput {
  recipientUserId?: string;
  recipientAddress?: string;
  channel: NotificationChannel;
  templateCode: string;
  variables: Record<string, string | number>;
  dedupeKey: string;
}

export interface NotificationDeliveryResult {
  channel: NotificationChannel;
  status: "QUEUED" | "SENT" | "FAILED" | "SKIPPED";
  providerMessageId?: string;
  errorMessage?: string;
}

/**
 * Multi-channel notification dispatcher interface (implemented in Phase 18).
 */
export interface NotificationProvider {
  readonly channel: NotificationChannel;
  send(input: DispatchNotificationInput): Promise<NotificationDeliveryResult>;
}
