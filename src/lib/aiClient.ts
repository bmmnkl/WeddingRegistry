import type { SupplierSearchResult } from '../types/wedding';

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}`);
  }
  return data as T;
}

export interface ExtractedThemeResponse {
  palette: {
    primaryHex: string;
    secondaryHex: string;
    accentHex: string;
    surfaceHex: string;
    inkHex: string;
  };
  swatches: string[];
  styleTags: string[];
  editorialSummary: string;
}

export async function extractThemeFromVisionBoard(
  images: Array<{ base64?: string; mimeType?: string; url?: string; title?: string }>
): Promise<ExtractedThemeResponse> {
  return postJson<ExtractedThemeResponse>('/api/ai/extract-theme', { images });
}

export interface ParsedQuoteResponse {
  vendorName: string;
  category: string;
  baseFee: number;
  tablesLinensIncluded: boolean;
  tablesLinensEstValue: number;
  barGlasswareIncluded: boolean;
  barGlasswareEstValue: number;
  staffingSetupIncluded: boolean;
  staffingSetupEstValue: number;
  taxesServiceFees: number;
  trueAllInCost: number;
  notes: string;
}

export async function parseVendorQuote(payload: {
  vendorNameHint?: string;
  categoryHint?: string;
  quoteText?: string;
  fileBase64?: string;
  fileMimeType?: string;
}): Promise<ParsedQuoteResponse> {
  return postJson<ParsedQuoteResponse>('/api/ai/parse-quote', payload);
}

export interface FindVendorsResponse {
  vendors: SupplierSearchResult[];
  sources: { title: string; uri: string }[];
  rawText: string;
}

export async function findGroundedVendors(criteria: {
  category: string;
  location: string;
  guestCount: number;
  maxBudget: number;
  mustHaves: string;
}): Promise<FindVendorsResponse> {
  return postJson<FindVendorsResponse>('/api/ai/find-vendors', criteria);
}

export interface DraftReplyResponse {
  incomingSummary: string;
  draftSubject: string;
  draftBody: string;
}

export async function generateEmailReplyDraft(payload: {
  vendorName: string;
  vendorEmail: string;
  subject: string;
  emailBody: string;
  weddingContext: string;
}): Promise<DraftReplyResponse> {
  return postJson<DraftReplyResponse>('/api/ai/draft-reply', payload);
}
