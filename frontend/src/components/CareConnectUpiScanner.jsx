import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { CheckCircle2, QrCode, Sparkles } from 'lucide-react';
import { CareConnectLogoSVG } from './CareConnectLogo3D';
import { useLanguage } from '../hooks/useLanguage';

const UPI_APPS = ['Google Pay', 'PhonePe', 'Paytm', 'BHIM UPI', 'Any UPI App'];

export default function CareConnectUpiScanner({
  amount = 0,
  note = 'CARE CONNECT Consultation',
  upiApp,
  onChangeUpiApp,
  upiRef,
  onChangeUpiRef,
  compact = false,
}) {
  const [qrUrl, setQrUrl] = useState('');
  const { t } = useLanguage();

  const upiUri = `upi://pay?pa=careconnect@upi&pn=${encodeURIComponent(
    'CARE CONNECT'
  )}&am=${Number(amount || 0).toFixed(2)}&cu=INR&tn=${encodeURIComponent(note)}`;

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(upiUri, {
      width: compact ? 180 : 220,
      margin: 2,
      color: { dark: '#0a2540', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setQrUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [upiUri, compact]);

  const generateDemoUtr = () => {
    const digits = String(Math.floor(100000000000 + Math.random() * 899999999999));
    onChangeUpiRef(digits);
  };

  return (
    <div className="rounded-2xl bg-gradient-to-br from-sky-50 via-white to-teal-50 border-2 border-cyan-200 p-4 sm:p-5 space-y-4 shadow-sm">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2.5">
          <CareConnectLogoSVG size={32} />
          <div>
            <h4 className="font-display font-bold text-slate-900 text-sm flex items-center gap-1.5">
              <QrCode className="w-4 h-4 text-care-royal" />
              {t('upiScannerTitle')}
            </h4>
            <p className="text-[11px] text-slate-500">
              UPI ID: <span className="font-mono font-bold text-care-navy">careconnect@upi</span>
            </p>
          </div>
        </div>
        <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold text-xs">
          INR {Number(amount || 0).toFixed(0)}
        </span>
      </div>

      <div className="grid sm:grid-cols-12 gap-4 items-center">
        {/* Scannable QR Image */}
        <div className="sm:col-span-5 flex flex-col items-center justify-center bg-white rounded-2xl p-3 border border-slate-200 shadow-inner">
          {qrUrl ? (
            <img
              src={qrUrl}
              alt="CARE CONNECT UPI Payment QR Scanner"
              className="w-40 h-40 object-contain"
            />
          ) : (
            <div className="w-40 h-40 flex items-center justify-center text-xs text-slate-400">
              Generating QR...
            </div>
          )}
          <span className="text-[10px] font-semibold text-slate-500 mt-1 text-center">
            {t('scanWithAnyUpi')}
          </span>
        </div>

        {/* App Selector + UTR Reference */}
        <div className="sm:col-span-7 space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              {t('selectUpiApp')}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {UPI_APPS.map((app) => (
                <button
                  key={app}
                  type="button"
                  onClick={() => onChangeUpiApp(app)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                    upiApp === app
                      ? 'bg-care-royal text-white border-care-royal shadow-sm'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-cyan-300'
                  }`}
                >
                  {app}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-slate-700">
                {t('upiRefLabel')}
              </label>
              <button
                type="button"
                onClick={generateDemoUtr}
                className="text-[11px] font-semibold text-care-teal hover:underline inline-flex items-center gap-1"
              >
                <Sparkles className="w-3 h-3" /> {t('autoFillDemoUtr')}
              </button>
            </div>
            <input
              type="text"
              required
              minLength={6}
              value={upiRef}
              onChange={(e) => onChangeUpiRef(e.target.value)}
              placeholder="e.g. 435412987654 (12-digit UTR)"
              className="input-field font-mono text-xs"
            />
          </div>

          {upiRef?.trim().length >= 6 && (
            <div className="pt-1">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                <CheckCircle2 className="w-3.5 h-3.5" /> Ready to confirm
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
