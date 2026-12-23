import React, { useState } from 'react';
import { Download, Smartphone, X, Share2, MoreVertical } from 'lucide-react';
import { usePWAInstall } from './usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'header' | 'login';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'header' }) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Never display when already running inside the installed standalone PWA
  if (isInstalled) {
    return null;
  }

  // Only show button when native prompt is ready, or on mobile (Android/iOS) to offer clear instructions
  if (!isInstallable && !isIOS && !isAndroid) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) return;
      return;
    }
    setShowGuide(true);
  };

  const buttonClasses =
    variant === 'sidebar'
      ? 'w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-bold bg-blue-600/20 text-blue-200 border border-blue-500/35 hover:bg-blue-600 hover:text-white transition-colors'
      : variant === 'login'
        ? 'w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg text-xs font-bold text-blue-800 bg-blue-50 border border-blue-200 hover:bg-blue-100 transition-colors'
        : 'inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold text-white bg-blue-700 hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0';

  const label = isInstallable
    ? variant === 'header'
      ? 'Install'
      : 'Install App'
    : variant === 'header'
      ? 'App'
      : 'Install Mobile App';

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={buttonClasses}
        title="Install Master Kaizen app on your phone"
        aria-label="Install Master Kaizen app"
      >
        {isInstallable ? (
          <Download className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
        )}
        <span className="truncate">{label}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-[320] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowGuide(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
        >
          <div
            className="bg-white w-full max-w-sm rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-modal-pop text-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <img
                  src="/mgi-kaizen-192.png"
                  alt="MGI Digital Kaizen Portal Icon"
                  className="w-8 h-8 rounded-lg shrink-0 border border-white/15"
                />
                <div>
                  <h3 id="pwa-install-guide-title" className="text-sm font-extrabold leading-tight">
                    MGI Digital Kaizen Portal
                  </h3>
                  <p className="text-[11px] text-slate-300">Add to your phone Home Screen</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="text-slate-400 hover:text-white p-1"
                aria-label="Close install guide"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs text-slate-700 leading-relaxed">
              {isIOS ? (
                <ol className="space-y-3 list-decimal list-inside">
                  <li>
                    Tap the{' '}
                    <span className="inline-flex items-center gap-1 font-bold text-slate-900">
                      <Share2 className="w-3.5 h-3.5 text-blue-700" /> Share
                    </span>{' '}
                    button in Safari.
                  </li>
                  <li>
                    Scroll down and tap <strong className="text-slate-900">Add to Home Screen</strong>.
                  </li>
                  <li>
                    Tap <strong className="text-slate-900">Add</strong> in the top-right corner.
                  </li>
                </ol>
              ) : (
                <ol className="space-y-3 list-decimal list-inside">
                  <li>
                    Open this site in <strong className="text-slate-900">Google Chrome</strong>.
                  </li>
                  <li>
                    Tap the{' '}
                    <span className="inline-flex items-center gap-1 font-bold text-slate-900">
                      <MoreVertical className="w-3.5 h-3.5 text-blue-700" /> Menu (3 dots)
                    </span>{' '}
                    in the top-right corner.
                  </li>
                  <li>
                    Tap <strong className="text-slate-900">Install app</strong> (or{' '}
                    <strong className="text-slate-900">Add to Home screen</strong>) and confirm.
                  </li>
                </ol>
              )}

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full py-2.5 rounded-lg bg-slate-900 hover:bg-blue-800 text-white font-bold text-xs transition-colors"
              >
                Got It
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default PWAInstallButton;
