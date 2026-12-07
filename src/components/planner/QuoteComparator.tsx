import React, { useMemo, useState } from 'react';
import { FileText, Sparkles, Trash2, Upload } from 'lucide-react';
import { useWedding } from '../../context/WeddingContext';
import { parseVendorQuote } from '../../lib/aiClient';
import type { QuoteSourceType } from '../../types/wedding';

function formatMoney(val: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(val);
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });
}

export const QuoteComparator: React.FC = () => {
  const { quotes, saveQuote, deleteQuote, isOnline } = useWedding();

  const [vendorNameHint, setVendorNameHint] = useState('');
  const [categoryHint, setCategoryHint] = useState('Catering & Bar');
  const [quoteText, setQuoteText] = useState('');
  const [selectedFile, setSelectedFile] = useState<{
    name: string;
    mimeType: string;
    base64: string;
  } | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState('All');

  const categories = useMemo(() => {
    const set = new Set(quotes.map((q) => q.category));
    return ['All', ...Array.from(set)];
  }, [quotes]);

  const filteredQuotes = useMemo(() => {
    const list =
      categoryFilter === 'All'
        ? quotes
        : quotes.filter((q) => q.category === categoryFilter);
    return [...list].sort((a, b) => a.trueAllInCost - b.trueAllInCost);
  }, [quotes, categoryFilter]);

  const lowestCost = filteredQuotes.length > 0 ? filteredQuotes[0].trueAllInCost : null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const base64 = await fileToBase64(file);
      setSelectedFile({
        name: file.name,
        mimeType: file.type || 'application/pdf',
        base64,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to read quote file.');
    }
  };

  const handleNormalizeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quoteText.trim() && !selectedFile) {
      setError('Paste a vendor quote or upload a PDF/text quote first.');
      return;
    }
    if (!isOnline) {
      setError('Quote normalization requires connectivity to reach Gemini AI.');
      return;
    }

    setError(null);
    setAnalyzing(true);
    try {
      const parsed = await parseVendorQuote({
        vendorNameHint: vendorNameHint.trim() || undefined,
        categoryHint,
        quoteText: quoteText.trim() || undefined,
        fileBase64: selectedFile?.base64,
        fileMimeType: selectedFile?.mimeType,
      });

      const sourceType: QuoteSourceType = selectedFile
        ? selectedFile.mimeType.includes('pdf')
          ? 'pdf'
          : 'text'
        : quoteText.toLowerCase().includes('from:') || quoteText.toLowerCase().includes('subject:')
          ? 'email'
          : 'text';

      await saveQuote({
        ...parsed,
        sourceType,
      });

      setVendorNameHint('');
      setQuoteText('');
      setSelectedFile(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse vendor quote.');
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-[#E3DDD3] pb-6">
        <p className="text-xs uppercase tracking-widest text-[#6B6259]">
          Structured Cost Normalization
        </p>
        <h2 className="mt-1 font-editorial text-3xl font-medium text-[#241E1A]">
          Apples-to-Apples Quote Comparator
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-[#6B6259]">
          Upload PDF quotes or paste vendor emails. Gemini exposes excluded rentals, barware,
          staffing, and service charges to calculate each vendor&apos;s true all-in cost.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#A63A32]/30 bg-[#A63A32]/10 px-4 py-3 text-sm text-[#A63A32]"
        >
          {error}
        </div>
      )}

      {/* Quote Intake Form */}
      <form
        onSubmit={handleNormalizeSubmit}
        className="space-y-4 rounded-2xl border border-[#E3DDD3] bg-[#F2EFE9]/60 p-6"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="quote-vendor"
              className="block text-xs font-semibold uppercase tracking-wider text-[#6B6259]"
            >
              Vendor Name (Optional)
            </label>
            <input
              id="quote-vendor"
              type="text"
              value={vendorNameHint}
              onChange={(e) => setVendorNameHint(e.target.value)}
              placeholder="Auto-detected if blank"
              className="mt-1.5 w-full rounded-lg border border-[#E3DDD3] bg-white px-3 py-2 text-sm text-[#241E1A] focus:border-[#4A5D46] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="quote-category"
              className="block text-xs font-semibold uppercase tracking-wider text-[#6B6259]"
            >
              Category
            </label>
            <select
              id="quote-category"
              value={categoryHint}
              onChange={(e) => setCategoryHint(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-[#E3DDD3] bg-white px-3 py-2 text-sm text-[#241E1A] focus:border-[#4A5D46] focus:outline-none"
            >
              <option value="Catering & Bar">Catering &amp; Bar</option>
              <option value="Venue">Venue</option>
              <option value="Florals">Florals</option>
              <option value="Photography">Photography</option>
              <option value="Rentals">Rentals</option>
            </select>
          </div>

          <div>
            <span className="block text-xs font-semibold uppercase tracking-wider text-[#6B6259]">
              Quote PDF / Text File
            </span>
            <label className="mt-1.5 flex min-h-[38px] cursor-pointer items-center gap-2 rounded-lg border border-[#E3DDD3] bg-white px-3 py-2 text-xs font-medium text-[#241E1A] hover:border-[#4A5D46]">
              <Upload className="h-4 w-4 text-[#4A5D46] shrink-0" />
              <span className="truncate">
                {selectedFile ? selectedFile.name : 'Choose PDF or .txt'}
              </span>
              <input
                type="file"
                accept=".pdf,.txt,.csv,application/pdf,text/plain"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
          </div>
        </div>

        <div>
          <label
            htmlFor="quote-text"
            className="block text-xs font-semibold uppercase tracking-wider text-[#6B6259]"
          >
            Paste Vendor Email or Line-Item Quote
          </label>
          <textarea
            id="quote-text"
            rows={4}
            value={quoteText}
            onChange={(e) => setQuoteText(e.target.value)}
            placeholder="Paste proposal text here (e.g., Base dinner package $12,500 for 100 guests. Client provides tables, linens, and glassware. 22% service fee + 8.25% tax...)"
            className="mt-1.5 w-full rounded-lg border border-[#E3DDD3] bg-white p-3.5 text-sm text-[#241E1A] placeholder:text-[#6B6259]/60 focus:border-[#4A5D46] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[#6B6259]">
            Missing inclusions automatically receive market replacement estimates for fair comparison.
          </p>
          <button
            type="submit"
            disabled={analyzing}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#4A5D46] px-5 py-2.5 text-xs font-semibold text-[#FAF8F4] transition-colors hover:bg-[#3c4d39] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-4 w-4" />
            {analyzing ? 'Normalizing Quote...' : 'Normalize & Add to Comparison'}
          </button>
        </div>
      </form>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F2EFE9] p-1">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                categoryFilter === cat
                  ? 'bg-white text-[#241E1A] shadow-xs'
                  : 'text-[#6B6259] hover:text-[#241E1A]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
        <span className="text-xs text-[#6B6259]">
          Sorted lowest to highest True All-In Cost
        </span>
      </div>

      {/* Side-by-Side Comparison Table */}
      {filteredQuotes.length === 0 ? (
        <div className="rounded-2xl border border-[#E3DDD3] bg-white p-10 text-center">
          <FileText className="mx-auto h-7 w-7 text-[#6B6259]" />
          <p className="mt-3 font-editorial text-2xl text-[#241E1A]">No quotes normalized yet</p>
          <p className="mt-1 text-sm text-[#6B6259]">
            Paste a vendor email or upload a PDF above to generate an apples-to-apples breakdown.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[#E3DDD3] bg-white">
          <table className="w-full min-w-[780px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E3DDD3] bg-[#F2EFE9]/70">
                <th className="px-4 py-3.5 text-xs font-semibold uppercase tracking-wider text-[#6B6259]">
                  Comparison Line Item
                </th>
                {filteredQuotes.map((q) => (
                  <th key={q.id} className="px-4 py-3.5 align-top">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-editorial text-lg font-semibold text-[#241E1A]">
                          {q.vendorName}
                        </p>
                        <p className="text-xs font-normal text-[#6B6259]">
                          {q.category} · {q.sourceType.toUpperCase()}
                          {lowestCost !== null && q.trueAllInCost === lowestCost
                            ? ' · Lowest All-In'
                            : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void deleteQuote(q.id)}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#6B6259] hover:bg-[#E3DDD3]/50 hover:text-[#A63A32]"
                        aria-label={`Delete quote from ${q.vendorName}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3DDD3]">
              <tr>
                <td className="px-4 py-3 text-xs font-medium text-[#6B6259]">Base Fee</td>
                {filteredQuotes.map((q) => (
                  <td key={q.id} className="px-4 py-3 font-mono-num text-sm text-[#241E1A]">
                    {formatMoney(q.baseFee)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-4 py-3 text-xs font-medium text-[#6B6259]">
                  Tables / Linens Included
                </td>
                {filteredQuotes.map((q) => (
                  <td key={q.id} className="px-4 py-3 text-xs">
                    {q.tablesLinensIncluded ? (
                      <span className="font-medium text-[#3D6B4F]">Yes (Included)</span>
                    ) : (
                      <span className="font-mono-num font-medium text-[#B4691E]">
                        No (+Est. {formatMoney(q.tablesLinensEstValue)})
                      </span>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-4 py-3 text-xs font-medium text-[#6B6259]">
                  Bar / Glassware Included
                </td>
                {filteredQuotes.map((q) => (
                  <td key={q.id} className="px-4 py-3 text-xs">
                    {q.barGlasswareIncluded ? (
                      <span className="font-medium text-[#3D6B4F]">Yes (Included)</span>
                    ) : (
                      <span className="font-mono-num font-medium text-[#B4691E]">
                        No (+Est. {formatMoney(q.barGlasswareEstValue)})
                      </span>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-4 py-3 text-xs font-medium text-[#6B6259]">
                  Staffing / Setup Included
                </td>
                {filteredQuotes.map((q) => (
                  <td key={q.id} className="px-4 py-3 text-xs">
                    {q.staffingSetupIncluded ? (
                      <span className="font-medium text-[#3D6B4F]">Yes (Included)</span>
                    ) : (
                      <span className="font-mono-num font-medium text-[#B4691E]">
                        No (+Est. {formatMoney(q.staffingSetupEstValue)})
                      </span>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-4 py-3 text-xs font-medium text-[#6B6259]">
                  Taxes &amp; Service Fees
                </td>
                {filteredQuotes.map((q) => (
                  <td key={q.id} className="px-4 py-3 font-mono-num text-sm text-[#241E1A]">
                    {formatMoney(q.taxesServiceFees)}
                  </td>
                ))}
              </tr>
              <tr className="bg-[#FAF8F4]">
                <td className="px-4 py-4 text-xs font-semibold uppercase tracking-wider text-[#241E1A]">
                  True All-In Cost
                </td>
                {filteredQuotes.map((q) => (
                  <td key={q.id} className="px-4 py-4">
                    <span
                      className={`font-mono-num text-lg font-semibold ${
                        lowestCost !== null && q.trueAllInCost === lowestCost
                          ? 'text-[#3D6B4F]'
                          : 'text-[#241E1A]'
                      }`}
                    >
                      {formatMoney(q.trueAllInCost)}
                    </span>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-4 py-3 text-xs font-medium text-[#6B6259]">Analyst Notes</td>
                {filteredQuotes.map((q) => (
                  <td
                    key={q.id}
                    className="px-4 py-3 align-top text-xs leading-relaxed text-[#6B6259]"
                  >
                    {q.notes || '—'}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
