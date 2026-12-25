import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  UserCheck,
  X,
} from 'lucide-react';
import CareConnectLogo3D from '../components/CareConnectLogo3D';
import PublicNavbar from '../components/PublicNavbar';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../hooks/useLanguage';
import { apiRequest } from '../services/api';

const ROLES = [
  { id: 'patient', labelKey: 'patientLogin', demoEmail: 'ramesh.kumar@patient.demo', demoPass: 'Patient@123' },
  { id: 'doctor', labelKey: 'doctorLogin', demoEmail: 'aarav.sharma@careconnect.org', demoPass: 'Doctor@123' },
  { id: 'admin', labelKey: 'adminLogin', demoEmail: 'admin@careconnect.org', demoPass: 'Admin@123' },
];

export default function LoginPage() {
  const [role, setRole] = useState('patient');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [forgotOpen, setForgotOpen] = useState(false);
  const [gmailStatus, setGmailStatus] = useState(null);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotResult, setForgotResult] = useState(null);
  const [forgotErr, setForgotErr] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [resetNewPw, setResetNewPw] = useState('');
  const [resetConfirmPw, setResetConfirmPw] = useState('');
  const [resettingPw, setResettingPw] = useState(false);
  const [resetDoneMsg, setResetDoneMsg] = useState('');

  const { login, lowDataMode } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const data = await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password, role }),
      });
      login(data.access_token, data.user, rememberMe);
      navigate(`/${data.user.role}/dashboard`);
    } catch (err) {
      setError(err.message || 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (r) => {
    setRole(r.id);
    setEmail(r.demoEmail);
    setPassword(r.demoPass);
    setError('');
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    setForgotErr('');
    setForgotResult(null);
    setResetDoneMsg('');
    setForgotLoading(true);
    try {
      const res = await apiRequest('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: forgotEmail }),
      });
      setForgotResult(res);
    } catch (err) {
      setForgotErr(err.message);
    } finally {
      setForgotLoading(false);
    }
  };

  const handleModalResetPassword = async (e) => {
    e.preventDefault();
    setForgotErr('');
    if (resetNewPw !== resetConfirmPw) {
      setForgotErr('Passwords do not match.');
      return;
    }
    setResettingPw(true);
    try {
      const res = await apiRequest('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          email: forgotEmail.trim(),
          otp_code: otpInput.trim(),
          new_password: resetNewPw,
          confirm_password: resetConfirmPw,
        }),
      });
      setResetDoneMsg(res.message);
      setEmail(forgotEmail.trim());
      setPassword('');
    } catch (err) {
      setForgotErr(err.message);
    } finally {
      setResettingPw(false);
    }
  };

  const closeForgotModal = () => {
    setForgotOpen(false);
    setForgotResult(null);
    setForgotErr('');
    setOtpInput('');
    setResetNewPw('');
    setResetConfirmPw('');
    setResetDoneMsg('');
  };

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-sky-50 via-indigo-50/40 to-emerald-50/50">
      <PublicNavbar />

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-10">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="max-w-lg w-full glass-card p-6 sm:p-10 shadow-card3d"
        >
          <div className="flex items-center justify-between gap-2 mb-4">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-care-royal hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {t('backToWelcome')}
            </Link>
            <span className="text-[11px] font-bold uppercase tracking-wider text-care-teal">
              CARE CONNECT
            </span>
          </div>

          <div className="text-center mb-6">
            <div className="flex justify-center mb-2">
              <CareConnectLogo3D size={92} lowDataMode={lowDataMode} />
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
              {t('welcomeBack')}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              {t('signInSubtitle')}
            </p>
          </div>

          {/* Role Switcher */}
          <div className="grid grid-cols-3 gap-2 p-1.5 rounded-2xl bg-slate-100 mb-6">
            {ROLES.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  setRole(r.id);
                  setError('');
                }}
                className={`py-2 px-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                  role === r.id
                    ? 'bg-gradient-to-r from-care-navy via-care-royal to-care-teal text-white shadow'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t(r.labelKey)}
              </button>
            ))}
          </div>

          {error && (
            <div className="mb-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {t('emailAddress')}
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="input-field pl-10"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {t('password')}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="input-field pl-10 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <label className="inline-flex items-center gap-2 text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-slate-300 text-care-royal focus:ring-cyan-500"
                />
                {t('rememberMe')}
              </label>
              <button
                type="button"
                onClick={() => {
                  setForgotOpen(true);
                  apiRequest('/auth/gmail-status').then(setGmailStatus).catch(() => setGmailStatus({ unreachable: true }));
                }}
                className="font-semibold text-care-royal hover:underline"
              >
                {t('forgotPassword')}
              </button>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full py-3 text-sm"
            >
              {submitting ? t('signingIn') : `${t('loginBtnPrefix')} ${role.charAt(0).toUpperCase() + role.slice(1)}`}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Quick Demo Accounts */}
          <div className="mt-6 pt-5 border-t border-slate-200/80">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2.5 flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-teal-600" />
              {t('demoTitle')}
            </p>
            <div className="grid grid-cols-3 gap-2">
              {ROLES.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => fillDemo(r)}
                  className="text-xs px-2.5 py-2 rounded-xl bg-sky-50 hover:bg-cyan-100/70 text-care-navy font-medium border border-cyan-200/60 transition"
                >
                  Fill {r.id}
                </button>
              ))}
            </div>
          </div>

          <p className="mt-6 text-center text-sm text-slate-600">
            {t('newPatientPrompt')}{' '}
            <Link to="/register" className="font-bold text-care-teal hover:underline">
              {t('registerNow')}
            </Link>
          </p>
        </motion.div>
      </main>

      {/* Forgot Password (Gmail Reset Link & OTP) Modal */}
      {forgotOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="glass-card max-w-md w-full p-6 relative space-y-4">
            <button
              type="button"
              onClick={closeForgotModal}
              className="absolute right-4 top-4 text-slate-400 hover:text-slate-700"
            >
              <X className="w-5 h-5" />
            </button>
            <div>
              <h3 className="font-display font-bold text-lg text-slate-900 flex items-center gap-2">
                <Mail className="w-5 h-5 text-care-royal" />
                {t('passwordRecovery')}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                {t('passwordRecoveryDesc')}
              </p>
              {gmailStatus && (
                <div
                  className={`mt-2 px-3 py-2 rounded-xl text-[11px] font-medium border ${
                    gmailStatus.unreachable
                      ? 'bg-rose-50 border-rose-200 text-rose-700'
                      : gmailStatus.configured
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-amber-50 border-amber-200 text-amber-800'
                  }`}
                >
                  {gmailStatus.unreachable
                    ? 'Backend server (port 8000) is not running. Start uvicorn to send or reset passwords.'
                    : gmailStatus.configured
                      ? `Gmail SMTP active (${gmailStatus.sender})`
                      : 'Gmail SMTP is not configured in backend/.env. Add SMTP_USER & SMTP_PASSWORD to send verification emails.'}
                </div>
              )}
            </div>

            {forgotErr && (
              <p className="text-xs p-3 rounded-xl bg-rose-50 text-rose-700 border border-rose-200">
                {forgotErr}
              </p>
            )}

            {resetDoneMsg ? (
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-3">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                <p className="text-xs font-semibold text-emerald-900">{resetDoneMsg}</p>
                <button type="button" onClick={closeForgotModal} className="btn-primary text-xs w-full">
                  {t('login')}
                </button>
              </div>
            ) : !forgotResult ? (
              <form onSubmit={handleForgotSubmit} className="space-y-3">
                <input
                  type="email"
                  required
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="your-gmail@gmail.com"
                  className="input-field"
                />
                <button type="submit" disabled={forgotLoading} className="btn-primary w-full text-xs py-2.5">
                  {forgotLoading ? 'Sending to Gmail...' : t('submitRecovery')}
                </button>
              </form>
            ) : (
              <div className="space-y-4">
                <div className="p-3 rounded-xl bg-cyan-50 text-cyan-950 border border-cyan-200 text-xs">
                  <p>{forgotResult.message}</p>
                </div>

                <form onSubmit={handleModalResetPassword} className="space-y-3 border-t border-slate-200 pt-3">
                  <p className="text-[11px] font-semibold text-slate-600">
                    {t('enterCodeFromGmailPrompt')}
                  </p>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      required
                      minLength={6}
                      value={otpInput}
                      onChange={(e) => setOtpInput(e.target.value)}
                      placeholder={t('otpCodeLabel')}
                      className="input-field pl-9 font-mono text-xs"
                    />
                  </div>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={resetNewPw}
                    onChange={(e) => setResetNewPw(e.target.value)}
                    placeholder={t('newPasswordLabel')}
                    className="input-field text-xs"
                  />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={resetConfirmPw}
                    onChange={(e) => setResetConfirmPw(e.target.value)}
                    onPaste={(e) => e.preventDefault()}
                    placeholder={t('confirmPasswordLabel')}
                    className="input-field text-xs"
                  />
                  <button type="submit" disabled={resettingPw} className="btn-primary w-full text-xs py-2.5">
                    {resettingPw ? 'Updating Password...' : t('updatePasswordBtn')}
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
