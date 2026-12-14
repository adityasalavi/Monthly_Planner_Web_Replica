import { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Check, Copy, Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

interface PWAInstallButtonProps {
  variant?: 'primary' | 'subtle';
}

export function PWAInstallButton({ variant = 'primary' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  if (isInstalled || Capacitor.isNativePlatform()) {
    return null;
  }

  const handleActionClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) {
        setShowGuideModal(true);
      }
      return;
    }
    setShowGuideModal(true);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleActionClick}
        className={
          variant === 'primary'
            ? 'inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:border-blue-700 hover:text-blue-700 whitespace-nowrap shrink-0'
            : 'inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap shrink-0'
        }
      >
        {isInstallable ? (
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        <span>{isInstallable ? 'मोबाईल अ‍ॅप इन्स्टॉल करा' : 'मोबाईल अ‍ॅप / APK माहिती'}</span>
      </button>

      {showGuideModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-modal-title"
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3.5">
              <div>
                <h2 id="pwa-modal-title" className="font-display text-lg font-bold text-slate-900">
                  मोबाईल अ‍ॅप इन्स्टॉलेशन व APK माहिती
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  Android व iPhone वर थेट अ‍ॅपप्रमाणे वापरण्यासाठी खालील पर्याय पहा.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label="बंद करा"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-sm text-slate-700">
              {isInstallable && (
                <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-3.5 flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-blue-950">
                    हा ब्राउझर थेट अ‍ॅप इन्स्टॉल करण्यास तयार आहे.
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await install();
                      if (ok) setShowGuideModal(false);
                    }}
                    className="rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
                  >
                    आता इन्स्टॉल करा
                  </button>
                </div>
              )}

              <div>
                <h3 className="text-xs font-bold text-slate-900">
                  १. Android मोबाईलवर थेट अ‍ॅप इन्स्टॉल करा (सोपी पद्धत — APK शिवाय)
                </h3>
                <ol className="mt-1.5 list-decimal list-inside space-y-1 text-xs leading-relaxed text-slate-600">
                  <li>ही वेबसाईट तुमच्या फोनवरील <strong>Google Chrome</strong> ब्राउझरमध्ये उघडा.</li>
                  <li>वरच्या उजव्या कोपऱ्यातील <strong>⋮ (तीन ठिपके)</strong> मेनूवर टॅप करा.</li>
                  <li>
                    <strong>&ldquo;Install app&rdquo;</strong> किंवा{' '}
                    <strong>&ldquo;Add to Home screen&rdquo;</strong> निवडा. अ‍ॅप आयकॉनसह मोबाईलवर थेट अ‍ॅप तयार होईल व जतन केलेली नियोजने ऑफलाइनही पाहता येतील.
                  </li>
                </ol>
              </div>

              {isIOS && (
                <div className="border-t border-slate-100 pt-3">
                  <h3 className="text-xs font-bold text-slate-900">
                    २. iPhone / iPad (Safari) वर इन्स्टॉल करा
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    Safari टूलबारमधील <strong>Share</strong> बटणावर टॅप करा आणि खाली स्क्रोल करून{' '}
                    <strong>&ldquo;Add to Home Screen&rdquo;</strong> निवडा.
                  </p>
                </div>
              )}

              <div className="border-t border-slate-100 pt-3">
                <h3 className="text-xs font-bold text-slate-900">
                  स्वतंत्र .APK फाईल हवी असल्यास:
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  ही प्रणाली वेब-आधारित (PWA) असल्यामुळे येथून थेट Android <code>.apk</code> बायनरी तयार होत नाही. मात्र तुमची प्रकाशित (Published) अ‍ॅप लिंक <strong>PWABuilder (pwabuilder.com)</strong> किंवा <strong>Bubblewrap</strong> मध्ये टाकून तुम्ही Play Store / Android साठी अधिकृत सही केलेली (Signed) <code>.apk</code> फाईल काही मिनिटांत तयार करू शकता.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:border-blue-700 hover:text-blue-700"
                >
                  {copiedUrl ? (
                    <Check className="h-3.5 w-3.5 text-emerald-700" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedUrl ? 'अ‍ॅप लिंक कॉपी झाली' : 'अ‍ॅप लिंक कॉपी करा'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowGuideModal(false)}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  बंद करा
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
