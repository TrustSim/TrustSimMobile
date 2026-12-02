// API Envelope Standard
export interface ApiResponse<T = any> {
  success: boolean;
  message: string;
  data: T;
  errors: string[] | null;
  timestamp: string;
}

export interface PagedResult<T> {
  items: T[];
  pageIndex: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}

// Enums
export type VerificationStatus = 'UNVERIFIED' | 'PENDING_VERIFICATION' | 'VERIFIED' | 'REJECTED' | 'EXPIRED';
export type WalletStatus = 'ACTIVE' | 'FROZEN' | 'LOCKED';
export type WalletTransactionType = 'TOP_UP' | 'WITHDRAW';
export type TransactionStatus = 'PENDING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';
export type OwnershipStatus = 'UNVERIFIED' | 'ACTIVE' | 'ENDED' | 'DISPUTED' | 'REVOKED';
export type ContractStatus =
  | 'DRAFT'
  | 'PENDING_SIGNATURE'
  | 'PARTIALLY_SIGNED'
  | 'PENDING_BUYER_SIGNATURE'
  | 'PENDING_SELLER_SIGNATURE'
  | 'FULLY_SIGNED'
  | 'OFFLINE_PROCESSING'
  | 'PENDING_VERIFICATION'
  | 'COMPLETED'
  | 'DISPUTED'
  | 'CANCELLED'
  | 'EXPIRED'
  | string;
export type TradeTransactionStatus =
  | 'PendingEscrow'
  | 'PendingSignature'
  | 'PendingContractSigning'
  | 'PendingTransfer'
  | 'PendingVerification'
  | 'Completed'
  | 'Cancelled'
  | 'Cancelled_EscrowTimeout'
  | 'Cancelled_SigningTimeout'
  | 'Cancelled_TransferTimeout'
  | 'Cancelled_ByAdmin'
  | 'Disputed'
  | string;
export type SimOwnershipSortByLegacy = 'CreatedDate_Desc' | 'CreatedDate_Asc' | 'AssignedDate_Desc' | 'Status_Desc';

export enum SortOrder {
  Desc = 0,
  Asc = 1,
}

export type SortOrderType = 0 | 1 | 'Desc' | 'Asc';

export enum SimOwnershipSortBy {
  CreatedDate = 1,
  AssignedDate = 2,
  Status = 3,
}

export enum WalletTransactionSortBy {
  CreatedAt = 1,
  Amount = 2,
  Status = 3,
  TransactionType = 4,
  TransactionCode = 5,
}

// ─────────────────────────────────────────────────────────────────────────────
// QUERY FILTER INTERFACES
// ─────────────────────────────────────────────────────────────────────────────

export interface BaseQueryFilter<TSortBy = number> {
  pageIndex?: number;
  pageSize?: number;
  keyword?: string;
  fromDate?: string;
  toDate?: string;
  sortBy?: TSortBy;
  sortOrder?: SortOrderType;
}

export interface UnifiedStatementQueryFilter extends BaseQueryFilter<WalletTransactionSortBy | number> {
  sourceType?: 'WALLET' | 'AUCTION' | 'AUCTION_DEPOSIT' | 'ESCROW' | 'COMPENSATION';
  direction?: 'CREDIT' | 'DEBIT' | 'LOCK';
  status?: 'PENDING' | 'SUCCESS' | 'FAILED' | TransactionStatus;
  transactionType?: string;
  minAmount?: number;
  maxAmount?: number;
}

export interface SimOwnershipQueryFilter extends BaseQueryFilter<SimOwnershipSortBy> {
  status?: 'ACTIVE' | 'TRANSFERRED' | 'REVOKED' | OwnershipStatus;
  simId?: string;
}

export interface UserKycHistoryQueryFilter extends BaseQueryFilter<number> {
  status?: 'PENDING_VERIFICATION' | 'VERIFIED' | 'REJECTED' | 'EXPIRED' | VerificationStatus;
  idCardNumber?: string;
}

export interface WalletTransactionQueryFilter extends BaseQueryFilter<WalletTransactionSortBy> {
  type?: WalletTransactionType | string;
  status?: TransactionStatus | string;
  minAmount?: number;
  maxAmount?: number;
}

// Auth Types
export interface RegisterRequestDto {
  userName: string;
  email: string;
  password: string;
}

export interface RegisterInitiatedDto {
  email: string;
  message: string;
  cooldownSeconds: number;
  expiryMinutes: number;
}

export interface VerifyEmailRequestDto {
  email: string;
  otpCode: string;
}

export interface LoginRequestDto {
  userNameOrEmail: string;
  password: string;
}

export interface AuthResponseDto {
  userId: string;
  userName: string;
  email: string;
  fullName: string;
  phoneNumber: string;
  role: string;
  token: string;
  expiresAt: string;
}

export interface UserProfileDto {
  userId: string;
  userName: string;
  email: string;
  fullName: string;
  phoneNumber: string;
  address?: string;
  avatarImg?: string;
  identityNumber?: string;
  dateOfBirth?: string;
  verificationStatus: VerificationStatus;
  verifiedAt?: string;
  role: string;
  isActive: boolean;
  walletBalance: number;
}

// Wallet Types
export interface WalletDto {
  id: string;
  userAccountId: string;
  availableBalance: number;
  lockedBalance: number;
  escrowBalance?: number;
  totalBalance: number;
  walletStatus: WalletStatus;
  lockVersion: number;
}

export interface WalletTransactionDto {
  id: string;
  walletId?: string;
  transactionCode: string;
  walletTransactionType?: WalletTransactionType;
  type?: WalletTransactionType;
  amount: number;
  balanceBefore?: number;
  balanceAfter?: number;
  transactionStatus?: TransactionStatus;
  status?: TransactionStatus;
  createdAt: string;
  completedAt?: string;
  expiredAt?: string;
  description?: string;
  qrCodeUrl?: string;
  destinationBankCode?: string;
  destinationBankName?: string;
  destinationAccountNumberMasked?: string;
  destinationAccountHolderName?: string;
}

export interface StatementItemDto {
  id: string;
  source?: 'WALLET' | 'AUCTION' | 'AUCTION_DEPOSIT' | 'ESCROW' | 'COMPENSATION' | string;
  transactionType: string;
  direction?: 'CREDIT' | 'DEBIT' | 'LOCK' | string;
  referenceCode?: string;
  transactionCode?: string;
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  description: string;
  createdAt: string;
  status: string;
}

export interface DepositRequestDto {
  amount: number;
  note?: string;
  idempotencyKey?: string;
}

export interface DepositResponseDto {
  transactionId: string;
  transactionCode: string;
  amount: number;
  transferContent: string;
  qrCodeUrl: string;
  expiredAt: string;
}

export interface WithdrawRequestDto {
  amount: number;
  destinationBankCode: string;
  destinationBankName: string;
  destinationAccountNumber: string;
  destinationAccountHolderName: string;
  note?: string;
  idempotencyKey?: string;
}

// eKYC Types
export interface EkycReviewedData { fullName: string; identityNumber: string; dateOfBirth: string; address: string; }
export interface EkycSubmitResultDto {
  reviewVersion: string;
  reviewExpiresAt?: string;
  verificationId: string;
  userProfileId: string;
  verificationStatus: VerificationStatus;
  isAutoApproved: boolean;
  faceSimilarityScore: number;
  extractedFullName: string;
  extractedIdentityNumber: string;
  extractedDateOfBirth?: string;
  extractedAddress?: string;
  frontCardUrl?: string;
  backCardUrl?: string;
  selfieUrl?: string;
  message: string;
  submittedAt: string;
}

export interface KycStatusDto {
  reviewedData?: EkycReviewedData;
  userConfirmedAt?: string;
  reviewExpiresAt?: string;
  id?: string;
  userProfileId?: string;
  userAccountId?: string;
  userName?: string;
  fullName?: string;
  identityNumber?: string;
  frontIdCardUrl?: string;
  backIdCardUrl?: string;
  faceSelfieUrl?: string;
  faceSimilarityScore?: number;
  verificationMethod?: string;
  verificationStatus: VerificationStatus;
  isVerified?: boolean;
  rejectionReason?: string;
  submittedAt?: string;
  verifiedAt?: string;
  dateOfBirth?: string;
}

// Format Rhythm Types
export interface FormatRhythmDto {
  id: string;
  formatRhythmName: string;
  value: string;
  description: string;
  basePriceFactor: number;
}

// SIM Ownership Types
export interface SimOwnershipDto {
  id: string;
  simNumberId: string;
  phoneNumber: string;
  price: number;
  formatRhythmId?: string;
  formatRhythmName?: string;
  simStatus: string;
  carrierName: string;
  carrierCode: string;
  carrierLogo?: string;
  ownershipStatus: OwnershipStatus;
  verificationStatus: VerificationStatus;
  verifiedAt?: string;
  createdDate: string;
}

export interface SimRegisterRequestDto {
  phoneNumber: string;
  formatRhythmId: string;
  categoryIds?: string[];
  phonePrefixId?: string;
  price?: number;
  carrierId?: string;
}

export interface TradeTransactionDto {
  id: string;
  tradeTransactionCode: string;
  auctionId?: string;
  buyerId?: string;
  buyerName?: string;
  sellerId?: string;
  sellerName?: string;
  simNumberId?: string;
  simPhoneNumber?: string;
  escrowAmount?: number;
  status: TradeTransactionStatus;
  escrowStatus?: string;
  escrowDeadline?: string;
  signingDeadline?: string;
  transferDeadline?: string;
  liquidationDeadline?: string;
  completedAt?: string;
  createdDate?: string;
}

// Contract & Handover Types
export interface ContractPreviewDto {
  tradeId: string;
  tradeTransactionCode?: string;
  tradeCode?: string;
  contractId?: string;
  contractStatus: ContractStatus;
  isFullySigned?: boolean;
  isAutoEnforced?: boolean;
  buyerFullName?: string;
  buyerName?: string;
  buyerSigned: boolean;
  buyerSignedAt?: string | null;
  sellerFullName?: string;
  sellerName?: string;
  sellerSigned: boolean;
  sellerSignedAt?: string | null;
  htmlContent: string;
  documentPdfUrl?: string | null;
  pdfDocumentUrl?: string | null;
  winningNoticeUrl?: string;
  winningNoticeHash?: string;
  liquidationDocumentUrl?: string;
  liquidationDocumentHash?: string;
  signingDeadline?: string | null;
  transferDeadline?: string | null;
  liquidationDeadline?: string | null;
  simPhoneNumber?: string;
  simNumber?: string;
  escrowAmount?: number;
  documentHash?: string;
}

export interface ContractSignResultDto {
  tradeId: string;
  tradeTransactionCode?: string;
  signatureRole?: string;
  signedAt: string;
  isFullySigned: boolean;
  contractStatus: ContractStatus | string;
  message: string;
  contractId?: string;
  documentUrl?: string;
  documentHash?: string;
}

export interface ContractIntegrityResultDto {
  isValid: boolean;
  documentStatus: string;
  expectedDocumentHash?: string;
  providedSha256?: string;
  hashMatched: boolean;
  padesSignatureSerial?: string;
  padesSignatureHash?: string;
  tsaTimestamp?: string;
  tsaAuthority?: string;
  sealedAt?: string;
  isAutoEnforced?: boolean;
  totalSignatures: number;
  message: string;
}

export interface TransferProofDto {
  proofType?: 'SELLER_HANDOVER' | 'BUYER_RECEIPT';
  rejectionReason?: string | null;
  withdrawnAt?: string | null;
  images?: { id: string; imageUrl: string; fileName: string }[];
  id?: string;
  proofImageUrl?: string;
  imageUrl?: string;
  description?: string;
  proofStatus?: string;
  verifiedAt?: string;
  createdAt?: string;
  createdDate?: string;
}

export interface SimTransferProgressDto {
  hasPendingSellerProof?: boolean;
  hasPendingBuyerProof?: boolean;
  tradeId: string;
  tradeTransactionCode?: string;
  tradeCode?: string;
  simTransferId?: string;
  simTransferStatus?: string;
  tradeStatus?: TradeTransactionStatus | string;
  escrowAmount: number;
  escrowStatus: string;
  simPhoneNumber?: string;
  canConfirmTransfer?: boolean;
  canConfirm?: boolean;
  canSubmitProof?: boolean;
  isSeller?: boolean;
  isBuyer?: boolean;
  deadline?: string;
  transferDeadline?: string;
  proofs?: TransferProofDto[];
  transferProofUrl?: string | null;
  transferProofNote?: string | null;
  platformFeePercent?: number;
  platformFeeAmount?: number;
  netSellerPayout?: number;
  completedAt?: string;
  liquidationDocumentUrl?: string;
  message?: string;
}

export interface SimTransferConfirmResultDto {
  tradeId: string;
  tradeTransactionCode?: string;
  tradeCode?: string;
  simTransferStatus?: string;
  tradeStatus?: TradeTransactionStatus | string;
  escrowStatus: string;
  liquidationDocumentUrl?: string;
  netSellerPayout?: number;
  completedAt?: string;
  message?: string;
}

// Dispute & Evidence Types
export type DisputeStatus = 'OPEN' | 'INVESTIGATING' | 'RESOLVED_FAVOR_BUYER' | 'RESOLVED_FAVOR_SELLER' | 'REJECTED';

export interface DisputeTicketDto {
  id: string;
  tradeTransactionId: string;
  tradeTransactionCode?: string;
  simPhoneNumber?: string;
  complainantId: string;
  complainantName: string;
  reason: string;
  status: DisputeStatus;
  resolvedByAdminId?: string | null;
  adminResolutionNotes?: string | null;
  createdDate: string;
}

export interface CreateDisputeRequestDto {
  tradeTransactionId: string;
  reason: string;
  createRequestId?: string;
  category?: string;
  assetIds?: string[];
}

// AI Valuation Types
export interface SimValuationDto {
  valuationId: string;
  simNumberId?: string;
  phoneNumber: string;
  formattedNumber?: string;
  suggestedPrice: number;
  minPrice: number;
  maxPrice: number;
  retailPrice?: number;
  p2pPrice?: number;
  dealerPrice?: number;
  totalPoints?: number;
  prefixGroup?: string;
  middleGroup?: string;
  tailGroup?: string;
  confidenceScore: number;
  baselinePrice?: number;
  marketMultiplier?: number;
  detectedRhythmName?: string;
  detectedCategories?: string[];
  valuationReasoning: string;
  fengShuiAnalysis?: string;
  aiModelName?: string;
  appliedToSim?: boolean;
  createdDate?: string;
}

// Notification Types
export type NotificationType =
  | 'SYSTEM_ALERT'
  | 'AUCTION_WON'
  | 'AUCTION_LOST'
  | 'AUCTION_SELLER_CONFIRMATION_REQUIRED'
  | 'AUCTION_RUNNER_UP_OFFERED'
  | 'AUCTION_DEPOSIT_REFUNDED'
  | 'AUCTION_DEPOSIT_FORFEITED'
  | 'AUCTION_FAILED'
  | 'WALLET_TOPUP_SUCCESS'
  | 'WALLET_WITHDRAWAL_COMPLETED'
  | 'TRADE_TRANSFERRING_SIM'
  | 'CONTRACT_SIGNING_REQUIRED'
  | 'CONTRACT_FULLY_SIGNED'
  | 'SELLER_SIGNING_TIMEOUT_AUTO_ENFORCED'
  | string;

export interface NotificationDto {
  id: string;
  userId: string;
  title: string;
  content: string;
  notificationType: NotificationType;
  referenceType?: string | null;
  referenceId?: string | null;
  metadataJson?: string | null;
  actionUrl?: string | null;
  isRead: boolean;
  readAt?: string | null;
  createdDate: string;
}

export interface NotificationQueryFilter {
  isRead?: boolean;
  pageIndex?: number;
  pageSize?: number;
}

export interface SignaturePointDto {
  x: number;
  y: number;
  t: number;
}

export interface PinStatusDto {
  hasPin: boolean;
  pinUpdatedAt?: string | null;
  isLocked: boolean;
  lockedUntilUtc?: string | null;
}

export interface UserDigitalSignatureDto {
  id: string;
  signatureName: string;
  isActive: boolean;
  status: string;
  hsmKeyLabel?: string | null;
  keyAlgorithm: string;
  publicKey: string;
  requireHandwrittenMatch: boolean;
  hasBaselineSignature: boolean;
  baselineSignatureImageBase64?: string | null;
  createdAt: string;
}

export interface SigningEligibilityDto {
  hasPin: boolean;
  hasActiveSignature: boolean;
  canParticipateInAuction: boolean;
  activeSignatureId?: string | null;
  activeSignatureName?: string | null;
  requireHandwrittenMatch: boolean;
}

