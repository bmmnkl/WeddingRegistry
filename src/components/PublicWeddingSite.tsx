import React, { useMemo, useState } from 'react';
import { Calendar, Check, Compass, Lock, MapPin, Utensils } from 'lucide-react';
import {
  DEFAULT_EDITORIAL_PALETTE,
  HERO_ESTATE_IMAGE,
  VENUE_RECEPTION_IMAGE,
} from '../data/defaultWedding';
import { useWedding } from '../context/WeddingContext';
import { PWAInstallButton } from './PWAInstallButton';

interface PublicWeddingSiteProps {
  onOpenPlanner: () => void;
}

function getContrastText(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#FAF8F4';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? '#241E1A' : '#FAF8F4';
}

function getDaysUntil(dateStr: string): number | null {
  const target = new Date(`${dateStr}T16:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const diff = Math.ceil((target.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  return diff > 0 ? diff : 0;
}

const MEAL_CHOICES = [
  'Herb-Crusted Sea Bass',
  'Roasted Duck Breast with Fig Jus',
  'Charred Maitake & Polenta (Vegan)',
  "Children's Pasta & Seasonal Fruit",
];

export const PublicWeddingSite: React.FC<PublicWeddingSiteProps> = ({ onOpenPlanner }) => {
  const { weddingConfig, submitPublicRsvp } = useWedding();

  const palette = weddingConfig.publishTheme
    ? weddingConfig.activePalette
    : DEFAULT_EDITORIAL_PALETTE;

  const primaryText = useMemo(() => getContrastText(palette.primaryHex), [palette.primaryHex]);
  const daysUntil = useMemo(
    () => getDaysUntil(weddingConfig.weddingDate),
    [weddingConfig.weddingDate]
  );

  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [venueImgFailed, setVenueImgFailed] = useState(false);

  // RSVP form state
  const [guestName, setGuestName] = useState('');
  const [email, setEmail] = useState('');
  const [attending, setAttending] = useState(true);
  const [partyCount, setPartyCount] = useState(2);
  const [mealChoice, setMealChoice] = useState(MEAL_CHOICES[0]);
  const [dietaryNotes, setDietaryNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedReceipt, setSubmittedReceipt] = useState<{
    guestName: string;
    attending: boolean;
    partyCount: number;
    queuedOffline: boolean;
  } | null>(null);

  const handleRsvpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guestName.trim()) {
      setSubmitError('Please enter your full name or household name.');
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const { queuedOffline } = await submitPublicRsvp({
        guestName: guestName.trim(),
        email: email.trim() || undefined,
        attending,
        partyCount: attending ? partyCount : 1,
        mealChoice: attending ? mealChoice : 'Not attending',
        dietaryNotes: dietaryNotes.trim(),
      });
      setSubmittedReceipt({
        guestName: guestName.trim(),
        attending,
        partyCount: attending ? partyCount : 1,
        queuedOffline,
      });
      setGuestName('');
      setEmail('');
      setDietaryNotes('');
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to record RSVP right now. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const cssVars = {
    '--w-primary': palette.primaryHex,
    '--w-secondary': palette.secondaryHex,
    '--w-accent': palette.accentHex,
    '--w-surface': palette.surfaceHex,
    '--w-ink': palette.inkHex,
  } as React.CSSProperties;

  return (
    <div
      style={cssVars}
      className="min-h-screen bg-[#FAF8F4] text-[#241E1A] transition-colors duration-300"
    >
      {/* Top Navigation Bar — 3-Zone Contract */}
      <header className="sticky top-0 z-30 border-b border-[#E3DDD3] bg-[#FAF8F4]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          <a
            href="#top"
            className="font-editorial text-2xl font-semibold tracking-tight text-[#241E1A] whitespace-nowrap shrink-0"
          >
            {weddingConfig.coupleNames}
          </a>

          <nav
            aria-label="Wedding sections"
            className="hidden items-center gap-7 text-sm font-medium text-[#6B6259] md:flex"
          >
            <a
              href="#schedule"
              className="transition-colors hover:text-[#241E1A] whitespace-nowrap shrink-0"
            >
              Schedule
            </a>
            <a
              href="#venue"
              className="transition-colors hover:text-[#241E1A] whitespace-nowrap shrink-0"
            >
              Venue
            </a>
            <a
              href="#travel"
              className="transition-colors hover:text-[#241E1A] whitespace-nowrap shrink-0"
            >
              Travel
            </a>
            <a
              href="#rsvp"
              className="transition-colors hover:text-[#241E1A] whitespace-nowrap shrink-0"
            >
              RSVP
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <a
              href="#rsvp"
              style={{ backgroundColor: palette.primaryHex, color: primaryText }}
              className="inline-flex min-h-[40px] items-center justify-center rounded-lg px-4 py-2 text-xs font-semibold tracking-wide transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
            >
              RSVP Online
            </a>
          </div>
        </div>
      </header>

      {/* Hero Editorial Exhibition Section */}
      <main id="top">
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-10 sm:px-6 lg:px-8 lg:pt-14">
          <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12 lg:gap-12">
            <div className="flex flex-col justify-between lg:col-span-5">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-widest text-[#6B6259]">
                  <span>{weddingConfig.dateDisplay}</span>
                  <span aria-hidden="true">·</span>
                  <span>{weddingConfig.locationDisplay}</span>
                </div>

                <h1 className="mt-5 font-editorial text-4xl font-medium leading-[1.08] tracking-tight text-[#241E1A] text-balance sm:text-5xl lg:text-[3.5rem]">
                  {weddingConfig.headline}
                </h1>

                <p className="mt-6 max-w-prose text-base leading-relaxed text-[#6B6259]">
                  {weddingConfig.storyIntro}
                </p>

                {weddingConfig.themeKeywords.length > 0 && (
                  <div className="mt-6 border-t border-[#E3DDD3] pt-4">
                    <p className="text-xs uppercase tracking-widest text-[#6B6259]">
                      {weddingConfig.publishTheme ? 'Published Vision Palette' : 'Weekend Mood'}
                    </p>
                    <p className="mt-1.5 text-sm font-medium text-[#241E1A]">
                      {weddingConfig.themeKeywords.join(' · ')}
                    </p>
                    <div className="mt-3 flex items-center gap-2" aria-label="Wedding color palette">
                      {[
                        palette.primaryHex,
                        palette.secondaryHex,
                        palette.accentHex,
                        palette.surfaceHex,
                        palette.inkHex,
                      ].map((hex, i) => (
                        <div key={`${hex}-${i}`} className="flex items-center gap-1.5">
                          <span
                            className="h-5 w-5 rounded-full border border-[#E3DDD3]"
                            style={{ backgroundColor: hex }}
                            title={hex}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <a
                  href="#rsvp"
                  style={{ backgroundColor: palette.primaryHex, color: primaryText }}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-lg px-6 py-2.5 text-sm font-semibold transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
                >
                  Confirm Attendance
                </a>
                <PWAInstallButton variant="editorial" />
                <button
                  type="button"
                  onClick={onOpenPlanner}
                  className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-medium text-[#6B6259] underline decoration-[#E3DDD3] underline-offset-4 transition-colors hover:text-[#241E1A] whitespace-nowrap shrink-0"
                >
                  <Lock className="h-3.5 w-3.5" />
                  Family Planner
                </button>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="relative h-full min-h-[300px] overflow-hidden rounded-2xl border border-[#E3DDD3] bg-[#F2EFE9]">
                {!heroImgFailed ? (
                  <img
                    src={HERO_ESTATE_IMAGE}
                    alt={`${weddingConfig.coupleNames} wedding courtyard at ${weddingConfig.venueName}`}
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="h-full w-full object-cover lg:aspect-auto aspect-[16/10]"
                  />
                ) : (
                  <div
                    className="flex h-full min-h-[340px] flex-col items-center justify-center p-10 text-center"
                    style={{
                      background: `linear-gradient(135deg, ${palette.surfaceHex}, ${palette.accentHex}33)`,
                    }}
                  >
                    <p className="font-editorial text-3xl italic text-[#241E1A]">
                      {weddingConfig.coupleNames}
                    </p>
                    <p className="mt-2 text-sm text-[#6B6259]">{weddingConfig.venueName}</p>
                  </div>
                )}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent p-6">
                  <p className="text-xs uppercase tracking-widest text-[#FAF8F4]/80">
                    {weddingConfig.venueName}
                  </p>
                  <p className="mt-1 font-editorial text-xl text-[#FAF8F4]">
                    {weddingConfig.dateDisplay}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 4-column Operational Utility Strip */}
          <div className="mt-10 grid grid-cols-2 gap-4 border-y border-[#E3DDD3] py-6 sm:grid-cols-4">
            <div>
              <p className="text-xs uppercase tracking-widest text-[#6B6259]">Celebration Date</p>
              <p className="mt-1 font-editorial text-xl font-medium text-[#241E1A]">
                {weddingConfig.dateDisplay}
              </p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-widest text-[#6B6259]">Countdown</p>
              <p className="mt-1 font-mono-num text-xl font-medium text-[#241E1A]">
                {daysUntil !== null ? `${daysUntil} Days` : 'Upcoming'}
              </p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-widest text-[#6B6259]">Estate Venue</p>
              <p className="mt-1 font-editorial text-xl font-medium text-[#241E1A]">
                {weddingConfig.venueName}
              </p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-widest text-[#6B6259]">Attire</p>
              <p className="mt-1 text-sm font-medium text-[#241E1A]">
                {weddingConfig.dressCode || 'Garden Black-Tie Optional'}
              </p>
            </div>
          </div>
        </section>

        {/* Weekend Schedule Section */}
        <section
          id="schedule"
          className="border-t border-[#E3DDD3] bg-[#F2EFE9]/60 py-16 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="text-xs uppercase tracking-widest text-[#6B6259]">
                  01 · Order of Events
                </p>
                <h2 className="mt-2 font-editorial text-3xl font-medium text-[#241E1A] sm:text-4xl">
                  The Weekend Schedule
                </h2>
              </div>
              <p className="max-w-md text-sm leading-relaxed text-[#6B6259]">
                Every gathering takes place within walking distance across the olive terraces and
                glasshouse conservatory.
              </p>
            </div>

            <div className="mt-10 divide-y divide-[#E3DDD3] border-y border-[#E3DDD3]">
              {weddingConfig.scheduleItems.map((item, idx) => (
                <article
                  key={item.id}
                  className="grid grid-cols-1 gap-4 py-6 sm:grid-cols-12 sm:items-baseline"
                >
                  <div className="sm:col-span-3">
                    <p className="font-mono-num text-xs text-[#6B6259]">
                      {String(idx + 1).padStart(2, '0')} · {item.day}
                    </p>
                    <p
                      className="mt-1 font-mono-num text-sm font-medium"
                      style={{ color: palette.primaryHex }}
                    >
                      {item.time}
                    </p>
                  </div>
                  <div className="sm:col-span-5">
                    <h3 className="font-editorial text-2xl font-medium text-[#241E1A]">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-[#6B6259]">
                      {item.description}
                    </p>
                  </div>
                  <div className="sm:col-span-4 sm:text-right">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-[#6B6259]">
                      <MapPin className="h-3.5 w-3.5" style={{ color: palette.secondaryHex }} />
                      {item.location}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Venue & Travel Logistics */}
        <section id="venue" className="py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
              <div className="lg:col-span-6">
                <div className="h-full overflow-hidden rounded-2xl border border-[#E3DDD3] bg-[#F2EFE9]">
                  {!venueImgFailed ? (
                    <img
                      src={VENUE_RECEPTION_IMAGE}
                      alt={`Reception dining table at ${weddingConfig.venueName}`}
                      referrerPolicy="no-referrer"
                      onError={() => setVenueImgFailed(true)}
                      className="h-full w-full object-cover aspect-[4/3] lg:aspect-auto"
                    />
                  ) : (
                    <div className="flex h-full min-h-[280px] items-center justify-center p-8">
                      <p className="font-editorial text-2xl text-[#6B6259]">
                        {weddingConfig.venueName}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div id="travel" className="flex flex-col justify-between lg:col-span-6">
                <div>
                  <p className="text-xs uppercase tracking-widest text-[#6B6259]">
                    02 · Setting &amp; Logistics
                  </p>
                  <h2 className="mt-2 font-editorial text-3xl font-medium text-[#241E1A] sm:text-4xl">
                    {weddingConfig.venueName}
                  </h2>
                  <p className="mt-2 text-sm font-medium" style={{ color: palette.secondaryHex }}>
                    {weddingConfig.venueAddress}
                  </p>

                  <div className="mt-6 space-y-6 border-t border-[#E3DDD3] pt-6">
                    <div>
                      <h3 className="flex items-center gap-2 text-sm font-semibold text-[#241E1A]">
                        <Calendar className="h-4 w-4" style={{ color: palette.primaryHex }} />
                        Grounds &amp; Ceremony Flow
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#6B6259]">
                        {weddingConfig.venueNotes}
                      </p>
                    </div>

                    <div>
                      <h3 className="flex items-center gap-2 text-sm font-semibold text-[#241E1A]">
                        <Compass className="h-4 w-4" style={{ color: palette.primaryHex }} />
                        Airports, Shuttles &amp; Accommodations
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#6B6259]">
                        {weddingConfig.travelInfo}
                      </p>
                    </div>

                    <div>
                      <h3 className="flex items-center gap-2 text-sm font-semibold text-[#241E1A]">
                        <Utensils className="h-4 w-4" style={{ color: palette.primaryHex }} />
                        Dress Code &amp; Terrain Note
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#6B6259]">
                        {weddingConfig.dressCode}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive RSVP Section */}
        <section
          id="rsvp"
          className="border-t border-[#E3DDD3] bg-[#F2EFE9]/70 py-16 sm:py-20"
        >
          <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
            <div className="text-center">
              <p className="text-xs uppercase tracking-widest text-[#6B6259]">
                03 · Kindly Reply
              </p>
              <h2 className="mt-2 font-editorial text-3xl font-medium text-[#241E1A] sm:text-4xl">
                Wedding Weekend RSVP
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-[#6B6259]">
                Your response goes straight to our family guest ledger—even if you submit from an
                area with spotty reception, it saves locally and syncs automatically.
              </p>
            </div>

            <div className="mt-10 rounded-2xl border border-[#E3DDD3] bg-[#FAF8F4] p-6 sm:p-10">
              {submittedReceipt ? (
                <div className="py-6 text-center">
                  <div
                    style={{ backgroundColor: palette.primaryHex, color: primaryText }}
                    className="mx-auto flex h-12 w-12 items-center justify-center rounded-full"
                  >
                    <Check className="h-6 w-6" />
                  </div>
                  <h3 className="mt-4 font-editorial text-3xl font-medium text-[#241E1A]">
                    Thank you, {submittedReceipt.guestName}
                  </h3>
                  <p className="mt-2 text-sm text-[#6B6259]">
                    {submittedReceipt.attending
                      ? `We have confirmed ${submittedReceipt.partyCount} guest${submittedReceipt.partyCount === 1 ? '' : 's'} for the celebration.`
                      : 'We have recorded your regrets and will celebrate with you from afar.'}
                  </p>
                  {submittedReceipt.queuedOffline && (
                    <p className="mt-3 text-xs font-medium text-[#8C6D46]">
                      Saved offline on this device — will sync to the guest ledger automatically
                      once reconnected.
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => setSubmittedReceipt(null)}
                    className="mt-6 rounded-lg border border-[#E3DDD3] px-5 py-2.5 text-xs font-semibold text-[#241E1A] transition-colors hover:bg-[#F2EFE9]"
                  >
                    Submit Another Response
                  </button>
                </div>
              ) : (
                <form onSubmit={handleRsvpSubmit} className="space-y-6">
                  {submitError && (
                    <div
                      role="alert"
                      className="rounded-lg border border-[#A63A32]/30 bg-[#A63A32]/10 px-4 py-3 text-sm text-[#A63A32]"
                    >
                      {submitError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="rsvp-name"
                        className="block text-xs font-semibold uppercase tracking-wider text-[#6B6259]"
                      >
                        Guest or Household Name *
                      </label>
                      <input
                        id="rsvp-name"
                        type="text"
                        required
                        maxLength={120}
                        value={guestName}
                        onChange={(e) => setGuestName(e.target.value)}
                        placeholder="e.g., Eleanor Vance & Guest"
                        className="mt-2 w-full rounded-lg border border-[#E3DDD3] bg-white px-3.5 py-2.5 text-sm text-[#241E1A] placeholder:text-[#6B6259]/50 focus:border-[#4A5D46] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="rsvp-email"
                        className="block text-xs font-semibold uppercase tracking-wider text-[#6B6259]"
                      >
                        Email for Weekend Updates
                      </label>
                      <input
                        id="rsvp-email"
                        type="email"
                        maxLength={160}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="mt-2 w-full rounded-lg border border-[#E3DDD3] bg-white px-3.5 py-2.5 text-sm text-[#241E1A] placeholder:text-[#6B6259]/50 focus:border-[#4A5D46] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-semibold uppercase tracking-wider text-[#6B6259]">
                      Will you be attending? *
                    </span>
                    <div className="mt-2 grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setAttending(true)}
                        style={
                          attending
                            ? {
                                backgroundColor: palette.primaryHex,
                                color: primaryText,
                                borderColor: palette.primaryHex,
                              }
                            : undefined
                        }
                        className={`min-h-[44px] rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors ${
                          attending
                            ? ''
                            : 'border-[#E3DDD3] bg-white text-[#241E1A] hover:bg-[#F2EFE9]'
                        }`}
                      >
                        Yes, joyfully accepts
                      </button>
                      <button
                        type="button"
                        onClick={() => setAttending(false)}
                        style={
                          !attending
                            ? {
                                backgroundColor: palette.secondaryHex,
                                color: getContrastText(palette.secondaryHex),
                                borderColor: palette.secondaryHex,
                              }
                            : undefined
                        }
                        className={`min-h-[44px] rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors ${
                          !attending
                            ? ''
                            : 'border-[#E3DDD3] bg-white text-[#241E1A] hover:bg-[#F2EFE9]'
                        }`}
                      >
                        Regretfully declines
                      </button>
                    </div>
                  </div>

                  {attending && (
                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="rsvp-party"
                          className="block text-xs font-semibold uppercase tracking-wider text-[#6B6259]"
                        >
                          Party Count
                        </label>
                        <select
                          id="rsvp-party"
                          value={partyCount}
                          onChange={(e) => setPartyCount(Number(e.target.value))}
                          className="mt-2 w-full rounded-lg border border-[#E3DDD3] bg-white px-3.5 py-2.5 text-sm text-[#241E1A] focus:border-[#4A5D46] focus:outline-none"
                        >
                          {[1, 2, 3, 4, 5, 6].map((n) => (
                            <option key={n} value={n}>
                              {n} {n === 1 ? 'Guest' : 'Guests'}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="rsvp-meal"
                          className="block text-xs font-semibold uppercase tracking-wider text-[#6B6259]"
                        >
                          Entrée Selection
                        </label>
                        <select
                          id="rsvp-meal"
                          value={mealChoice}
                          onChange={(e) => setMealChoice(e.target.value)}
                          className="mt-2 w-full rounded-lg border border-[#E3DDD3] bg-white px-3.5 py-2.5 text-sm text-[#241E1A] focus:border-[#4A5D46] focus:outline-none"
                        >
                          {MEAL_CHOICES.map((meal) => (
                            <option key={meal} value={meal}>
                              {meal}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="rsvp-dietary"
                      className="block text-xs font-semibold uppercase tracking-wider text-[#6B6259]"
                    >
                      Dietary Notes or Song Request
                    </label>
                    <textarea
                      id="rsvp-dietary"
                      rows={3}
                      maxLength={400}
                      value={dietaryNotes}
                      onChange={(e) => setDietaryNotes(e.target.value)}
                      placeholder="Allergies, accessibility notes, or a note for the couple..."
                      className="mt-2 w-full rounded-lg border border-[#E3DDD3] bg-white px-3.5 py-2.5 text-sm text-[#241E1A] placeholder:text-[#6B6259]/50 focus:border-[#4A5D46] focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    style={{ backgroundColor: palette.primaryHex, color: primaryText }}
                    className="w-full min-h-[48px] rounded-lg px-6 py-3 text-sm font-semibold transition-opacity hover:opacity-90 disabled:opacity-50"
                  >
                    {submitting ? 'Saving Response...' : 'Send RSVP'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-[#E3DDD3] bg-[#FAF8F4] py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-[#6B6259] sm:flex-row sm:px-6 lg:px-8">
          <p>
            {weddingConfig.coupleNames} · {weddingConfig.dateDisplay} · {weddingConfig.locationDisplay}
          </p>
          <div className="flex items-center gap-5">
            <PWAInstallButton variant="editorial" />
            <button
              type="button"
              onClick={onOpenPlanner}
              className="inline-flex items-center gap-1.5 font-medium text-[#241E1A] underline decoration-[#E3DDD3] underline-offset-4 hover:decoration-[#241E1A]"
            >
              <Lock className="h-3.5 w-3.5" />
              Planner Dashboard
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
