export type Role = "AFFILIATE" | "AFFILIATE_MANAGER" | "FINANCE" | "ADMIN";

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
};

export type PageMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export type ApiSuccess<T> = {
  success: true;
  message: string;
  data: T;
  meta?: PageMeta;
};

export type PublicConfig = {
  currency: string;
  minorUnitDigits: number;
  commissionRateBps: number;
  referralBaseUrl: string;
  demoProduct: { name: string; priceMinor: number };
};

export type AffiliateRecord = {
  id: string;
  name: string;
  email: string | null;
  referralCode: string;
  referralUrl: string;
  payoutLabel: string;
  createdAt: string;
};

export type ReferralRecord = {
  id: string;
  externalOrderId: string;
  orderAmountMinor: number;
  currency: string;
  customerName?: string;
  customerEmail?: string;
  source: string;
  affiliate: { id: string; name?: string; referralCode?: string };
  createdAt: string;
};

export type CommissionStatus =
  | "PENDING"
  | "APPROVED"
  | "IN_PAYOUT"
  | "PAID"
  | "REJECTED";

export type CommissionRecord = {
  id: string;
  status: CommissionStatus;
  orderAmountMinor: number;
  amountMinor: number;
  rateBps: number;
  currency: string;
  rejectionReason: string;
  externalOrderId: string | null;
  affiliate: {
    id: string;
    name?: string;
    referralCode?: string;
    email?: string | null;
  };
  createdAt: string;
};

export type PayoutRecord = {
  id: string;
  status: "PROCESSING" | "PAID";
  totalAmountMinor: number;
  currency: string;
  commissionCount: number;
  destination: string;
  providerReference: string;
  simulated: boolean;
  affiliate: { id: string; name?: string; referralCode?: string };
  createdAt: string;
  processedAt: string | null;
};

export type DashboardSummary = {
  currency: string;
  affiliateCount: number;
  pendingCount: number;
  pendingAmountMinor: number;
  approvedCount: number;
  approvedAmountMinor: number;
  paidCount: number;
  paidAmountMinor: number;
  paidPayouts: number;
};

export type EligiblePayouts = {
  currency: string;
  totalAmountMinor: number;
  commissions: CommissionRecord[];
};
