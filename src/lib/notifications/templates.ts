export interface NotificationTemplateDef {
  code: string;
  name: string;
  category: "MEMBERSHIP" | "DOCUMENTS" | "PAYMENTS" | "RENEWALS" | "VEHICLE_PASS" | "COMPLAINTS" | "CIRCULARS" | "ANNOUNCEMENTS";
  description: string;
  defaultChannel: "IN_APP" | "EMAIL" | "SMS" | "WHATSAPP";
  titleTemplate: string;
  messageTemplate: string;
  smsTemplate?: string;
  whatsappTemplateName?: string;
  variables: string[];
}

export const INSTITUTIONAL_TEMPLATES: Record<string, NotificationTemplateDef> = {
  NEW_APPLICATION_SUBMITTED: {
    code: "NEW_APPLICATION_SUBMITTED",
    name: "New Membership Application Acknowledgment",
    category: "MEMBERSHIP",
    description: "Dispatched when an advocate submits an admission application.",
    defaultChannel: "IN_APP",
    titleTemplate: "Application Acknowledged: {{applicationNumber}}",
    messageTemplate: "Dear {{fullName}}, your membership application (Ref: {{applicationNumber}}) has been received. Our verification officers are reviewing your Bar Council enrollment documents.",
    smsTemplate: "BAMS: Application {{applicationNumber}} received for {{fullName}}. Scrutiny in progress.",
    whatsappTemplateName: "bar_app_acknowledged",
    variables: ["fullName", "applicationNumber"],
  },
  APPLICATION_APPROVED: {
    code: "APPLICATION_APPROVED",
    name: "Membership Application Approved",
    category: "MEMBERSHIP",
    description: "Dispatched upon formal Executive Committee enrollment approval.",
    defaultChannel: "IN_APP",
    titleTemplate: "Membership Approved: {{membershipNumber}}",
    messageTemplate: "Congratulations {{fullName}}! Your Bar Association membership has been approved with Folio {{membershipNumber}}. Digital ID Card is now active.",
    smsTemplate: "BAMS: Membership approved! Permanent Folio: {{membershipNumber}}. Welcome to the Bar Association.",
    whatsappTemplateName: "bar_membership_approved",
    variables: ["fullName", "membershipNumber"],
  },
  APPLICATION_REJECTED: {
    code: "APPLICATION_REJECTED",
    name: "Membership Application Rejection Notice",
    category: "MEMBERSHIP",
    description: "Dispatched when an application fails committee scrutiny.",
    defaultChannel: "IN_APP",
    titleTemplate: "Application Scrutiny Update: {{applicationNumber}}",
    messageTemplate: "Dear {{fullName}}, your application {{applicationNumber}} could not be approved at this time. Reason: {{rejectionReason}}.",
    smsTemplate: "BAMS: Update on app {{applicationNumber}}. Reason: {{rejectionReason}}. Contact secretariat.",
    whatsappTemplateName: "bar_app_rejected",
    variables: ["fullName", "applicationNumber", "rejectionReason"],
  },
  DOCUMENT_VERIFIED: {
    code: "DOCUMENT_VERIFIED",
    name: "Document Verification Approved",
    category: "DOCUMENTS",
    description: "Dispatched when advocate certificates/credentials are verified.",
    defaultChannel: "IN_APP",
    titleTemplate: "Document Verified: {{documentType}}",
    messageTemplate: "Your submitted {{documentType}} has been verified by the Document Verification Officer.",
    smsTemplate: "BAMS: Document {{documentType}} successfully verified.",
    whatsappTemplateName: "bar_doc_verified",
    variables: ["fullName", "documentType"],
  },
  DOCUMENT_REJECTED: {
    code: "DOCUMENT_REJECTED",
    name: "Document Verification Action Required",
    category: "DOCUMENTS",
    description: "Dispatched when uploaded legal credential requires replacement.",
    defaultChannel: "IN_APP",
    titleTemplate: "Action Required: {{documentType}} Rejected",
    messageTemplate: "Your submitted {{documentType}} was not accepted. Reason: {{rejectionReason}}. Please upload an authentic replacement copy via Member Portal.",
    smsTemplate: "BAMS: Document {{documentType}} rejected: {{rejectionReason}}. Upload clear replacement.",
    whatsappTemplateName: "bar_doc_rejected",
    variables: ["fullName", "documentType", "rejectionReason"],
  },
  PAYMENT_SUCCESS: {
    code: "PAYMENT_SUCCESS",
    name: "Payment Confirmation & Receipt Issued",
    category: "PAYMENTS",
    description: "Dispatched when an online or manual counter fee is captured.",
    defaultChannel: "IN_APP",
    titleTemplate: "Payment Confirmed: {{receiptNumber}}",
    messageTemplate: "Official Receipt {{receiptNumber}} issued for INR {{amount}} ({{feeCategory}}). Available for download in your Member Portal.",
    smsTemplate: "BAMS: Paid INR {{amount}} for {{feeCategory}}. Receipt: {{receiptNumber}}.",
    whatsappTemplateName: "bar_receipt_issued",
    variables: ["fullName", "amount", "feeCategory", "receiptNumber"],
  },
  PAYMENT_FAILURE: {
    code: "PAYMENT_FAILURE",
    name: "Payment Transaction Failure Alert",
    category: "PAYMENTS",
    description: "Dispatched when an online gateway or clearing payment fails.",
    defaultChannel: "IN_APP",
    titleTemplate: "Payment Failed: {{referenceId}}",
    messageTemplate: "Your attempted payment of INR {{amount}} for {{feeCategory}} could not be cleared. {{reason}}",
    smsTemplate: "BAMS: Payment of INR {{amount}} failed. Reference: {{referenceId}}.",
    whatsappTemplateName: "bar_payment_failed",
    variables: ["fullName", "amount", "feeCategory", "referenceId", "reason"],
  },
  PAYMENT_RECONCILED: {
    code: "PAYMENT_RECONCILED",
    name: "Payment Reconciled & Cleared",
    category: "PAYMENTS",
    description: "Dispatched when offline cheque/NEFT is verified by Treasurer.",
    defaultChannel: "IN_APP",
    titleTemplate: "Bank Payment Cleared: {{receiptNumber}}",
    messageTemplate: "Your bank payment of INR {{amount}} for {{feeCategory}} has been reconciled by the Treasury. Receipt Folio: {{receiptNumber}}.",
    smsTemplate: "BAMS: Bank remittance cleared. Receipt {{receiptNumber}} issued for INR {{amount}}.",
    whatsappTemplateName: "bar_payment_reconciled",
    variables: ["fullName", "amount", "feeCategory", "receiptNumber"],
  },
  RENEWAL_REMINDER: {
    code: "RENEWAL_REMINDER",
    name: "Annual Membership Subscription Reminder",
    category: "RENEWALS",
    description: "Dispatched to advocates with subscriptions expiring or overdue.",
    defaultChannel: "IN_APP",
    titleTemplate: "Annual Subscription Reminder: FY {{year}}",
    messageTemplate: "Dear {{fullName}}, your Bar Association annual subscription for {{year}} is due. Outstanding: INR {{dueAmount}}. Please renew online to retain full court & library privileges.",
    smsTemplate: "BAMS: Annual subscription for {{year}} due (INR {{dueAmount}}). Renew on member portal.",
    whatsappTemplateName: "bar_renewal_reminder",
    variables: ["fullName", "year", "dueAmount"],
  },
  VEHICLE_PASS_APPROVED: {
    code: "VEHICLE_PASS_APPROVED",
    name: "Vehicle Pass & Parking Sticker Approved",
    category: "VEHICLE_PASS",
    description: "Dispatched when advocate vehicle security sticker is approved.",
    defaultChannel: "IN_APP",
    titleTemplate: "Vehicle Pass Approved: {{vehicleNumber}}",
    messageTemplate: "Your High Court/Bar parking pass for vehicle {{vehicleNumber}} (Pass No: {{passNumber}}) has been approved. Collect security windshield sticker from counter.",
    smsTemplate: "BAMS: Vehicle pass {{passNumber}} approved for {{vehicleNumber}}. Collect sticker at counter.",
    whatsappTemplateName: "bar_vehicle_approved",
    variables: ["fullName", "vehicleNumber", "passNumber"],
  },
  COMPLAINT_STATUS_UPDATED: {
    code: "COMPLAINT_STATUS_UPDATED",
    name: "Grievance / Complaint Status Update",
    category: "COMPLAINTS",
    description: "Dispatched when complaint officer reviews, assigns or resolves complaint.",
    defaultChannel: "IN_APP",
    titleTemplate: "Complaint Status: {{complaintNumber}}",
    messageTemplate: "Your complaint (Ref: {{complaintNumber}}) status has been updated to {{status}}. {{summary}}",
    smsTemplate: "BAMS: Complaint {{complaintNumber}} updated to {{status}}.",
    whatsappTemplateName: "bar_complaint_updated",
    variables: ["fullName", "complaintNumber", "status", "summary"],
  },
  CMS_NOTICE_PUBLISHED: {
    code: "CMS_NOTICE_PUBLISHED",
    name: "Official Circular / Gazette Notice",
    category: "CIRCULARS",
    description: "Dispatched when President/Secretary publishes circular notice.",
    defaultChannel: "IN_APP",
    titleTemplate: "Notice: {{title}}",
    messageTemplate: "Official Bar Association notice published: {{title}}. {{summary}}",
    smsTemplate: "BAMS Circular: {{title}}. Read at barassociation portal.",
    whatsappTemplateName: "bar_notice_published",
    variables: ["title", "summary"],
  },
  GENERAL_ANNOUNCEMENT: {
    code: "GENERAL_ANNOUNCEMENT",
    name: "Executive Committee General Announcement",
    category: "ANNOUNCEMENTS",
    description: "Official broadcast dispatched by Executive Committee leadership.",
    defaultChannel: "IN_APP",
    titleTemplate: "Announcement: {{title}}",
    messageTemplate: "{{message}}",
    smsTemplate: "BAMS: {{title}} - {{message}}",
    whatsappTemplateName: "bar_broadcast_announcement",
    variables: ["title", "message"],
  },
};

export function renderTemplate(
  templateCode: string,
  variables: Record<string, string | number | null | undefined>
): { title: string; message: string; smsText: string } {
  const tpl = INSTITUTIONAL_TEMPLATES[templateCode] || INSTITUTIONAL_TEMPLATES.GENERAL_ANNOUNCEMENT;

  let title = tpl.titleTemplate;
  let message = tpl.messageTemplate;
  let smsText = tpl.smsTemplate || tpl.messageTemplate;

  for (const [key, val] of Object.entries(variables)) {
    const strVal = String(val ?? "");
    const regex = new RegExp(`{{${key}}}`, "g");
    title = title.replace(regex, strVal);
    message = message.replace(regex, strVal);
    smsText = smsText.replace(regex, strVal);
  }

  return { title, message, smsText };
}
