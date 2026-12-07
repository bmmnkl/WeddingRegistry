import React, { useMemo, useState } from 'react';
import { BellRing, CheckCircle2, ExternalLink, Plus, Trash2, X } from 'lucide-react';
import { useWedding } from '../../context/WeddingContext';
import { sendGmailMessage } from '../../lib/gmailClient';
import type { GuestStatus } from '../../types/wedding';

const STATUS_FILTERS: Array<'All' | GuestStatus> = [
  'All',
  'Confirmed',
  'Pending',
  'Invited',
  'Declined',
];

export const AttendanceReminders: React.FC = () => {
  const {
    guests,
    saveGuest,
    deleteGuest,
    gmailToken,
    signInWithGoogle,
    weddingConfig,
  } = useWedding();

  const [filter, setFilter] = useState<'All' | GuestStatus>('All');
  const [showAdd, setShowAdd] = useState(false);
  const [guestName, setGuestName] = useState('');
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<GuestStatus>('Invited');
  const [partyCount, setPartyCount] = useState(2);

  const [showReminderModal, setShowReminderModal] = useState(false);
  const [reminderSubject, setReminderSubject] = useState(
    `Friendly RSVP Reminder: ${weddingConfig.coupleNames} (${weddingConfig.dateDisplay})`
  );
  const [reminderBody, setReminderBody] = useState(
    `Hello,\n\nWe are finalizing headcount and catering selections for ${weddingConfig.coupleNames}'s celebration on ${weddingConfig.dateDisplay} at ${weddingConfig.venueName}. Kindly submit your RSVP at your earliest convenience.\n\nWarmly,\nThe Wedding Planning Family`
  );
  const [sendingReminders, setSendingReminders] = useState(false);
  const [reminderNotice, setReminderNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const counts = useMemo(() => {
    const invited = guests.reduce((acc, g) => acc + (g.partyCount || 1), 0);
    const confirmed = guests
      .filter((g) => g.status === 'Confirmed')
      .reduce((acc, g) => acc + (g.partyCount || 1), 0);
    const declined = guests
      .filter((g) => g.status === 'Declined')
      .reduce((acc, g) => acc + (g.partyCount || 1), 0);
    const pending = guests
      .filter((g) => g.status === 'Pending' || g.status === 'Invited')
      .reduce((acc, g) => acc + (g.partyCount || 1), 0);
    return {
      invitedHouseholds: guests.length,
      invited,
      confirmed,
      declined,
      pending,
    };
  }, [guests]);

  const pendingGuestsWithEmail = useMemo(
    () =>
      guests.filter(
        (g) => (g.status === 'Pending' || g.status === 'Invited') && g.email && g.email.includes('@')
      ),
    [guests]
  );

  const filteredGuests = useMemo(
    () => (filter === 'All' ? guests : guests.filter((g) => g.status === filter)),
    [guests, filter]
  );

  const handleAddGuest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guestName.trim()) return;
    await saveGuest({
      guestName: guestName.trim(),
      email: email.trim() || undefined,
      status,
      partyCount: Math.max(1, partyCount),
      mealChoice: '',
      dietaryNotes: '',
    });
    setGuestName('');
    setEmail('');
    setPartyCount(2);
    setShowAdd(false);
  };

  const handleConfirmSendReminders = async () => {
    if (!gmailToken) {
      await signInWithGoogle(true);
      return;
    }
    setSendingReminders(true);
    setError(null);
    let sentCount = 0;
    try {
      const timestamp = new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
      for (const guest of pendingGuestsWithEmail) {
        if (!guest.email) continue;
        await sendGmailMessage(gmailToken, {
          to: guest.email,
          subject: reminderSubject,
          body: `Dear ${guest.guestName},\n\n${reminderBody}`,
        });
        await saveGuest(
          {
            guestName: guest.guestName,
            email: guest.email,
            status: guest.status,
            partyCount: guest.partyCount,
            mealChoice: guest.mealChoice,
            dietaryNotes: guest.dietaryNotes,
            lastRemindedAt: timestamp,
          },
          guest.id
        );
        sentCount += 1;
      }
      setShowReminderModal(false);
      setReminderNotice(
        `Sent RSVP reminders to ${sentCount} pending household${sentCount === 1 ? '' : 's'} via Gmail.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send guest reminders.');
      setShowReminderModal(false);
    } finally {
      setSendingReminders(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#E3DDD3] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs uppercase tracking-widest text-[#6B6259]">
            Guest Roster &amp; Headcount
          </p>
          <h2 className="mt-1 font-editorial text-3xl font-medium text-[#241E1A]">
            Attendance &amp; Automated Reminders
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setShowAdd((s) => !s)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#E3DDD3] bg-white px-4 py-2 text-xs font-semibold text-[#241E1A] hover:bg-[#F2EFE9] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Add Guest
          </button>

          <button
            type="button"
            onClick={() => setShowReminderModal(true)}
            disabled={pendingGuestsWithEmail.length === 0}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#4A5D46] px-4 py-2 text-xs font-semibold text-[#FAF8F4] hover:bg-[#3c4d39] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <BellRing className="h-4 w-4" />
            Send Reminder to Pending Guests ({pendingGuestsWithEmail.length})
          </button>
        </div>
      </div>

      {error && (() => {
        const enableUrlMatch = error.match(
          /https:\/\/console\.developers\.google\.com\/apis\/api\/gmail\.googleapis\.com\/[^\s]+/
        );
        return (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#A63A32]/30 bg-[#A63A32]/10 px-4 py-3 text-sm text-[#A63A32]"
          >
            <div className="space-y-1">
              <p>{error}</p>
              {enableUrlMatch && (
                <p className="text-xs text-[#6B6259]">
                  After enabling the Gmail API in Google Cloud Console, wait 30–60 seconds and try again.
                </p>
              )}
            </div>
            {enableUrlMatch && (
              <a
                href={enableUrlMatch[0]}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#A63A32] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 whitespace-nowrap shrink-0"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Enable Gmail API
              </a>
            )}
          </div>
        );
      })()}

      {reminderNotice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-[#3D6B4F]/30 bg-[#3D6B4F]/10 px-4 py-3 text-sm text-[#3D6B4F]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{reminderNotice}</span>
        </div>
      )}

      {/* Attendance KPI Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-[#E3DDD3] bg-white p-5">
          <p className="text-xs uppercase tracking-wider text-[#6B6259]">Invited</p>
          <p className="mt-2 font-mono-num text-3xl font-semibold text-[#241E1A]">
            {counts.invited}
          </p>
          <p className="mt-1 text-xs text-[#6B6259]">
            {counts.invitedHouseholds} households
          </p>
        </div>
        <div className="rounded-2xl border border-[#E3DDD3] bg-white p-5">
          <p className="text-xs uppercase tracking-wider text-[#6B6259]">Confirmed</p>
          <p className="mt-2 font-mono-num text-3xl font-semibold text-[#3D6B4F]">
            {counts.confirmed}
          </p>
          <p className="mt-1 text-xs text-[#6B6259]">Attending guests</p>
        </div>
        <div className="rounded-2xl border border-[#E3DDD3] bg-white p-5">
          <p className="text-xs uppercase tracking-wider text-[#6B6259]">Declined</p>
          <p className="mt-2 font-mono-num text-3xl font-semibold text-[#A63A32]">
            {counts.declined}
          </p>
          <p className="mt-1 text-xs text-[#6B6259]">With regrets</p>
        </div>
        <div className="rounded-2xl border border-[#E3DDD3] bg-white p-5">
          <p className="text-xs uppercase tracking-wider text-[#6B6259]">Pending</p>
          <p className="mt-2 font-mono-num text-3xl font-semibold text-[#B4691E]">
            {counts.pending}
          </p>
          <p className="mt-1 text-xs text-[#6B6259]">Awaiting RSVP</p>
        </div>
      </div>

      {/* Add Guest Form */}
      {showAdd && (
        <form
          onSubmit={handleAddGuest}
          className="grid grid-cols-1 gap-4 rounded-2xl border border-[#E3DDD3] bg-[#F2EFE9]/70 p-6 sm:grid-cols-5 sm:items-end"
        >
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B6259]">
              Guest Name *
            </label>
            <input
              type="text"
              required
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder="e.g., Camille Laurent"
              className="mt-1.5 w-full rounded-lg border border-[#E3DDD3] bg-white px-3 py-2 text-sm focus:border-[#4A5D46] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B6259]">
              Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="guest@example.com"
              className="mt-1.5 w-full rounded-lg border border-[#E3DDD3] bg-white px-3 py-2 text-sm focus:border-[#4A5D46] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B6259]">
              Party / Status
            </label>
            <div className="mt-1.5 flex gap-2">
              <input
                type="number"
                min={1}
                max={12}
                value={partyCount}
                onChange={(e) => setPartyCount(Number(e.target.value))}
                className="w-16 rounded-lg border border-[#E3DDD3] bg-white px-2.5 py-2 font-mono-num text-sm focus:border-[#4A5D46] focus:outline-none"
              />
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as GuestStatus)}
                className="flex-1 rounded-lg border border-[#E3DDD3] bg-white px-2.5 py-2 text-sm focus:border-[#4A5D46] focus:outline-none"
              >
                <option value="Invited">Invited</option>
                <option value="Pending">Pending</option>
                <option value="Confirmed">Confirmed</option>
                <option value="Declined">Declined</option>
              </select>
            </div>
          </div>
          <button
            type="submit"
            className="min-h-[40px] rounded-lg bg-[#4A5D46] px-4 py-2 text-xs font-semibold text-[#FAF8F4] hover:bg-[#3c4d39]"
          >
            Save Guest
          </button>
        </form>
      )}

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F2EFE9] p-1 w-fit">
        {STATUS_FILTERS.map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setFilter(st)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              filter === st
                ? 'bg-white text-[#241E1A] shadow-xs'
                : 'text-[#6B6259] hover:text-[#241E1A]'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {/* Guest Table */}
      <div className="overflow-x-auto rounded-2xl border border-[#E3DDD3] bg-white">
        <table className="w-full min-w-[760px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[#E3DDD3] bg-[#F2EFE9]/70 text-xs uppercase tracking-wider text-[#6B6259]">
              <th className="px-4 py-3 font-semibold">Guest / Household</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 text-right font-semibold">Party</th>
              <th className="px-4 py-3 font-semibold">Meal &amp; Dietary Notes</th>
              <th className="px-4 py-3 font-semibold">Last Reminded</th>
              <th className="px-4 py-3 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E3DDD3]">
            {filteredGuests.map((g) => (
              <tr key={g.id} className="hover:bg-[#FAF8F4]">
                <td className="px-4 py-3.5">
                  <p className="font-medium text-[#241E1A]">{g.guestName}</p>
                  <p className="text-xs text-[#6B6259]">{g.email || 'No email on file'}</p>
                </td>
                <td className="px-4 py-3.5">
                  <select
                    aria-label={`RSVP status for ${g.guestName}`}
                    value={g.status}
                    onChange={(e) =>
                      void saveGuest(
                        {
                          guestName: g.guestName,
                          email: g.email,
                          status: e.target.value as GuestStatus,
                          partyCount: g.partyCount,
                          mealChoice: g.mealChoice,
                          dietaryNotes: g.dietaryNotes,
                          lastRemindedAt: g.lastRemindedAt,
                        },
                        g.id
                      )
                    }
                    className={`rounded-lg border border-[#E3DDD3] bg-[#FAF8F4] px-2.5 py-1 text-xs font-semibold ${
                      g.status === 'Confirmed'
                        ? 'text-[#3D6B4F]'
                        : g.status === 'Declined'
                          ? 'text-[#A63A32]'
                          : 'text-[#B4691E]'
                    }`}
                  >
                    <option value="Invited">Invited</option>
                    <option value="Pending">Pending</option>
                    <option value="Confirmed">Confirmed</option>
                    <option value="Declined">Declined</option>
                  </select>
                </td>
                <td className="px-4 py-3.5 text-right font-mono-num text-[#241E1A]">
                  {g.partyCount}
                </td>
                <td className="px-4 py-3.5 text-xs text-[#6B6259]">
                  {g.mealChoice || '—'}
                  {g.dietaryNotes ? ` · ${g.dietaryNotes}` : ''}
                </td>
                <td className="px-4 py-3.5 font-mono-num text-xs text-[#6B6259]">
                  {g.lastRemindedAt || 'Never'}
                </td>
                <td className="px-4 py-3.5 text-right">
                  <button
                    type="button"
                    onClick={() => void deleteGuest(g.id)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#6B6259] hover:bg-[#F2EFE9] hover:text-[#A63A32]"
                    aria-label={`Remove ${g.guestName}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mandatory Explicit Confirmation Modal for Bulk Pending Guest Reminders */}
      {showReminderModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-[#E3DDD3] bg-[#FAF8F4] p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <h3 className="font-editorial text-2xl font-semibold text-[#241E1A]">
                Send Reminder to {pendingGuestsWithEmail.length} Pending Guest
                {pendingGuestsWithEmail.length === 1 ? '' : 's'}?
              </h3>
              <button
                type="button"
                onClick={() => setShowReminderModal(false)}
                className="rounded-lg p-1.5 text-[#6B6259] hover:bg-[#F2EFE9]"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 rounded-xl border border-[#E3DDD3] bg-white p-3 text-xs text-[#6B6259]">
              <strong className="text-[#241E1A]">Recipients:</strong>{' '}
              {pendingGuestsWithEmail.map((g) => `${g.guestName} (${g.email})`).join(', ')}
            </div>

            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B6259]">
                  Email Subject
                </label>
                <input
                  type="text"
                  value={reminderSubject}
                  onChange={(e) => setReminderSubject(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E3DDD3] bg-white px-3 py-2 text-sm text-[#241E1A]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B6259]">
                  Reminder Message
                </label>
                <textarea
                  rows={5}
                  value={reminderBody}
                  onChange={(e) => setReminderBody(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E3DDD3] bg-white p-3 text-sm text-[#241E1A]"
                />
              </div>
            </div>

            {!gmailToken && (
              <p className="mt-3 text-xs text-[#B4691E]">
                Clicking below will prompt Google Sign-In to authorize Gmail sending for this
                session.
              </p>
            )}

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowReminderModal(false)}
                className="min-h-[40px] rounded-lg border border-[#E3DDD3] px-4 py-2 text-xs font-medium text-[#241E1A] hover:bg-[#F2EFE9]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={sendingReminders}
                onClick={() => void handleConfirmSendReminders()}
                className="min-h-[40px] rounded-lg bg-[#4A5D46] px-5 py-2 text-xs font-semibold text-[#FAF8F4] hover:bg-[#3c4d39] disabled:opacity-50"
              >
                {sendingReminders
                  ? 'Sending Reminders...'
                  : gmailToken
                    ? `Confirm & Send (${pendingGuestsWithEmail.length})`
                    : 'Connect Gmail & Send'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
