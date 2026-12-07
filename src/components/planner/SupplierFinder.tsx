import React, { useState } from 'react';
import { BookmarkPlus, Check, ExternalLink, Search, Trash2 } from 'lucide-react';
import { useWedding } from '../../context/WeddingContext';
import { findGroundedVendors } from '../../lib/aiClient';
import type { SupplierSearchResult, VendorStatus } from '../../types/wedding';

const STATUS_OPTIONS: VendorStatus[] = ['Researching', 'Contacted', 'Quoted', 'Booked'];

export const SupplierFinder: React.FC = () => {
  const { vendors, saveVendor, deleteVendor, isOnline } = useWedding();

  const [category, setCategory] = useState('Florals');
  const [location, setLocation] = useState('Napa Valley, CA');
  const [guestCount, setGuestCount] = useState(110);
  const [maxBudget, setMaxBudget] = useState(7500);
  const [mustHaves, setMustHaves] = useState(
    'Sustainable foam-free arrangements, olive branches, warm alabaster florals'
  );

  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<SupplierSearchResult[]>([]);
  const [groundingSources, setGroundingSources] = useState<{ title: string; uri: string }[]>([]);
  const [savedNames, setSavedNames] = useState<Set<string>>(new Set());

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOnline) {
      setError('Supplier Finder requires an internet connection for Google Search grounding.');
      return;
    }
    setError(null);
    setSearching(true);
    try {
      const res = await findGroundedVendors({
        category,
        location,
        guestCount,
        maxBudget,
        mustHaves,
      });
      setResults(res.vendors || []);
      setGroundingSources(res.sources || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to search vendors right now.');
    } finally {
      setSearching(false);
    }
  };

  const handleSaveToPipeline = async (v: SupplierSearchResult) => {
    await saveVendor({
      name: v.name,
      category: v.category || category,
      location: v.location || location,
      contactEmail: v.contactHint?.includes('@') ? v.contactHint : '',
      websiteUrl: v.websiteUrl || '',
      status: 'Researching',
      estimatedPrice: Number(v.estimatedPrice) || 0,
      notes: `${v.summary} Fit: ${v.mustHaveFit}`.slice(0, 1200),
    });
    setSavedNames((prev) => new Set(prev).add(v.name));
  };

  const handleStatusChange = async (vendorId: string, nextStatus: VendorStatus) => {
    const existing = vendors.find((v) => v.id === vendorId);
    if (!existing) return;
    await saveVendor(
      {
        name: existing.name,
        category: existing.category,
        location: existing.location,
        contactEmail: existing.contactEmail,
        websiteUrl: existing.websiteUrl,
        status: nextStatus,
        estimatedPrice: existing.estimatedPrice,
        notes: existing.notes,
      },
      vendorId
    );
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-[#E3DDD3] pb-6">
        <p className="text-xs uppercase tracking-widest text-[#6B6259]">
          Google Search Grounded Discovery
        </p>
        <h2 className="mt-1 font-editorial text-3xl font-medium text-[#241E1A]">
          Supplier Finder &amp; Vendor Pipeline
        </h2>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#A63A32]/30 bg-[#A63A32]/10 px-4 py-3 text-sm text-[#A63A32]"
        >
          {error}
        </div>
      )}

      {/* Search Form */}
      <form
        onSubmit={handleSearch}
        className="space-y-4 rounded-2xl border border-[#E3DDD3] bg-[#F2EFE9]/60 p-6"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="sf-cat"
              className="block text-xs font-semibold uppercase tracking-wider text-[#6B6259]"
            >
              Category
            </label>
            <input
              id="sf-cat"
              type="text"
              required
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="e.g., Florals, Catering, Strings"
              className="mt-1.5 w-full rounded-lg border border-[#E3DDD3] bg-white px-3 py-2 text-sm text-[#241E1A] focus:border-[#4A5D46] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="sf-loc"
              className="block text-xs font-semibold uppercase tracking-wider text-[#6B6259]"
            >
              Location
            </label>
            <input
              id="sf-loc"
              type="text"
              required
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="City or region"
              className="mt-1.5 w-full rounded-lg border border-[#E3DDD3] bg-white px-3 py-2 text-sm text-[#241E1A] focus:border-[#4A5D46] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="sf-guests"
              className="block text-xs font-semibold uppercase tracking-wider text-[#6B6259]"
            >
              Guest Count
            </label>
            <input
              id="sf-guests"
              type="number"
              min={10}
              max={1000}
              value={guestCount}
              onChange={(e) => setGuestCount(Number(e.target.value))}
              className="mt-1.5 w-full rounded-lg border border-[#E3DDD3] bg-white px-3 py-2 font-mono-num text-sm text-[#241E1A] focus:border-[#4A5D46] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="sf-budget"
              className="block text-xs font-semibold uppercase tracking-wider text-[#6B6259]"
            >
              Max Budget (USD)
            </label>
            <input
              id="sf-budget"
              type="number"
              min={500}
              step={250}
              value={maxBudget}
              onChange={(e) => setMaxBudget(Number(e.target.value))}
              className="mt-1.5 w-full rounded-lg border border-[#E3DDD3] bg-white px-3 py-2 font-mono-num text-sm text-[#241E1A] focus:border-[#4A5D46] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label
              htmlFor="sf-must"
              className="block text-xs font-semibold uppercase tracking-wider text-[#6B6259]"
            >
              Must-Haves &amp; Aesthetic Fit
            </label>
            <input
              id="sf-must"
              type="text"
              value={mustHaves}
              onChange={(e) => setMustHaves(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-[#E3DDD3] bg-white px-3 py-2 text-sm text-[#241E1A] focus:border-[#4A5D46] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-[#4A5D46] px-5 py-2 text-xs font-semibold text-[#FAF8F4] transition-colors hover:bg-[#3c4d39] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Search className="h-4 w-4" />
            {searching ? 'Searching Web...' : 'Find Matching Suppliers'}
          </button>
        </div>
      </form>

      {/* Search Results */}
      {results.length > 0 && (
        <section className="space-y-4">
          <h3 className="text-sm font-semibold text-[#241E1A]">
            Discovered Suppliers ({results.length})
          </h3>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {results.map((r, i) => {
              const isSaved =
                savedNames.has(r.name) ||
                vendors.some((v) => v.name.toLowerCase() === r.name.toLowerCase());
              return (
                <article
                  key={`${r.name}-${i}`}
                  className="flex flex-col justify-between rounded-2xl border border-[#E3DDD3] bg-white p-5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h4 className="font-editorial text-2xl font-medium text-[#241E1A]">
                          {r.name}
                        </h4>
                        <p className="text-xs text-[#6B6259]">
                          {r.category} · {r.location} · Est.{' '}
                          <span className="font-mono-num font-medium text-[#241E1A]">
                            ${Number(r.estimatedPrice || 0).toLocaleString()}
                          </span>
                        </p>
                      </div>
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-[#6B6259]">{r.summary}</p>
                    {r.mustHaveFit && (
                      <p className="mt-2 text-xs text-[#4A5D46]">Fit: {r.mustHaveFit}</p>
                    )}
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#E3DDD3] pt-4">
                    {r.websiteUrl ? (
                      <a
                        href={r.websiteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B6259] underline decoration-[#E3DDD3] underline-offset-4 hover:text-[#241E1A]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Visit Website
                      </a>
                    ) : (
                      <span />
                    )}

                    <button
                      type="button"
                      disabled={isSaved}
                      onClick={() => void handleSaveToPipeline(r)}
                      className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        isSaved
                          ? 'bg-[#3D6B4F]/10 text-[#3D6B4F]'
                          : 'bg-[#4A5D46] text-[#FAF8F4] hover:bg-[#3c4d39]'
                      }`}
                    >
                      {isSaved ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          Saved to Pipeline
                        </>
                      ) : (
                        <>
                          <BookmarkPlus className="h-3.5 w-3.5" />
                          Save to Pipeline
                        </>
                      )}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {groundingSources.length > 0 && (
            <div className="rounded-xl border border-[#E3DDD3] bg-[#FAF8F4] p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#6B6259]">
                Search Grounding Sources
              </p>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
                {groundingSources.slice(0, 8).map((s, idx) => (
                  <a
                    key={`${s.uri}-${idx}`}
                    href={s.uri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#4A5D46] underline underline-offset-2 hover:text-[#241E1A]"
                  >
                    <ExternalLink className="h-3 w-3" />
                    {s.title}
                  </a>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Saved Vendor Pipeline */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#241E1A]">
            Saved Vendor Pipeline ({vendors.length})
          </h3>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-[#E3DDD3] bg-white">
          <table className="w-full min-w-[680px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E3DDD3] bg-[#F2EFE9]/70 text-xs uppercase tracking-wider text-[#6B6259]">
                <th className="px-4 py-3 font-semibold">Vendor</th>
                <th className="px-4 py-3 font-semibold">Category &amp; Location</th>
                <th className="px-4 py-3 text-right font-semibold">Est. Price</th>
                <th className="px-4 py-3 font-semibold">Pipeline Stage</th>
                <th className="px-4 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3DDD3]">
              {vendors.map((v) => (
                <tr key={v.id} className="hover:bg-[#FAF8F4]">
                  <td className="px-4 py-3.5">
                    <p className="font-medium text-[#241E1A]">{v.name}</p>
                    {v.notes && (
                      <p className="mt-0.5 max-w-md truncate text-xs text-[#6B6259]">{v.notes}</p>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-[#6B6259]">
                    {v.category} · {v.location}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono-num text-sm text-[#241E1A]">
                    ${Number(v.estimatedPrice || 0).toLocaleString()}
                  </td>
                  <td className="px-4 py-3.5">
                    <select
                      aria-label={`Stage for ${v.name}`}
                      value={v.status}
                      onChange={(e) => void handleStatusChange(v.id, e.target.value as VendorStatus)}
                      className="rounded-lg border border-[#E3DDD3] bg-[#FAF8F4] px-2.5 py-1.5 text-xs font-medium text-[#241E1A] focus:border-[#4A5D46] focus:outline-none"
                    >
                      {STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => void deleteVendor(v.id)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#6B6259] hover:bg-[#F2EFE9] hover:text-[#A63A32]"
                      aria-label={`Delete ${v.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
