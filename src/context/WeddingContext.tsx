import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  DEFAULT_BUDGET_ITEMS,
  DEFAULT_GUESTS,
  DEFAULT_QUOTES,
  DEFAULT_VENDORS,
  DEFAULT_VISION_BOARD,
  DEFAULT_WEDDING_CONFIG,
  OWNER_EMAIL,
} from '../data/defaultWedding';
import {
  db,
  emailToDocId,
  getAccessToken,
  googleSignIn,
  handleFirestoreError,
  initAuth,
  logout,
  OperationType,
  testConnection,
} from '../lib/firebase';
import {
  countQueuedMutations,
  enqueueOfflineMutation,
  listQueuedMutations,
  readCachedSnapshot,
  removeQueuedMutation,
  writeCachedSnapshot,
} from '../lib/offlineQueue';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import type {
  BudgetItem,
  Collaborator,
  EmailDraftRecord,
  Guest,
  Vendor,
  VendorQuote,
  VisionBoardItem,
  WeddingConfig,
} from '../types/wedding';

interface WeddingContextValue {
  isOnline: boolean;
  pendingSyncCount: number;
  isSyncing: boolean;
  authReady: boolean;
  user: User | null;
  gmailToken: string | null;
  isApprovedCollaborator: boolean;
  accessChecking: boolean;
  authError: string | null;
  dataLoading: boolean;
  weddingConfig: WeddingConfig;
  visionBoard: VisionBoardItem[];
  quotes: VendorQuote[];
  vendors: Vendor[];
  budgetItems: BudgetItem[];
  guests: Guest[];
  collaborators: Collaborator[];
  emailDrafts: EmailDraftRecord[];
  signInWithGoogle: (forceConsent?: boolean) => Promise<void>;
  signOutUser: () => Promise<void>;
  syncPendingMutations: () => Promise<void>;
  saveWeddingConfig: (partial: Partial<WeddingConfig>) => Promise<void>;
  submitPublicRsvp: (rsvp: {
    guestName: string;
    email?: string;
    attending: boolean;
    partyCount: number;
    mealChoice: string;
    dietaryNotes: string;
  }) => Promise<{ queuedOffline: boolean }>;
  addVisionItem: (item: Omit<VisionBoardItem, 'id' | 'createdAt' | 'createdByUid'>) => Promise<void>;
  updateVisionItem: (id: string, partial: Partial<VisionBoardItem>) => Promise<void>;
  deleteVisionItem: (id: string) => Promise<void>;
  saveQuote: (quote: Omit<VendorQuote, 'id' | 'createdAt' | 'updatedAt' | 'createdByUid'>, existingId?: string) => Promise<void>;
  deleteQuote: (id: string) => Promise<void>;
  saveVendor: (vendor: Omit<Vendor, 'id' | 'createdAt' | 'updatedAt' | 'createdByUid'>, existingId?: string) => Promise<void>;
  deleteVendor: (id: string) => Promise<void>;
  saveBudgetItem: (item: Omit<BudgetItem, 'id' | 'createdAt' | 'updatedAt' | 'createdByUid'>, existingId?: string) => Promise<void>;
  deleteBudgetItem: (id: string) => Promise<void>;
  saveGuest: (guest: Omit<Guest, 'id' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<void>;
  deleteGuest: (id: string) => Promise<void>;
  addCollaborator: (email: string, displayName: string) => Promise<void>;
  removeCollaborator: (id: string) => Promise<void>;
  saveEmailDraft: (draft: Omit<EmailDraftRecord, 'id' | 'createdAt' | 'updatedAt' | 'createdByUid'>, existingId?: string) => Promise<string>;
}

const WeddingContext = createContext<WeddingContextValue | null>(null);

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function sanitizeOptional<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      out[k] = v;
    }
  }
  return out;
}

export const WeddingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isOnline = useOnlineStatus();
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [gmailToken, setGmailToken] = useState<string | null>(null);
  const [isApprovedCollaborator, setIsApprovedCollaborator] = useState(false);
  const [accessChecking, setAccessChecking] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [dataLoading, setDataLoading] = useState(true);

  const [weddingConfig, setWeddingConfig] = useState<WeddingConfig>(DEFAULT_WEDDING_CONFIG);
  const [visionBoard, setVisionBoard] = useState<VisionBoardItem[]>(DEFAULT_VISION_BOARD);
  const [quotes, setQuotes] = useState<VendorQuote[]>(DEFAULT_QUOTES);
  const [vendors, setVendors] = useState<Vendor[]>(DEFAULT_VENDORS);
  const [budgetItems, setBudgetItems] = useState<BudgetItem[]>(DEFAULT_BUDGET_ITEMS);
  const [guests, setGuests] = useState<Guest[]>(DEFAULT_GUESTS);
  const [collaborators, setCollaborators] = useState<Collaborator[]>([
    {
      id: emailToDocId(OWNER_EMAIL),
      email: OWNER_EMAIL,
      displayName: 'Primary Planner (Owner)',
      role: 'Owner',
    },
  ]);
  const [emailDrafts, setEmailDrafts] = useState<EmailDraftRecord[]>([]);

  const seedingCheckedRef = useRef(false);

  // Hydrate offline IndexedDB snapshots immediately on mount
  useEffect(() => {
    void testConnection();
    let mounted = true;
    (async () => {
      const [
        cachedConfig,
        cachedVision,
        cachedQuotes,
        cachedVendors,
        cachedBudget,
        cachedGuests,
        cachedCollabs,
        cachedDrafts,
        queuedCount,
      ] = await Promise.all([
        readCachedSnapshot<WeddingConfig>('weddingConfig'),
        readCachedSnapshot<VisionBoardItem[]>('visionBoard'),
        readCachedSnapshot<VendorQuote[]>('quotes'),
        readCachedSnapshot<Vendor[]>('vendors'),
        readCachedSnapshot<BudgetItem[]>('budgetItems'),
        readCachedSnapshot<Guest[]>('guests'),
        readCachedSnapshot<Collaborator[]>('collaborators'),
        readCachedSnapshot<EmailDraftRecord[]>('emailDrafts'),
        countQueuedMutations(),
      ]);

      if (!mounted) return;
      if (cachedConfig) setWeddingConfig(cachedConfig);
      if (cachedVision && cachedVision.length > 0) setVisionBoard(cachedVision);
      if (cachedQuotes && cachedQuotes.length > 0) setQuotes(cachedQuotes);
      if (cachedVendors && cachedVendors.length > 0) setVendors(cachedVendors);
      if (cachedBudget && cachedBudget.length > 0) setBudgetItems(cachedBudget);
      if (cachedGuests && cachedGuests.length > 0) setGuests(cachedGuests);
      if (cachedCollabs && cachedCollabs.length > 0) setCollaborators(cachedCollabs);
      if (cachedDrafts) setEmailDrafts(cachedDrafts);
      setPendingSyncCount(queuedCount);
      setDataLoading(false);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Subscribe to public wedding config (/weddings/main) for live theme updates
  useEffect(() => {
    const mainRef = doc(db, 'weddings', 'main');
    const unsub = onSnapshot(
      mainRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as WeddingConfig;
          setWeddingConfig(data);
          void writeCachedSnapshot('weddingConfig', data);
        }
      },
      (err) => {
        // Public visitors might hit offline or unseeded state before first admin setup; keep fallback cleanly
        console.warn('Public wedding config listener notice:', err.message);
      }
    );
    return unsub;
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = initAuth((nextUser, token) => {
      setUser(nextUser);
      setGmailToken(token ?? getAccessToken());
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Verify collaborator allowlist whenever user changes
  useEffect(() => {
    if (!authReady) return;
    if (!user || !user.email) {
      setIsApprovedCollaborator(false);
      setAccessChecking(false);
      return;
    }

    let active = true;
    setAccessChecking(true);
    setAuthError(null);

    const email = user.email.toLowerCase();
    if (email === OWNER_EMAIL.toLowerCase() && user.emailVerified) {
      setIsApprovedCollaborator(true);
      setAccessChecking(false);
      return;
    }

    (async () => {
      try {
        const collabSnap = await getDoc(doc(db, 'collaborators', emailToDocId(email)));
        if (!active) return;
        setIsApprovedCollaborator(collabSnap.exists());
      } catch (err) {
        if (!active) return;
        setIsApprovedCollaborator(false);
        setAuthError(err instanceof Error ? err.message : 'Unable to verify collaborator access.');
      } finally {
        if (active) setAccessChecking(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [authReady, user]);

  // Seed initial editable sample wedding once when first approved collaborator signs in
  useEffect(() => {
    if (!authReady || !user || !isApprovedCollaborator || !isOnline || seedingCheckedRef.current) {
      return;
    }
    seedingCheckedRef.current = true;

    (async () => {
      try {
        const mainSnap = await getDoc(doc(db, 'weddings', 'main'));
        if (!mainSnap.exists()) {
          // Ensure owner collaborator record exists
          const ownerDocId = emailToDocId(OWNER_EMAIL);
          await setDoc(doc(db, 'collaborators', ownerDocId), {
            email: OWNER_EMAIL,
            displayName: user.displayName || 'Primary Planner (Owner)',
            role: 'Owner',
            addedByUid: user.uid,
            createdAt: serverTimestamp(),
          });

          await setDoc(doc(db, 'weddings', 'main'), {
            ...DEFAULT_WEDDING_CONFIG,
            updatedAt: serverTimestamp(),
          });

          for (const item of DEFAULT_VISION_BOARD) {
            await setDoc(doc(db, 'visionBoard', item.id), {
              ...item,
              createdByUid: user.uid,
              createdAt: serverTimestamp(),
            });
          }

          for (const q of DEFAULT_QUOTES) {
            await setDoc(doc(db, 'quotes', q.id), {
              ...q,
              createdByUid: user.uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }

          for (const v of DEFAULT_VENDORS) {
            await setDoc(doc(db, 'vendors', v.id), {
              ...v,
              createdByUid: user.uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }

          for (const b of DEFAULT_BUDGET_ITEMS) {
            await setDoc(doc(db, 'budgetItems', b.id), {
              ...b,
              createdByUid: user.uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }

          for (const g of DEFAULT_GUESTS) {
            await setDoc(doc(db, 'guests', g.id), {
              ...g,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        }
      } catch (err) {
        console.warn('Initial seed check skipped or deferred:', err);
      }
    })();
  }, [authReady, user, isApprovedCollaborator, isOnline]);

  // Attach protected planner collection listeners only when authenticated & approved
  useEffect(() => {
    if (!authReady || !user || !isApprovedCollaborator) return;

    const uid = user.uid;
    const unsubs = [
      onSnapshot(
        query(collection(db, 'visionBoard'), limit(60)),
        (snap) => {
          const items = snap.docs.map((d) => ({ ...(d.data() as Omit<VisionBoardItem, 'id'>), id: d.id }));
          if (items.length > 0) {
            setVisionBoard(items);
            void writeCachedSnapshot('visionBoard', items);
          }
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'visionBoard')
      ),
      onSnapshot(
        query(collection(db, 'quotes'), limit(60)),
        (snap) => {
          const items = snap.docs.map((d) => ({ ...(d.data() as Omit<VendorQuote, 'id'>), id: d.id }));
          setQuotes(items);
          void writeCachedSnapshot('quotes', items);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'quotes')
      ),
      onSnapshot(
        query(collection(db, 'vendors'), limit(80)),
        (snap) => {
          const items = snap.docs.map((d) => ({ ...(d.data() as Omit<Vendor, 'id'>), id: d.id }));
          setVendors(items);
          void writeCachedSnapshot('vendors', items);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'vendors')
      ),
      onSnapshot(
        query(collection(db, 'budgetItems'), limit(100)),
        (snap) => {
          const items = snap.docs.map((d) => ({ ...(d.data() as Omit<BudgetItem, 'id'>), id: d.id }));
          setBudgetItems(items);
          void writeCachedSnapshot('budgetItems', items);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'budgetItems')
      ),
      onSnapshot(
        query(collection(db, 'guests'), limit(150)),
        (snap) => {
          const items = snap.docs.map((d) => ({ ...(d.data() as Omit<Guest, 'id'>), id: d.id }));
          setGuests(items);
          void writeCachedSnapshot('guests', items);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'guests')
      ),
      onSnapshot(
        query(collection(db, 'collaborators'), limit(40)),
        (snap) => {
          const items = snap.docs.map((d) => ({ ...(d.data() as Omit<Collaborator, 'id'>), id: d.id }));
          setCollaborators(items);
          void writeCachedSnapshot('collaborators', items);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'collaborators')
      ),
      onSnapshot(
        query(collection(db, 'emailDrafts'), limit(50)),
        (snap) => {
          const items = snap.docs.map((d) => ({ ...(d.data() as Omit<EmailDraftRecord, 'id'>), id: d.id }));
          setEmailDrafts(items);
          void writeCachedSnapshot('emailDrafts', items);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'emailDrafts')
      ),
    ];

    void uid;
    return () => {
      for (const unsub of unsubs) unsub();
    };
  }, [authReady, user, isApprovedCollaborator]);

  // Flush IndexedDB offline queue to Firestore when reconnected
  const syncPendingMutations = useCallback(async () => {
    if (!navigator.onLine || isSyncing) return;
    const queued = await listQueuedMutations();
    if (queued.length === 0) {
      setPendingSyncCount(0);
      return;
    }

    setIsSyncing(true);
    try {
      for (const mut of queued) {
        try {
          const ref = doc(db, mut.collection, mut.docId);
          if (mut.op === 'delete') {
            await deleteDoc(ref);
          } else if (mut.op === 'update' && mut.payload) {
            await updateDoc(ref, {
              ...mut.payload,
              updatedAt: serverTimestamp(),
            });
          } else if (mut.op === 'set' && mut.payload) {
            const data: Record<string, unknown> = { ...mut.payload };
            if (mut.includeCreatedAt) {
              data.createdAt = serverTimestamp();
            }
            data.updatedAt = serverTimestamp();
            if (mut.collection === 'visionBoard' || mut.collection === 'collaborators') {
              delete data.updatedAt;
            }
            await setDoc(ref, data);
          }
          await removeQueuedMutation(mut.id);
        } catch (err) {
          console.error('Failed syncing queued item:', mut.label, err);
          // Stop flushing on first permission or network failure so order is preserved
          break;
        }
      }
    } finally {
      const remaining = await countQueuedMutations();
      setPendingSyncCount(remaining);
      setIsSyncing(false);
    }
  }, [isSyncing]);

  useEffect(() => {
    if (isOnline) {
      void syncPendingMutations();
    }
  }, [isOnline, syncPendingMutations]);

  const signInWithGoogle = useCallback(async (forceConsent = false) => {
    setAuthError(null);
    try {
      const { user: signedInUser, accessToken } = await googleSignIn(forceConsent);
      setUser(signedInUser);
      if (accessToken) setGmailToken(accessToken);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: string }).code)
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError('Google sign-in window was closed before completing. Click below to try again.');
        return;
      }
      if (code === 'auth/popup-blocked') {
        setAuthError('Your browser blocked the Google sign-in popup. Please allow popups for this site and try again.');
        return;
      }
      setAuthError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    }
  }, []);

  const signOutUser = useCallback(async () => {
    await logout();
    setUser(null);
    setGmailToken(null);
    setIsApprovedCollaborator(false);
  }, []);

  const executeOrQueue = useCallback(
    async (
      mutation: {
        collection: string;
        docId: string;
        op: 'set' | 'update' | 'delete';
        payload?: Record<string, unknown>;
        includeCreatedAt?: boolean;
        label: string;
      },
      allowPublic = false
    ): Promise<{ queuedOffline: boolean }> => {
      if (!allowPublic && !isApprovedCollaborator) {
        throw new Error('Only approved family collaborators can save planner changes.');
      }

      if (!navigator.onLine) {
        await enqueueOfflineMutation(mutation);
        setPendingSyncCount(await countQueuedMutations());
        return { queuedOffline: true };
      }

      const ref = doc(db, mutation.collection, mutation.docId);
      try {
        if (mutation.op === 'delete') {
          await deleteDoc(ref);
        } else if (mutation.op === 'update' && mutation.payload) {
          await updateDoc(ref, {
            ...mutation.payload,
            updatedAt: serverTimestamp(),
          });
        } else if (mutation.op === 'set' && mutation.payload) {
          const data: Record<string, unknown> = { ...mutation.payload };
          if (mutation.includeCreatedAt) {
            data.createdAt = serverTimestamp();
          }
          if (mutation.collection !== 'visionBoard' && mutation.collection !== 'collaborators') {
            data.updatedAt = serverTimestamp();
          }
          await setDoc(ref, data);
        }
        return { queuedOffline: false };
      } catch (err) {
        if (!navigator.onLine || (err instanceof Error && err.message.includes('offline'))) {
          await enqueueOfflineMutation(mutation);
          setPendingSyncCount(await countQueuedMutations());
          return { queuedOffline: true };
        }
        const opType =
          mutation.op === 'delete'
            ? OperationType.DELETE
            : mutation.op === 'update'
              ? OperationType.UPDATE
              : OperationType.WRITE;
        handleFirestoreError(err, opType, `${mutation.collection}/${mutation.docId}`);
      }
    },
    [isApprovedCollaborator]
  );

  const saveWeddingConfig = useCallback(
    async (partial: Partial<WeddingConfig>) => {
      const next: WeddingConfig = {
        ...weddingConfig,
        ...partial,
      };
      setWeddingConfig(next);
      void writeCachedSnapshot('weddingConfig', next);
      const cleanPayload = sanitizeOptional({
        coupleNames: next.coupleNames,
        weddingDate: next.weddingDate,
        dateDisplay: next.dateDisplay,
        locationDisplay: next.locationDisplay,
        headline: next.headline,
        storyIntro: next.storyIntro,
        venueName: next.venueName,
        venueAddress: next.venueAddress,
        venueNotes: next.venueNotes,
        travelInfo: next.travelInfo,
        dressCode: next.dressCode,
        targetTotalBudget: Number(next.targetTotalBudget) || 0,
        publishTheme: Boolean(next.publishTheme),
        activePalette: next.activePalette,
        themeKeywords: next.themeKeywords.slice(0, 8),
        scheduleItems: next.scheduleItems.slice(0, 12),
      });
      await executeOrQueue({
        collection: 'weddings',
        docId: 'main',
        op: 'set',
        payload: cleanPayload,
        label: 'Update wedding website & theme',
      });
    },
    [weddingConfig, executeOrQueue]
  );

  const submitPublicRsvp = useCallback(
    async (rsvp: {
      guestName: string;
      email?: string;
      attending: boolean;
      partyCount: number;
      mealChoice: string;
      dietaryNotes: string;
    }) => {
      const id = makeId('rsvp');
      const status = rsvp.attending ? 'Confirmed' : 'Declined';
      const newGuest: Guest = {
        id,
        guestName: rsvp.guestName.trim().slice(0, 120),
        email: rsvp.email?.trim().slice(0, 160) || undefined,
        status,
        partyCount: Math.max(1, Math.min(12, Math.round(rsvp.partyCount || 1))),
        mealChoice: (rsvp.mealChoice || '').trim().slice(0, 100),
        dietaryNotes: (rsvp.dietaryNotes || '').trim().slice(0, 400),
      };

      const nextList = [newGuest, ...guests];
      setGuests(nextList);
      void writeCachedSnapshot('guests', nextList);

      const payload = sanitizeOptional({
        guestName: newGuest.guestName,
        email: newGuest.email,
        status: newGuest.status,
        partyCount: newGuest.partyCount,
        mealChoice: newGuest.mealChoice,
        dietaryNotes: newGuest.dietaryNotes,
      });

      return executeOrQueue(
        {
          collection: 'guests',
          docId: id,
          op: 'set',
          payload,
          includeCreatedAt: true,
          label: `RSVP from ${newGuest.guestName}`,
        },
        true
      );
    },
    [guests, executeOrQueue]
  );

  const addVisionItem = useCallback(
    async (item: Omit<VisionBoardItem, 'id' | 'createdAt' | 'createdByUid'>) => {
      const uid = user?.uid || 'offline-user';
      const id = makeId('vis');
      const full: VisionBoardItem = { ...item, id, createdByUid: uid };
      const next = [full, ...visionBoard];
      setVisionBoard(next);
      void writeCachedSnapshot('visionBoard', next);
      await executeOrQueue({
        collection: 'visionBoard',
        docId: id,
        op: 'set',
        payload: sanitizeOptional({
          title: full.title.slice(0, 120),
          imageUrl: full.imageUrl.slice(0, 300000),
          palette: full.palette.slice(0, 6),
          styleTags: full.styleTags.slice(0, 10),
          notes: full.notes?.slice(0, 600),
          createdByUid: uid,
        }),
        includeCreatedAt: true,
        label: `Add vision photo ${full.title}`,
      });
    },
    [user, visionBoard, executeOrQueue]
  );

  const updateVisionItem = useCallback(
    async (id: string, partial: Partial<VisionBoardItem>) => {
      const next = visionBoard.map((v) => (v.id === id ? { ...v, ...partial } : v));
      setVisionBoard(next);
      void writeCachedSnapshot('visionBoard', next);
      await executeOrQueue({
        collection: 'visionBoard',
        docId: id,
        op: 'update',
        payload: sanitizeOptional({
          title: partial.title?.slice(0, 120),
          palette: partial.palette?.slice(0, 6),
          styleTags: partial.styleTags?.slice(0, 10),
          notes: partial.notes?.slice(0, 600),
        }),
        label: 'Update vision board item',
      });
    },
    [visionBoard, executeOrQueue]
  );

  const deleteVisionItem = useCallback(
    async (id: string) => {
      const next = visionBoard.filter((v) => v.id !== id);
      setVisionBoard(next);
      void writeCachedSnapshot('visionBoard', next);
      await executeOrQueue({
        collection: 'visionBoard',
        docId: id,
        op: 'delete',
        label: 'Remove vision board photo',
      });
    },
    [visionBoard, executeOrQueue]
  );

  const saveQuote = useCallback(
    async (
      quote: Omit<VendorQuote, 'id' | 'createdAt' | 'updatedAt' | 'createdByUid'>,
      existingId?: string
    ) => {
      const uid = user?.uid || 'offline-user';
      const id = existingId || makeId('quote');
      const full: VendorQuote = { ...quote, id, createdByUid: uid };
      const next = existingId
        ? quotes.map((q) => (q.id === existingId ? { ...q, ...quote } : q))
        : [full, ...quotes];
      setQuotes(next);
      void writeCachedSnapshot('quotes', next);

      const fields = sanitizeOptional({
        vendorName: quote.vendorName.slice(0, 120),
        category: quote.category.slice(0, 80),
        baseFee: Number(quote.baseFee) || 0,
        tablesLinensIncluded: Boolean(quote.tablesLinensIncluded),
        tablesLinensEstValue: Number(quote.tablesLinensEstValue) || 0,
        barGlasswareIncluded: Boolean(quote.barGlasswareIncluded),
        barGlasswareEstValue: Number(quote.barGlasswareEstValue) || 0,
        staffingSetupIncluded: Boolean(quote.staffingSetupIncluded),
        staffingSetupEstValue: Number(quote.staffingSetupEstValue) || 0,
        taxesServiceFees: Number(quote.taxesServiceFees) || 0,
        trueAllInCost: Number(quote.trueAllInCost) || 0,
        notes: quote.notes?.slice(0, 1200),
      });

      if (existingId) {
        await executeOrQueue({
          collection: 'quotes',
          docId: id,
          op: 'update',
          payload: fields,
          label: `Update quote ${quote.vendorName}`,
        });
      } else {
        await executeOrQueue({
          collection: 'quotes',
          docId: id,
          op: 'set',
          payload: { ...fields, sourceType: quote.sourceType, createdByUid: uid },
          includeCreatedAt: true,
          label: `Add quote ${quote.vendorName}`,
        });
      }
    },
    [user, quotes, executeOrQueue]
  );

  const deleteQuote = useCallback(
    async (id: string) => {
      const next = quotes.filter((q) => q.id !== id);
      setQuotes(next);
      void writeCachedSnapshot('quotes', next);
      await executeOrQueue({
        collection: 'quotes',
        docId: id,
        op: 'delete',
        label: 'Delete vendor quote',
      });
    },
    [quotes, executeOrQueue]
  );

  const saveVendor = useCallback(
    async (
      vendor: Omit<Vendor, 'id' | 'createdAt' | 'updatedAt' | 'createdByUid'>,
      existingId?: string
    ) => {
      const uid = user?.uid || 'offline-user';
      const id = existingId || makeId('ven');
      const full: Vendor = { ...vendor, id, createdByUid: uid };
      const next = existingId
        ? vendors.map((v) => (v.id === existingId ? { ...v, ...vendor } : v))
        : [full, ...vendors];
      setVendors(next);
      void writeCachedSnapshot('vendors', next);

      const fields = sanitizeOptional({
        name: vendor.name.slice(0, 140),
        category: vendor.category.slice(0, 80),
        location: vendor.location.slice(0, 140),
        contactEmail: vendor.contactEmail?.slice(0, 160),
        websiteUrl: vendor.websiteUrl?.slice(0, 500),
        status: vendor.status,
        estimatedPrice: Number(vendor.estimatedPrice) || 0,
        notes: vendor.notes?.slice(0, 1200),
      });

      if (existingId) {
        await executeOrQueue({
          collection: 'vendors',
          docId: id,
          op: 'update',
          payload: fields,
          label: `Update vendor ${vendor.name}`,
        });
      } else {
        await executeOrQueue({
          collection: 'vendors',
          docId: id,
          op: 'set',
          payload: { ...fields, createdByUid: uid },
          includeCreatedAt: true,
          label: `Save vendor ${vendor.name}`,
        });
      }
    },
    [user, vendors, executeOrQueue]
  );

  const deleteVendor = useCallback(
    async (id: string) => {
      const next = vendors.filter((v) => v.id !== id);
      setVendors(next);
      void writeCachedSnapshot('vendors', next);
      await executeOrQueue({
        collection: 'vendors',
        docId: id,
        op: 'delete',
        label: 'Delete vendor',
      });
    },
    [vendors, executeOrQueue]
  );

  const saveBudgetItem = useCallback(
    async (
      item: Omit<BudgetItem, 'id' | 'createdAt' | 'updatedAt' | 'createdByUid'>,
      existingId?: string
    ) => {
      const uid = user?.uid || 'offline-user';
      const id = existingId || makeId('bud');
      const full: BudgetItem = { ...item, id, createdByUid: uid };
      const next = existingId
        ? budgetItems.map((b) => (b.id === existingId ? { ...b, ...item } : b))
        : [full, ...budgetItems];
      setBudgetItems(next);
      void writeCachedSnapshot('budgetItems', next);

      const fields = sanitizeOptional({
        category: item.category.slice(0, 80),
        vendorName: item.vendorName.slice(0, 140),
        targetBudget: Number(item.targetBudget) || 0,
        quotedAmount: Number(item.quotedAmount) || 0,
        actualCost: Number(item.actualCost) || 0,
        paidAmount: Number(item.paidAmount) || 0,
        dueDate: item.dueDate?.slice(0, 40),
        paymentStatus: item.paymentStatus,
        notes: item.notes?.slice(0, 600),
      });

      if (existingId) {
        await executeOrQueue({
          collection: 'budgetItems',
          docId: id,
          op: 'update',
          payload: fields,
          label: `Update budget ${item.vendorName}`,
        });
      } else {
        await executeOrQueue({
          collection: 'budgetItems',
          docId: id,
          op: 'set',
          payload: { ...fields, createdByUid: uid },
          includeCreatedAt: true,
          label: `Add budget ${item.vendorName}`,
        });
      }
    },
    [user, budgetItems, executeOrQueue]
  );

  const deleteBudgetItem = useCallback(
    async (id: string) => {
      const next = budgetItems.filter((b) => b.id !== id);
      setBudgetItems(next);
      void writeCachedSnapshot('budgetItems', next);
      await executeOrQueue({
        collection: 'budgetItems',
        docId: id,
        op: 'delete',
        label: 'Delete budget item',
      });
    },
    [budgetItems, executeOrQueue]
  );

  const saveGuest = useCallback(
    async (guest: Omit<Guest, 'id' | 'createdAt' | 'updatedAt'>, existingId?: string) => {
      const id = existingId || makeId('gst');
      const full: Guest = { ...guest, id };
      const next = existingId
        ? guests.map((g) => (g.id === existingId ? { ...g, ...guest } : g))
        : [full, ...guests];
      setGuests(next);
      void writeCachedSnapshot('guests', next);

      const fields = sanitizeOptional({
        guestName: guest.guestName.slice(0, 120),
        email: guest.email?.slice(0, 160),
        status: guest.status,
        partyCount: Math.max(0, Math.min(12, Math.round(guest.partyCount || 1))),
        mealChoice: (guest.mealChoice || '').slice(0, 100),
        dietaryNotes: (guest.dietaryNotes || '').slice(0, 400),
        lastRemindedAt: guest.lastRemindedAt?.slice(0, 60),
      });

      if (existingId) {
        await executeOrQueue({
          collection: 'guests',
          docId: id,
          op: 'update',
          payload: fields,
          label: `Update guest ${guest.guestName}`,
        });
      } else {
        await executeOrQueue({
          collection: 'guests',
          docId: id,
          op: 'set',
          payload: fields,
          includeCreatedAt: true,
          label: `Add guest ${guest.guestName}`,
        });
      }
    },
    [guests, executeOrQueue]
  );

  const deleteGuest = useCallback(
    async (id: string) => {
      const next = guests.filter((g) => g.id !== id);
      setGuests(next);
      void writeCachedSnapshot('guests', next);
      await executeOrQueue({
        collection: 'guests',
        docId: id,
        op: 'delete',
        label: 'Remove guest',
      });
    },
    [guests, executeOrQueue]
  );

  const addCollaborator = useCallback(
    async (email: string, displayName: string) => {
      const uid = user?.uid || 'offline-user';
      const normalized = email.trim().toLowerCase();
      const id = emailToDocId(normalized);
      const collab: Collaborator = {
        id,
        email: normalized,
        displayName: displayName.trim() || normalized,
        role: 'Family',
        addedByUid: uid,
      };
      const next = [...collaborators.filter((c) => c.id !== id), collab];
      setCollaborators(next);
      void writeCachedSnapshot('collaborators', next);

      await executeOrQueue({
        collection: 'collaborators',
        docId: id,
        op: 'set',
        payload: {
          email: collab.email,
          displayName: collab.displayName,
          role: collab.role,
          addedByUid: uid,
        },
        includeCreatedAt: true,
        label: `Invite collaborator ${collab.email}`,
      });
    },
    [user, collaborators, executeOrQueue]
  );

  const removeCollaborator = useCallback(
    async (id: string) => {
      const next = collaborators.filter((c) => c.id !== id);
      setCollaborators(next);
      void writeCachedSnapshot('collaborators', next);
      await executeOrQueue({
        collection: 'collaborators',
        docId: id,
        op: 'delete',
        label: 'Remove collaborator',
      });
    },
    [collaborators, executeOrQueue]
  );

  const saveEmailDraft = useCallback(
    async (
      draft: Omit<EmailDraftRecord, 'id' | 'createdAt' | 'updatedAt' | 'createdByUid'>,
      existingId?: string
    ) => {
      const uid = user?.uid || 'offline-user';
      const id = existingId || makeId('draft');
      const full: EmailDraftRecord = { ...draft, id, createdByUid: uid };
      const next = existingId
        ? emailDrafts.map((d) => (d.id === existingId ? { ...d, ...draft } : d))
        : [full, ...emailDrafts];
      setEmailDrafts(next);
      void writeCachedSnapshot('emailDrafts', next);

      if (existingId) {
        await executeOrQueue({
          collection: 'emailDrafts',
          docId: id,
          op: 'update',
          payload: {
            draftSubject: draft.draftSubject.slice(0, 200),
            draftBody: draft.draftBody.slice(0, 5000),
            status: draft.status,
          },
          label: `Update draft for ${draft.vendorName}`,
        });
      } else {
        await executeOrQueue({
          collection: 'emailDrafts',
          docId: id,
          op: 'set',
          payload: {
            messageId: draft.messageId.slice(0, 128),
            vendorEmail: draft.vendorEmail.slice(0, 160),
            vendorName: draft.vendorName.slice(0, 140),
            incomingSummary: draft.incomingSummary.slice(0, 1000),
            draftSubject: draft.draftSubject.slice(0, 200),
            draftBody: draft.draftBody.slice(0, 5000),
            status: draft.status,
            createdByUid: uid,
          },
          includeCreatedAt: true,
          label: `Save draft for ${draft.vendorName}`,
        });
      }
      return id;
    },
    [user, emailDrafts, executeOrQueue]
  );

  const value = useMemo<WeddingContextValue>(
    () => ({
      isOnline,
      pendingSyncCount,
      isSyncing,
      authReady,
      user,
      gmailToken,
      isApprovedCollaborator,
      accessChecking,
      authError,
      dataLoading,
      weddingConfig,
      visionBoard,
      quotes,
      vendors,
      budgetItems,
      guests,
      collaborators,
      emailDrafts,
      signInWithGoogle,
      signOutUser,
      syncPendingMutations,
      saveWeddingConfig,
      submitPublicRsvp,
      addVisionItem,
      updateVisionItem,
      deleteVisionItem,
      saveQuote,
      deleteQuote,
      saveVendor,
      deleteVendor,
      saveBudgetItem,
      deleteBudgetItem,
      saveGuest,
      deleteGuest,
      addCollaborator,
      removeCollaborator,
      saveEmailDraft,
    }),
    [
      isOnline,
      pendingSyncCount,
      isSyncing,
      authReady,
      user,
      gmailToken,
      isApprovedCollaborator,
      accessChecking,
      authError,
      dataLoading,
      weddingConfig,
      visionBoard,
      quotes,
      vendors,
      budgetItems,
      guests,
      collaborators,
      emailDrafts,
      signInWithGoogle,
      signOutUser,
      syncPendingMutations,
      saveWeddingConfig,
      submitPublicRsvp,
      addVisionItem,
      updateVisionItem,
      deleteVisionItem,
      saveQuote,
      deleteQuote,
      saveVendor,
      deleteVendor,
      saveBudgetItem,
      deleteBudgetItem,
      saveGuest,
      deleteGuest,
      addCollaborator,
      removeCollaborator,
      saveEmailDraft,
    ]
  );

  return <WeddingContext.Provider value={value}>{children}</WeddingContext.Provider>;
};

export function useWedding() {
  const ctx = useContext(WeddingContext);
  if (!ctx) {
    throw new Error('useWedding must be used within WeddingProvider');
  }
  return ctx;
}
