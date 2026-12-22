import React, { useEffect, useState } from 'react';
import { AlertTriangle, HeartPulse, Power, RefreshCw, WifiOff } from 'lucide-react';
import { useLanguage } from '../hooks/useLanguage';
import { useNetworkStatus } from '../hooks/useNetworkStatus';

/**
 * Full-screen offline blocker: when the device has no internet/data connection,
 * blocks access to the website, displays medical error illustrations, and offers Close / Retry.
 */
export default function OfflineGate({ children }) {
  const { isOnline } = useNetworkStatus();
  const { language } = useLanguage();
  const [closedScreen, setClosedScreen] = useState(false);
  const [checking, setChecking] = useState(false);
  const [retryMsg, setRetryMsg] = useState('');

  // Preload local offline medical SVGs while online so they are cached in browser memory
  useEffect(() => {
    ['/assets/offline-medical.svg', '/assets/medical-heart-alert.svg'].forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }, []);

  const isKn = language === 'kn';

  const handleCloseWebsite = () => {
    setClosedScreen(true);
    try {
      window.open('', '_self');
      window.close();
    } catch {
      // Modern browsers may prevent script-initiated tab close; closedScreen remains locked
    }
  };

  const handleRetry = async () => {
    setChecking(true);
    setRetryMsg('');
    try {
      const res = await fetch('/api/health', { cache: 'no-store' });
      if (res.ok && navigator.onLine) {
        setClosedScreen(false);
        window.location.reload();
        return;
      }
      setRetryMsg(
        isKn
          ? 'ಇನ್ನೂ ಇಂಟರ್ನೆಟ್ ಸಂಪರ್ಕ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು ಡೇಟಾ ಆನ್ ಮಾಡಿ.'
          : 'Still offline. Please check your mobile data or Wi-Fi connection.'
      );
    } catch {
      setRetryMsg(
        isKn
          ? 'ಇಂಟರ್ನೆಟ್ ಸಂಪರ್ಕ ಪತ್ತೆಯಾಗಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'
          : 'No internet connection detected. Please turn on mobile data or Wi-Fi and try again.'
      );
    } finally {
      setChecking(false);
    }
  };

  if (!isOnline || closedScreen) {
    return (
      <div className="fixed inset-0 z-[9999] bg-gradient-to-br from-slate-950 via-care-navy to-sky-950 flex items-center justify-center p-4 overflow-y-auto">
        <div className="max-w-2xl w-full rounded-3xl bg-white/95 backdrop-blur-xl shadow-2xl border-2 border-rose-200 p-6 sm:p-10 text-center space-y-5">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-rose-100 text-rose-700 text-xs font-bold border border-rose-200">
            <WifiOff className="w-4 h-4" />
            {isKn ? 'ಆಫ್‌ಲೈನ್ ದೋಷ — ಇಂಟರ್ನೆಟ್ ಸಂಪರ್ಕವಿಲ್ಲ' : 'OFFLINE ERROR — NO INTERNET CONNECTION'}
          </div>

          {closedScreen ? (
            <div className="py-6 space-y-4">
              <div className="w-20 h-20 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
                <Power className="w-10 h-10" />
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
                {isKn ? 'CARE CONNECT ಮುಚ್ಚಲಾಗಿದೆ' : 'CARE CONNECT Session Closed'}
              </h1>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                {isKn
                  ? 'ಇಂಟರ್ನೆಟ್ ಸಂಪರ್ಕವಿಲ್ಲದ ಕಾರಣ ವೆಬ್‌ಸೈಟ್ ಅನ್ನು ಲಾಕ್ ಮಾಡಲಾಗಿದೆ. ನೀವು ಈ ಬ್ರೌಸರ್ ಟ್ಯಾಬ್ ಅನ್ನು ಮುಚ್ಚಬಹುದು ಅಥವಾ ಇಂಟರ್ನೆಟ್ ಆನ್ ಮಾಡಿದ ನಂತರ ಮರುಪ್ರಯತ್ನಿಸಬಹುದು.'
                  : 'This website has been closed and locked because there is no internet connection. You may close this browser tab or retry once your data is back on.'}
              </p>
              <button type="button" onClick={handleRetry} disabled={checking} className="btn-primary">
                <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
                {isKn ? 'ಮರುಪ್ರಯತ್ನಿಸಿ' : 'Retry Connection'}
              </button>
            </div>
          ) : (
            <>
              {/* Medical Images Showcase */}
              <div className="grid sm:grid-cols-3 gap-3 items-center justify-center">
                <div className="sm:col-span-2 rounded-2xl overflow-hidden border border-sky-200 bg-sky-50 p-2">
                  <img
                    src="/assets/offline-medical.svg"
                    alt="Offline Hospital & ECG Medical Alert"
                    className="w-full h-44 object-contain"
                  />
                </div>
                <div className="rounded-2xl overflow-hidden border border-rose-200 bg-rose-50 p-2 flex flex-col items-center justify-center gap-2">
                  <img
                    src="/assets/medical-heart-alert.svg"
                    alt="Emergency Medical Vehicle Alert"
                    className="w-full h-32 object-contain"
                  />
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700">
                    <HeartPulse className="w-3.5 h-3.5" />
                    CARE CONNECT
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 flex items-center justify-center gap-2 flex-wrap">
                  <AlertTriangle className="w-7 h-7 text-rose-600 shrink-0" />
                  <span>
                    {isKn
                      ? 'ಇಂಟರ್ನೆಟ್ ಸಂಪರ್ಕವಿಲ್ಲ!'
                      : 'No Internet Connection!'}
                  </span>
                </h1>
                <p className="text-sm text-slate-600 leading-relaxed max-w-xl mx-auto">
                  {isKn
                    ? 'ನಿಮ್ಮ ಮೊಬೈಲ್ ಡೇಟಾ ಅಥವಾ ವೈ-ಫೈ ಸಂಪರ್ಕ ಕಡಿತಗೊಂಡಿದೆ. ರೋಗಿಗಳ ಸುರಕ್ಷತೆ ಮತ್ತು ನೈಜ-ಸಮಯದ ಡೇಟಾಬೇಸ್ ಸಿಂಕ್‌ಗಾಗಿ, ಇಂಟರ್ನೆಟ್ ಇಲ್ಲದೆ CARE CONNECT ಬಳಸಲು ಅನುಮತಿ ಇಲ್ಲ. ದಯವಿಟ್ಟು ವೆಬ್‌ಸೈಟ್ ಮುಚ್ಚಿ ಅಥವಾ ಇಂಟರ್ನೆಟ್ ಆನ್ ಮಾಡಿ.'
                    : 'Your mobile data or Wi-Fi is disconnected. CARE CONNECT does not allow offline access to protect patient records and live database accuracy. Please turn on your internet connection or close the website.'}
                </p>
              </div>

              {retryMsg && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                  {retryMsg}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
                <button
                  type="button"
                  onClick={handleCloseWebsite}
                  className="px-6 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 shadow-md transition"
                >
                  <Power className="w-4 h-4" />
                  {isKn ? 'ವೆಬ್‌ಸೈಟ್ ಮುಚ್ಚಿ' : 'Close Website'}
                </button>
                <button
                  type="button"
                  onClick={handleRetry}
                  disabled={checking}
                  className="btn-primary px-6 py-3 text-sm"
                >
                  <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
                  {checking
                    ? isKn
                      ? 'ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ...'
                      : 'Checking...'
                    : isKn
                      ? 'ಮರುಪ್ರಯತ್ನಿಸಿ'
                      : 'Retry Connection'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  return children;
}
