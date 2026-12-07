import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'editorial' | 'planner';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'editorial' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={
          variant === 'editorial'
            ? 'inline-flex min-h-[40px] items-center gap-2 border border-[#E3DDD3] bg-[#FAF8F4] px-3.5 py-1.5 text-xs font-medium text-[#241E1A] transition-colors hover:border-[#4A5D46] hover:text-[#4A5D46] whitespace-nowrap shrink-0'
            : 'inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#E3DDD3] bg-white px-3.5 py-1.5 text-xs font-medium text-[#241E1A] transition-colors hover:bg-[#F2EFE9] whitespace-nowrap shrink-0'
        }
      >
        <Download className="h-3.5 w-3.5" />
        Install App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#E3DDD3] bg-[#FAF8F4] px-3.5 py-1.5 text-xs font-medium text-[#241E1A] transition-colors hover:border-[#4A5D46] whitespace-nowrap shrink-0"
        >
          <Share className="h-3.5 w-3.5" />
          Install App
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
            <div className="w-full max-w-sm rounded-2xl border border-[#E3DDD3] bg-[#FAF8F4] p-6 shadow-xl">
              <div className="flex items-start justify-between gap-4">
                <h3 className="font-editorial text-2xl font-semibold text-[#241E1A]">
                  Add to Home Screen
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#6B6259] hover:bg-[#F2EFE9]"
                  aria-label="Close install instructions"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[#6B6259]">
                Install Atelier Vows for offline access at the venue:
              </p>
              <ol className="mt-3 space-y-2 text-sm text-[#241E1A]">
                <li>1. Tap the <strong>Share</strong> button in your Safari toolbar.</li>
                <li>2. Scroll down and select <strong>Add to Home Screen</strong>.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-lg bg-[#4A5D46] py-2.5 text-sm font-medium text-[#FAF8F4] transition-colors hover:bg-[#3b4b38]"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
