import React, { useState } from 'react';
import {
  ArrowLeft,
  Calculator,
  Compass,
  ExternalLink,
  LogOut,
  Mail,
  Palette,
  Scale,
  Settings,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { OWNER_EMAIL } from '../../data/defaultWedding';
import { useWedding } from '../../context/WeddingContext';
import { PWAInstallButton } from '../PWAInstallButton';
import { AttendanceReminders } from './AttendanceReminders';
import { BudgetTracker } from './BudgetTracker';
import { GmailInboxDrafts } from './GmailInboxDrafts';
import { GoogleSignInButton } from './GoogleSignInButton';
import { QuoteComparator } from './QuoteComparator';
import { SupplierFinder } from './SupplierFinder';
import { VisionMoodBoard } from './VisionMoodBoard';

type PlannerTab = 'vision' | 'quotes' | 'vendors' | 'inbox' | 'budget' | 'guests' | 'settings';

interface PlannerDashboardProps {
  onOpenWeddingSite: () => void;
}

export const PlannerDashboard: React.FC<PlannerDashboardProps> = ({ onOpenWeddingSite }) => {
  const {
    authReady,
    user,
    isApprovedCollaborator,
    accessChecking,
    authError,
    signInWithGoogle,
    signOutUser,
    collaborators,
    addCollaborator,
    removeCollaborator,
    weddingConfig,
    saveWeddingConfig,
  } = useWedding();

  const [activeTab, setActiveTab] = useState<PlannerTab>('vision');
  const [collabEmail, setCollabEmail] = useState('');
  const [collabName, setCollabName] = useState('');
  const [siteSaving, setSiteSaving] = useState(false);

  // Local editable copy for Settings tab
  const [coupleNames, setCoupleNames] = useState(weddingConfig.coupleNames);
  const [dateDisplay, setDateDisplay] = useState(weddingConfig.dateDisplay);
  const [locationDisplay, setLocationDisplay] = useState(weddingConfig.locationDisplay);
  const [headline, setHeadline] = useState(weddingConfig.headline);
  const [venueName, setVenueName] = useState(weddingConfig.venueName);
  const [venueAddress, setVenueAddress] = useState(weddingConfig.venueAddress);
  const [travelInfo, setTravelInfo] = useState(weddingConfig.travelInfo);

  if (!authReady || accessChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF8F4] p-6">
        <div className="text-center">
          <p className="font-editorial text-3xl text-[#241E1A]">Atelier Vows</p>
          <p className="mt-2 text-sm text-[#6B6259]">Verifying family planner access...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen flex-col justify-between bg-[#FAF8F4] p-6">
        <header className="mx-auto flex w-full max-w-4xl items-center justify-between">
          <button
            type="button"
            onClick={onOpenWeddingSite}
            className="inline-flex items-center gap-2 text-xs font-medium text-[#6B6259] hover:text-[#241E1A]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Wedding Website
          </button>
          <PWAInstallButton variant="planner" />
        </header>

        <main className="mx-auto w-full max-w-md rounded-2xl border border-[#E3DDD3] bg-white p-8 text-center">
          <p className="text-xs uppercase tracking-widest text-[#6B6259]">
            Protected Family Workspace
          </p>
          <h1 className="mt-2 font-editorial text-4xl font-medium text-[#241E1A]">
            Wedding Planner Studio
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#6B6259]">
            Sign in with an approved Google account to collaborate on your mood board, vendor
            quotes, supplier search, Gmail inbox, budget ledger, and guest RSVPs.
          </p>

          {authError && (
            <div className="mt-4 rounded-lg border border-[#A63A32]/30 bg-[#A63A32]/10 p-3 text-xs text-[#A63A32]">
              {authError}
            </div>
          )}

          <div className="mt-6 flex justify-center">
            <GoogleSignInButton onClick={() => void signInWithGoogle(false)} />
          </div>
        </main>

        <footer className="text-center text-xs text-[#6B6259]">
          {weddingConfig.coupleNames} · Family Collaboration Access
        </footer>
      </div>
    );
  }

  if (!isApprovedCollaborator) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF8F4] p-6">
        <div className="w-full max-w-md rounded-2xl border border-[#E3DDD3] bg-white p-8 text-center">
          <p className="text-xs uppercase tracking-widest text-[#A63A32]">Access Restricted</p>
          <h1 className="mt-2 font-editorial text-3xl font-medium text-[#241E1A]">
            Not on Family Allowlist
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#6B6259]">
            You are signed in as <strong>{user.email}</strong>, which has not been invited to this
            wedding&apos;s Planner Dashboard yet. Ask the primary planner ({OWNER_EMAIL}) to add
            your email under Family Settings.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={onOpenWeddingSite}
              className="min-h-[42px] rounded-lg border border-[#E3DDD3] px-4 py-2 text-xs font-semibold text-[#241E1A] hover:bg-[#F2EFE9]"
            >
              View Wedding Website
            </button>
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="min-h-[42px] rounded-lg bg-[#241E1A] px-4 py-2 text-xs font-semibold text-[#FAF8F4]"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  const navItems: Array<{ id: PlannerTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'vision', label: 'Vision', icon: Palette },
    { id: 'quotes', label: 'Quotes', icon: Scale },
    { id: 'vendors', label: 'Vendors', icon: Compass },
    { id: 'inbox', label: 'Inbox', icon: Mail },
    { id: 'budget', label: 'Budget', icon: Calculator },
    { id: 'guests', label: 'Guests', icon: Users },
    { id: 'settings', label: 'Family', icon: Settings },
  ];

  const handleSaveSiteSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSiteSaving(true);
    try {
      await saveWeddingConfig({
        coupleNames,
        dateDisplay,
        locationDisplay,
        headline,
        venueName,
        venueAddress,
        travelInfo,
      });
    } finally {
      setSiteSaving(false);
    }
  };

  const handleAddCollaborator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collabEmail.trim()) return;
    await addCollaborator(collabEmail, collabName);
    setCollabEmail('');
    setCollabName('');
  };

  return (
    <div className="min-h-screen bg-[#FAF8F4] pb-20 text-[#241E1A] md:pb-0">
      <div className="flex min-h-screen">
        {/* Desktop Sidebar */}
        <aside className="hidden w-60 shrink-0 flex-col justify-between border-r border-[#E3DDD3] bg-[#F2EFE9]/50 p-5 md:flex">
          <div>
            <div className="border-b border-[#E3DDD3] pb-4">
              <p className="font-editorial text-2xl font-semibold text-[#241E1A]">Atelier Vows</p>
              <p className="mt-0.5 text-xs text-[#6B6259] truncate">
                {weddingConfig.coupleNames}
              </p>
            </div>

            <nav aria-label="Planner sections" className="mt-5 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`flex w-full min-h-[42px] items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#4A5D46] text-[#FAF8F4]'
                        : 'text-[#6B6259] hover:bg-[#E3DDD3]/50 hover:text-[#241E1A]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="space-y-3 border-t border-[#E3DDD3] pt-4">
            <button
              type="button"
              onClick={onOpenWeddingSite}
              className="flex w-full min-h-[40px] items-center justify-between rounded-lg border border-[#E3DDD3] bg-white px-3 py-2 text-xs font-semibold text-[#241E1A] hover:bg-[#FAF8F4]"
            >
              <span>Public Website</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </button>
            <div className="flex items-center justify-between gap-2 text-xs text-[#6B6259]">
              <span className="truncate">{user.email}</span>
              <button
                type="button"
                onClick={() => void signOutUser()}
                title="Sign out"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-[#E3DDD3]/60 hover:text-[#241E1A]"
                aria-label="Sign out"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </aside>

        {/* Main Content Workspace */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Compact Top Bar (Mobile + Desktop Utility) */}
          <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-[#E3DDD3] bg-[#FAF8F4]/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-editorial text-xl font-semibold text-[#241E1A] md:hidden truncate">
                Atelier Vows
              </span>
              <span className="hidden text-xs font-medium text-[#6B6259] md:inline">
                Planner Studio / {navItems.find((i) => i.id === activeTab)?.label}
              </span>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <PWAInstallButton variant="planner" />
              <button
                type="button"
                onClick={onOpenWeddingSite}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E3DDD3] bg-white px-3 py-1.5 text-xs font-semibold text-[#241E1A] hover:bg-[#F2EFE9] md:hidden whitespace-nowrap shrink-0"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Site
              </button>
            </div>
          </header>

          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
            {activeTab === 'vision' && <VisionMoodBoard />}
            {activeTab === 'quotes' && <QuoteComparator />}
            {activeTab === 'vendors' && <SupplierFinder />}
            {activeTab === 'inbox' && <GmailInboxDrafts />}
            {activeTab === 'budget' && <BudgetTracker />}
            {activeTab === 'guests' && <AttendanceReminders />}
            {activeTab === 'settings' && (
              <div className="space-y-8">
                <div className="border-b border-[#E3DDD3] pb-6">
                  <p className="text-xs uppercase tracking-widest text-[#6B6259]">
                    Access &amp; Content
                  </p>
                  <h2 className="mt-1 font-editorial text-3xl font-medium text-[#241E1A]">
                    Family Collaborators &amp; Website Details
                  </h2>
                </div>

                {/* Family Collaborator Allowlist */}
                <section className="rounded-2xl border border-[#E3DDD3] bg-white p-6">
                  <h3 className="text-sm font-semibold text-[#241E1A]">
                    Approved Family Collaborators
                  </h3>
                  <p className="mt-1 text-xs text-[#6B6259]">
                    Only Google accounts listed here can open and edit this Planner Dashboard.
                  </p>

                  <form
                    onSubmit={handleAddCollaborator}
                    className="mt-4 flex flex-col gap-3 sm:flex-row"
                  >
                    <input
                      type="email"
                      required
                      value={collabEmail}
                      onChange={(e) => setCollabEmail(e.target.value)}
                      placeholder="family.member@gmail.com"
                      className="flex-1 rounded-lg border border-[#E3DDD3] bg-[#FAF8F4] px-3.5 py-2 text-sm focus:border-[#4A5D46] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={collabName}
                      onChange={(e) => setCollabName(e.target.value)}
                      placeholder="Name & relation (e.g., Mom)"
                      className="sm:w-56 rounded-lg border border-[#E3DDD3] bg-[#FAF8F4] px-3.5 py-2 text-sm focus:border-[#4A5D46] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-[#4A5D46] px-4 py-2 text-xs font-semibold text-[#FAF8F4] hover:bg-[#3c4d39] whitespace-nowrap shrink-0"
                    >
                      <UserPlus className="h-4 w-4" />
                      Invite Family
                    </button>
                  </form>

                  <div className="mt-5 divide-y divide-[#E3DDD3] border-t border-[#E3DDD3]">
                    {collaborators.map((c) => (
                      <div
                        key={c.id}
                        className="flex items-center justify-between gap-4 py-3 text-sm"
                      >
                        <div>
                          <p className="font-medium text-[#241E1A]">
                            {c.displayName} · <span className="text-xs text-[#6B6259]">{c.role}</span>
                          </p>
                          <p className="text-xs text-[#6B6259]">{c.email}</p>
                        </div>
                        {c.email.toLowerCase() !== OWNER_EMAIL.toLowerCase() && (
                          <button
                            type="button"
                            onClick={() => void removeCollaborator(c.id)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#6B6259] hover:bg-[#F2EFE9] hover:text-[#A63A32]"
                            aria-label={`Remove ${c.email}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </section>

                {/* Public Wedding Website Details Editor */}
                <form
                  onSubmit={handleSaveSiteSettings}
                  className="space-y-4 rounded-2xl border border-[#E3DDD3] bg-white p-6"
                >
                  <h3 className="text-sm font-semibold text-[#241E1A]">
                    Public Wedding Website Copy (/wedding)
                  </h3>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B6259]">
                        Couple Names
                      </label>
                      <input
                        type="text"
                        required
                        value={coupleNames}
                        onChange={(e) => setCoupleNames(e.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-[#E3DDD3] bg-[#FAF8F4] px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B6259]">
                        Display Date
                      </label>
                      <input
                        type="text"
                        required
                        value={dateDisplay}
                        onChange={(e) => setDateDisplay(e.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-[#E3DDD3] bg-[#FAF8F4] px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B6259]">
                        Location
                      </label>
                      <input
                        type="text"
                        required
                        value={locationDisplay}
                        onChange={(e) => setLocationDisplay(e.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-[#E3DDD3] bg-[#FAF8F4] px-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B6259]">
                      Hero Headline
                    </label>
                    <input
                      type="text"
                      required
                      value={headline}
                      onChange={(e) => setHeadline(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-[#E3DDD3] bg-[#FAF8F4] px-3 py-2 text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B6259]">
                        Venue Name
                      </label>
                      <input
                        type="text"
                        required
                        value={venueName}
                        onChange={(e) => setVenueName(e.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-[#E3DDD3] bg-[#FAF8F4] px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B6259]">
                        Venue Address
                      </label>
                      <input
                        type="text"
                        required
                        value={venueAddress}
                        onChange={(e) => setVenueAddress(e.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-[#E3DDD3] bg-[#FAF8F4] px-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B6259]">
                      Travel &amp; Shuttle Details
                    </label>
                    <textarea
                      rows={3}
                      value={travelInfo}
                      onChange={(e) => setTravelInfo(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-[#E3DDD3] bg-[#FAF8F4] p-3 text-sm"
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={siteSaving}
                      className="min-h-[42px] rounded-lg bg-[#4A5D46] px-5 py-2 text-xs font-semibold text-[#FAF8F4] hover:bg-[#3c4d39] disabled:opacity-50"
                    >
                      {siteSaving ? 'Saving Website Details...' : 'Save Website Details'}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </main>
        </div>
      </div>

      {/* Mobile Bottom Thumb-Zone Navigation Bar (<= 15% viewport height) */}
      <nav
        aria-label="Mobile planner navigation"
        className="fixed bottom-0 left-0 right-0 z-30 grid grid-cols-7 border-t border-[#E3DDD3] bg-[#FAF8F4]/95 backdrop-blur-md md:hidden"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex min-h-[54px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[10px] font-medium ${
                active ? 'text-[#4A5D46]' : 'text-[#6B6259]'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="truncate max-w-full">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
