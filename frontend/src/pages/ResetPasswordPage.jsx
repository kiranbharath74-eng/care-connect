import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound, Lock, Mail, ShieldCheck } from 'lucide-react';
import CareConnectLogo3D from '../components/CareConnectLogo3D';
import PublicNavbar from '../components/PublicNavbar';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../hooks/useLanguage';
import { apiRequest } from '../services/api';

function getPasswordStrength(pw) {
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw)) score += 1;
  if (/[0-9]/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;
  if (score <= 1) return { label: 'Weak', color: 'bg-rose-500', width: 'w-1/4' };
  if (score === 2) return { label: 'Fair', color: 'bg-amber-500', width: 'w-2/4' };
  if (score === 3) return { label: 'Good', color: 'bg-cyan-500', width: 'w-3/4' };
  return { label: 'Strong', color: 'bg-emerald-500', width: 'w-full' };
}

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const tokenFromLink = searchParams.get('token') || '';

  const [email, setEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [pasteWarn, setPasteWarn] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const { lowDataMode } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const strength = useMemo(() => getPasswordStrength(newPassword), [newPassword]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        new_password: newPassword,
        confirm_password: confirmPassword,
      };
      if (tokenFromLink) {
        payload.token = tokenFromLink;
      } else {
        payload.email = email.trim();
        payload.otp_code = otpCode.trim();
      }
      const res = await apiRequest('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setSuccessMsg(res.message);
      setTimeout(() => navigate('/login'), 2200);
    } catch (err) {
      setError(err.message || 'Unable to reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-sky-50 via-indigo-50/40 to-emerald-50/50">
      <PublicNavbar />

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full glass-card p-6 sm:p-9 shadow-card3d space-y-5"
        >
          <div className="flex items-center justify-between">
            <Link to="/login" className="inline-flex items-center gap-1.5 text-xs font-semibold text-care-royal hover:underline">
              <ArrowLeft className="w-3.5 h-3.5" />
              {t('login')}
            </Link>
            <span className="text-[11px] font-bold text-care-teal uppercase">CARE CONNECT</span>
          </div>

          <div className="text-center space-y-1">
            <div className="flex justify-center">
              <CareConnectLogo3D size={84} lowDataMode={lowDataMode} />
            </div>
            <h1 className="font-display text-2xl font-bold text-slate-900">
              {t('setNewPasswordTitle')}
            </h1>
            <p className="text-xs text-slate-500">
              {tokenFromLink ? t('resetLinkVerifiedSubtitle') : t('resetOtpSubtitle')}
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              {error}
            </div>
          )}

          {successMsg ? (
            <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-3">
              <CheckCircle2 className="w-9 h-9 text-emerald-600 mx-auto" />
              <p className="text-sm font-semibold text-emerald-900">{successMsg}</p>
              <Link to="/login" className="btn-primary text-xs inline-flex">
                {t('login')}
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {tokenFromLink ? (
                <div className="p-3 rounded-xl bg-cyan-50 border border-cyan-200 text-cyan-900 text-xs flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-care-teal shrink-0" />
                  <span>{t('secureGmailLinkActive')}</span>
                </div>
              ) : (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {t('emailAddress')}
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@gmail.com"
                        className="input-field pl-10 text-xs"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {t('otpCodeLabel')}
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                      <input
                        type="text"
                        required
                        minLength={6}
                        maxLength={12}
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                        placeholder="6-digit code from Gmail"
                        className="input-field pl-10 font-mono text-xs tracking-widest"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('newPasswordLabel')}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type={showPw ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="input-field pl-10 pr-10 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    className="absolute right-3 top-2.5 text-slate-400"
                  >
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {newPassword && (
                  <div className="mt-1.5">
                    <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                      <div className={`h-full ${strength.color} ${strength.width} transition-all`} />
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">Strength: {strength.label}</p>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('confirmPasswordLabel')}
                </label>
                <input
                  type={showPw ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  onPaste={(e) => {
                    e.preventDefault();
                    setPasteWarn(t('noPasteHint'));
                  }}
                  onDrop={(e) => e.preventDefault()}
                  placeholder="Re-enter new password manually"
                  className="input-field text-xs"
                />
                {pasteWarn && (
                  <p className="text-[11px] text-amber-700 font-medium mt-1">{pasteWarn}</p>
                )}
              </div>

              <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5 text-xs">
                {submitting ? 'Updating Password...' : t('updatePasswordBtn')}
              </button>
            </form>
          )}
        </motion.div>
      </main>
    </div>
  );
}
