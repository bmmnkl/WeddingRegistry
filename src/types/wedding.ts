export interface WeddingPalette {
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  surfaceHex: string;
  inkHex: string;
}

export interface ScheduleItem {
  id: string;
  day: string;
  time: string;
  title: string;
  location: string;
  description: string;
}

export interface WeddingConfig {
  coupleNames: string;
  weddingDate: string;
  dateDisplay: string;
  locationDisplay: string;
  headline: string;
  storyIntro: string;
  venueName: string;
  venueAddress: string;
  venueNotes: string;
  travelInfo: string;
  dressCode: string;
  targetTotalBudget: number;
  publishTheme: boolean;
  activePalette: WeddingPalette;
  themeKeywords: string[];
  scheduleItems: ScheduleItem[];
  updatedAt?: unknown;
}

export interface VisionBoardItem {
  id: string;
  title: string;
  imageUrl: string;
  palette: string[];
  styleTags: string[];
  notes?: string;
  createdByUid?: string;
  createdAt?: unknown;
}

export type QuoteSourceType = 'text' | 'pdf' | 'email';

export interface VendorQuote {
  id: string;
  vendorName: string;
  category: string;
  sourceType: QuoteSourceType;
  baseFee: number;
  tablesLinensIncluded: boolean;
  tablesLinensEstValue: number;
  barGlasswareIncluded: boolean;
  barGlasswareEstValue: number;
  staffingSetupIncluded: boolean;
  staffingSetupEstValue: number;
  taxesServiceFees: number;
  trueAllInCost: number;
  notes?: string;
  createdByUid?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type VendorStatus = 'Researching' | 'Contacted' | 'Quoted' | 'Booked';

export interface Vendor {
  id: string;
  name: string;
  category: string;
  location: string;
  contactEmail?: string;
  websiteUrl?: string;
  status: VendorStatus;
  estimatedPrice: number;
  notes?: string;
  createdByUid?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type PaymentStatus = 'Unpaid' | 'Deposit Paid' | 'Paid in Full';

export interface BudgetItem {
  id: string;
  category: string;
  vendorName: string;
  targetBudget: number;
  quotedAmount: number;
  actualCost: number;
  paidAmount: number;
  dueDate?: string;
  paymentStatus: PaymentStatus;
  notes?: string;
  createdByUid?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type GuestStatus = 'Invited' | 'Confirmed' | 'Declined' | 'Pending';

export interface Guest {
  id: string;
  guestName: string;
  email?: string;
  status: GuestStatus;
  partyCount: number;
  mealChoice: string;
  dietaryNotes: string;
  lastRemindedAt?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Collaborator {
  id: string;
  email: string;
  displayName: string;
  role: 'Owner' | 'Family';
  addedByUid?: string;
  createdAt?: unknown;
}

export interface EmailDraftRecord {
  id: string;
  messageId: string;
  vendorEmail: string;
  vendorName: string;
  incomingSummary: string;
  draftSubject: string;
  draftBody: string;
  status: 'Draft' | 'Sent';
  createdByUid?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GmailMessageSummary {
  id: string;
  threadId: string;
  fromName: string;
  fromEmail: string;
  subject: string;
  date: string;
  snippet: string;
  bodyText: string;
}

export interface SupplierSearchResult {
  name: string;
  category: string;
  location: string;
  estimatedPrice: number;
  summary: string;
  mustHaveFit: string;
  websiteUrl: string;
  contactHint?: string;
  sources: { title: string; uri: string }[];
}

export const FIELD_LIMITS = {
  ID_MAX: 128,
  NAME_MAX: 120,
  EMAIL_MAX: 160,
  CATEGORY_MAX: 80,
  NOTES_MAX: 1200,
  SHORT_NOTES_MAX: 600,
  DIETARY_MAX: 400,
  IMAGE_URL_MAX: 300000,
} as const;
