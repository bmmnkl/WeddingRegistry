import React, { useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink, Mail, RefreshCw, Send, Sparkles, X } from 'lucide-react';
import { useWedding } from '../../context/WeddingContext';
import { generateEmailReplyDraft } from '../../lib/aiClient';
import { fetchGmailVendorMessages, sendGmailMessage } from '../../lib/gmailClient';
import type { GmailMessageSummary } from '../../types/wedding';
import { GoogleSignInButton } from './GoogleSignInButton';

export const GmailInboxDrafts: React.FC = () => {
  const {
    gmailToken,
    signInWithGoogle,
    authError,
    weddingConfig,
    emailDrafts,
    saveEmailDraft,
    isOnline,
  } = useWedding();

  const [searchQuery, setSearchQuery] = useState('in:inbox');
  const [messages, setMessages] = useState<GmailMessageSummary[]>([]);
  const [loadingInbox, setLoadingInbox] = useState(false);
  const [selectedMsg, setSelectedMsg] = useState<GmailMessageSummary | null>(null);

  const [incomingSummary, setIncomingSummary] = useState('');
  const [draftSubject, setDraftSubject] = useState('');
  const [draftBody, setDraftBody] = useState('');
  const [activeDraftId, setActiveDraftId] = useState<string | undefined>(undefined);
  const [drafting, setDrafting] = useState(false);

  const [showSendConfirm, setShowSendConfirm] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendSuccess, setSendSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadInbox = async (token: string, queryOverride?: string) => {
    const activeQuery = queryOverride ?? searchQuery;
    setLoadingInbox(true);
    setError(null);
    try {
      const list = await fetchGmailVendorMessages(token, activeQuery);
      setMessages(list);
      if (list.length > 0) {
        setSelectedMsg((prev) =>
          prev && list.some((m) => m.id === prev.id) ? prev : list[0]
        );
      } else {
        setSelectedMsg(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch Gmail messages.');
    } finally {
      setLoadingInbox(false);
    }
  };

  useEffect(() => {
    if (gmailToken) {
      void loadInbox(gmailToken);
    }
  }, [gmailToken]);

  const handleSelectMessage = (msg: GmailMessageSummary) => {
    setSelectedMsg(msg);
    setSendSuccess(null);
    setError(null);
    const existingDraft = emailDrafts.find((d) => d.messageId === msg.id);
    if (existingDraft) {
      setActiveDraftId(existingDraft.id);
      setIncomingSummary(existingDraft.incomingSummary);
      setDraftSubject(existingDraft.draftSubject);
      setDraftBody(existingDraft.draftBody);
    } else {
      setActiveDraftId(undefined);
      setIncomingSummary('');
      setDraftSubject(msg.subject.startsWith('Re:') ? msg.subject : `Re: ${msg.subject}`);
      setDraftBody('');
    }
  };

  const handleGenerateDraft = async () => {
    if (!selectedMsg) return;
    if (!isOnline) {
      setError('Generating an AI reply requires an internet connection.');
      return;
    }
    setError(null);
    setDrafting(true);
    try {
      const res = await generateEmailReplyDraft({
        vendorName: selectedMsg.fromName,
        vendorEmail: selectedMsg.fromEmail,
        subject: selectedMsg.subject,
        emailBody: selectedMsg.bodyText || selectedMsg.snippet,
        weddingContext: `${weddingConfig.coupleNames}, ${weddingConfig.dateDisplay} at ${weddingConfig.venueName}, ${weddingConfig.locationDisplay}`,
      });
      setIncomingSummary(res.incomingSummary);
      setDraftSubject(res.draftSubject);
      setDraftBody(res.draftBody);
      const id = await saveEmailDraft(
        {
          messageId: selectedMsg.id,
          vendorEmail: selectedMsg.fromEmail,
          vendorName: selectedMsg.fromName,
          incomingSummary: res.incomingSummary,
          draftSubject: res.draftSubject,
          draftBody: res.draftBody,
          status: 'Draft',
        },
        activeDraftId
      );
      setActiveDraftId(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate reply draft.');
    } finally {
      setDrafting(false);
    }
  };

  const handleConfirmSend = async () => {
    if (!gmailToken || !selectedMsg) return;
    setSending(true);
    setError(null);
    try {
      await sendGmailMessage(gmailToken, {
        to: selectedMsg.fromEmail,
        subject: draftSubject,
        body: draftBody,
        threadId: selectedMsg.threadId,
      });
      await saveEmailDraft(
        {
          messageId: selectedMsg.id,
          vendorEmail: selectedMsg.fromEmail,
          vendorName: selectedMsg.fromName,
          incomingSummary: incomingSummary || selectedMsg.snippet,
          draftSubject,
          draftBody,
          status: 'Sent',
        },
        activeDraftId
      );
      setShowSendConfirm(false);
      setSendSuccess(`Reply sent to ${selectedMsg.fromEmail}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send reply via Gmail.');
      setShowSendConfirm(false);
    } finally {
      setSending(false);
    }
  };

  if (!gmailToken) {
    return (
      <div className="space-y-6">
        <div className="border-b border-[#E3DDD3] pb-6">
          <p className="text-xs uppercase tracking-widest text-[#6B6259]">
            Workspace Communication
          </p>
          <h2 className="mt-1 font-editorial text-3xl font-medium text-[#241E1A]">
            Gmail Vendor Inbox &amp; Drafts
          </h2>
        </div>

        <div className="rounded-2xl border border-[#E3DDD3] bg-white p-8 text-center">
          <Mail className="mx-auto h-8 w-8 text-[#4A5D46]" />
          <h3 className="mt-4 font-editorial text-2xl font-medium text-[#241E1A]">
            Connect Gmail for this session
          </h3>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#6B6259]">
            For your security, Gmail access tokens stay strictly in memory and clear on page reload.
            Reconnect with Google to read vendor threads and approve reply drafts.
          </p>
          {authError && (
            <div
              role="alert"
              className="mx-auto mt-4 max-w-md rounded-lg border border-[#A63A32]/30 bg-[#A63A32]/10 px-4 py-2.5 text-xs text-[#A63A32]"
            >
              {authError}
            </div>
          )}
          <div className="mt-6 flex justify-center">
            <GoogleSignInButton
              onClick={() => void signInWithGoogle(true)}
              label="Connect Gmail with Google"
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#E3DDD3] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs uppercase tracking-widest text-[#6B6259]">
            Workspace Communication
          </p>
          <h2 className="mt-1 font-editorial text-3xl font-medium text-[#241E1A]">
            Gmail Vendor Inbox &amp; Drafts
          </h2>
        </div>

        <div className="flex flex-col items-stretch gap-2 sm:items-end">
          <div className="flex items-center gap-1 rounded-lg bg-[#F2EFE9] p-1 self-start sm:self-end">
            <button
              type="button"
              onClick={() => {
                setSearchQuery('in:inbox');
                void loadInbox(gmailToken, 'in:inbox');
              }}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                searchQuery === 'in:inbox'
                  ? 'bg-white text-[#241E1A] shadow-xs'
                  : 'text-[#6B6259] hover:text-[#241E1A]'
              }`}
            >
              All Inbox
            </button>
            <button
              type="button"
              onClick={() => {
                const q = 'in:inbox (wedding OR quote OR venue OR catering OR floral OR photography)';
                setSearchQuery(q);
                void loadInbox(gmailToken, q);
              }}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                searchQuery.includes('wedding OR quote')
                  ? 'bg-white text-[#241E1A] shadow-xs'
                  : 'text-[#6B6259] hover:text-[#241E1A]'
              }`}
            >
              Wedding &amp; Vendors
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void loadInbox(gmailToken);
            }}
            className="flex flex-wrap items-center gap-2"
          >
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Gmail filter query"
              className="w-full rounded-lg border border-[#E3DDD3] bg-white px-3 py-2 text-xs text-[#241E1A] sm:w-72 focus:border-[#4A5D46] focus:outline-none"
            />
            <button
              type="submit"
              disabled={loadingInbox}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E3DDD3] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#241E1A] hover:bg-[#F2EFE9] whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingInbox ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </form>
        </div>
      </div>

      {error && (() => {
        const enableUrlMatch = error.match(/https:\/\/console\.developers\.google\.com\/apis\/api\/gmail\.googleapis\.com\/[^\s]+/);
        return (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#A63A32]/30 bg-[#A63A32]/10 px-4 py-3 text-sm text-[#A63A32]"
          >
            <div className="space-y-1">
              <p>{error}</p>
              {enableUrlMatch && (
                <p className="text-xs text-[#6B6259]">
                  After enabling the Gmail API in Google Cloud Console, wait 30–60 seconds and click Retry Refresh.
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {enableUrlMatch ? (
                <>
                  <a
                    href={enableUrlMatch[0]}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#A63A32] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 whitespace-nowrap"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Enable Gmail API
                  </a>
                  <button
                    type="button"
                    onClick={() => gmailToken && void loadInbox(gmailToken)}
                    className="rounded-lg border border-[#A63A32]/40 bg-white px-3 py-1.5 text-xs font-semibold text-[#A63A32] hover:bg-[#FAF8F4] whitespace-nowrap"
                  >
                    Retry Refresh
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => void signInWithGoogle(true)}
                  className="rounded-lg border border-[#A63A32]/40 bg-white px-3 py-1.5 text-xs font-semibold text-[#A63A32] hover:bg-[#FAF8F4] whitespace-nowrap"
                >
                  Reconnect Gmail Permissions
                </button>
              )}
            </div>
          </div>
        );
      })()}

      {sendSuccess && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-[#3D6B4F]/30 bg-[#3D6B4F]/10 px-4 py-3 text-sm text-[#3D6B4F]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{sendSuccess}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Incoming Vendor Messages List */}
        <div className="rounded-2xl border border-[#E3DDD3] bg-white lg:col-span-5">
          <div className="border-b border-[#E3DDD3] px-4 py-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6B6259]">
              Matching Inbox Threads ({messages.length})
            </h3>
          </div>

          {loadingInbox ? (
            <div className="space-y-3 p-4">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-16 animate-pulse rounded-lg bg-[#F2EFE9]" />
              ))}
            </div>
          ) : messages.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#6B6259]">
              No matching messages found. Try broadening the Gmail search query above (e.g.{' '}
              <code>in:inbox</code>).
            </div>
          ) : (
            <div className="divide-y divide-[#E3DDD3]">
              {messages.map((msg) => {
                const active = selectedMsg?.id === msg.id;
                const savedDraft = emailDrafts.find((d) => d.messageId === msg.id);
                return (
                  <button
                    key={msg.id}
                    type="button"
                    onClick={() => handleSelectMessage(msg)}
                    className={`w-full px-4 py-3.5 text-left transition-colors ${
                      active ? 'bg-[#F2EFE9]' : 'hover:bg-[#FAF8F4]'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-[#241E1A]">
                        {msg.fromName}
                      </p>
                      {savedDraft && (
                        <span
                          className={`text-xs font-medium shrink-0 ${
                            savedDraft.status === 'Sent' ? 'text-[#3D6B4F]' : 'text-[#8C6D46]'
                          }`}
                        >
                          {savedDraft.status}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs font-medium text-[#241E1A]">
                      {msg.subject}
                    </p>
                    <p className="mt-1 line-clamp-2 text-xs text-[#6B6259]">{msg.snippet}</p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Summary & Inline Draft Editor */}
        <div className="rounded-2xl border border-[#E3DDD3] bg-white p-6 lg:col-span-7">
          {!selectedMsg ? (
            <div className="flex h-full min-h-[260px] items-center justify-center text-sm text-[#6B6259]">
              Select a vendor message on the left to summarize and compose a reply.
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E3DDD3] pb-4">
                <div>
                  <p className="text-xs text-[#6B6259]">
                    From {selectedMsg.fromName} &lt;{selectedMsg.fromEmail}&gt;
                  </p>
                  <h3 className="mt-1 font-editorial text-2xl font-medium text-[#241E1A]">
                    {selectedMsg.subject}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => void handleGenerateDraft()}
                  disabled={drafting}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#4A5D46] px-4 py-2 text-xs font-semibold text-[#FAF8F4] hover:bg-[#3c4d39] disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {drafting ? 'Drafting...' : 'Summarize & Draft Reply'}
                </button>
              </div>

              <div className="rounded-xl border border-[#E3DDD3] bg-[#FAF8F4] p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#6B6259]">
                  {incomingSummary ? 'AI Summary' : 'Incoming Message Preview'}
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-[#241E1A]">
                  {incomingSummary || selectedMsg.bodyText || selectedMsg.snippet}
                </p>
              </div>

              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="draft-subj"
                    className="block text-xs font-semibold uppercase tracking-wider text-[#6B6259]"
                  >
                    Reply Subject
                  </label>
                  <input
                    id="draft-subj"
                    type="text"
                    value={draftSubject}
                    onChange={(e) => setDraftSubject(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-[#E3DDD3] bg-white px-3.5 py-2 text-sm text-[#241E1A] focus:border-[#4A5D46] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="draft-body"
                    className="block text-xs font-semibold uppercase tracking-wider text-[#6B6259]"
                  >
                    Inline Reply Draft
                  </label>
                  <textarea
                    id="draft-body"
                    rows={7}
                    value={draftBody}
                    onChange={(e) => setDraftBody(e.target.value)}
                    placeholder="Click Summarize & Draft Reply above, or write your reply directly..."
                    className="mt-1.5 w-full rounded-lg border border-[#E3DDD3] bg-white p-3.5 text-sm leading-relaxed text-[#241E1A] focus:border-[#4A5D46] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3">
                <button
                  type="button"
                  disabled={!draftBody.trim() || !draftSubject.trim()}
                  onClick={() => setShowSendConfirm(true)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#241E1A] px-5 py-2.5 text-xs font-semibold text-[#FAF8F4] hover:bg-[#3a312b] disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <Send className="h-3.5 w-3.5" />
                  Approve &amp; Send
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Mandatory Explicit Confirmation Modal Before Sending Email */}
      {showSendConfirm && selectedMsg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-[#E3DDD3] bg-[#FAF8F4] p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <h3 className="font-editorial text-2xl font-semibold text-[#241E1A]">
                Confirm Sending Email
              </h3>
              <button
                type="button"
                onClick={() => setShowSendConfirm(false)}
                className="rounded-lg p-1.5 text-[#6B6259] hover:bg-[#F2EFE9]"
                aria-label="Cancel"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-xs text-[#6B6259]">
              This will send an email directly from your connected Gmail account.
            </p>

            <div className="mt-4 space-y-2 rounded-xl border border-[#E3DDD3] bg-white p-4 text-xs">
              <p>
                <strong className="text-[#6B6259]">To:</strong> {selectedMsg.fromEmail}
              </p>
              <p>
                <strong className="text-[#6B6259]">Subject:</strong> {draftSubject}
              </p>
              <p className="mt-2 whitespace-pre-wrap border-t border-[#E3DDD3] pt-2 text-[#241E1A]">
                {draftBody}
              </p>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowSendConfirm(false)}
                className="min-h-[40px] rounded-lg border border-[#E3DDD3] px-4 py-2 text-xs font-medium text-[#241E1A] hover:bg-[#F2EFE9]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={sending}
                onClick={() => void handleConfirmSend()}
                className="min-h-[40px] rounded-lg bg-[#4A5D46] px-5 py-2 text-xs font-semibold text-[#FAF8F4] hover:bg-[#3c4d39] disabled:opacity-50"
              >
                {sending ? 'Sending...' : 'Confirm & Send Email'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
