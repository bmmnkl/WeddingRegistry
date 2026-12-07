import React from 'react';
import { RefreshCw, WifiOff, CloudUpload } from 'lucide-react';
import { useWedding } from '../context/WeddingContext';

export const OfflineSyncBanner: React.FC = () => {
  const { isOnline, pendingSyncCount, isSyncing, syncPendingMutations } = useWedding();

  if (isOnline && pendingSyncCount === 0 && !isSyncing) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 left-4 right-4 z-40 mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl border border-[#E3DDD3] bg-[#241E1A] px-4 py-2.5 text-xs text-[#FAF8F4] shadow-lg md:bottom-5 md:left-auto md:right-5"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {!isOnline ? (
          <WifiOff className="h-4 w-4 shrink-0 text-[#C9B99B]" />
        ) : (
          <CloudUpload className="h-4 w-4 shrink-0 text-[#C9B99B]" />
        )}
        <span className="truncate">
          {!isOnline
            ? pendingSyncCount > 0
              ? `Offline · ${pendingSyncCount} edit${pendingSyncCount === 1 ? '' : 's'} queued locally`
              : 'Offline mode · Using cached wedding data'
            : isSyncing
              ? `Syncing ${pendingSyncCount} queued change${pendingSyncCount === 1 ? '' : 's'}...`
              : `${pendingSyncCount} queued change${pendingSyncCount === 1 ? '' : 's'} ready to sync`}
        </span>
      </div>

      {isOnline && pendingSyncCount > 0 && !isSyncing && (
        <button
          type="button"
          onClick={() => void syncPendingMutations()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#4A5D46] px-2.5 py-1 text-xs font-medium text-[#FAF8F4] hover:bg-[#3c4d39] whitespace-nowrap shrink-0"
        >
          <RefreshCw className="h-3 w-3" />
          Sync Now
        </button>
      )}
    </div>
  );
};
