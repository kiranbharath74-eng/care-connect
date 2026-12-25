import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CheckCircle2, Eye, EyeOff, MailCheck, Send, UserPlus } from 'lucide-react';
import PublicNavbar from '../components/PublicNavbar';
import { CareConnectLogoSVG } from '../components/CareConnectLogo3D';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../hooks/useLanguage';
import { apiRequest } from '../services/api';

function isValidIndianMobile(raw) {
  const cleaned = (raw || '').replace(/[\s\-()]+/g, '');
  return /^(?:\+91|91|0)?[6-9]\d{9}$/.test(cleaned);
}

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

export default function RegisterPage() {
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    date_of_birth: '',
    gender: 'Male',
    address: '',
    village: '',
    city: '',
    state: '',
    blood_group: 'O+',
    password: '',
    confirm_password: '',
  });
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Gmail SMTP OTP verification state
  const [smtpEnabled, setSmtpEnabled] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [otpMessage, setOtpMessage] = useState('');
  const [otpError, setOtpError] = useState('');
  const [emailVerified, setEmailVerified] = useState(false);
  const [emailVerificationToken, setEmailVerificationToken] = useState('');

  const { login } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const strength = useMemo(() => getPasswordStrength(form.password), [form.password]);

  useEffect(() => {
    apiRequest('/auth/email-verification/status')
      .then((res) => setSmtpEnabled(Boolean(res?.configured)))
      .catch(() => setSmtpEnabled(false));
  }, []);

  const onChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (name === 'email') {
      setOtpSent(false);
      setOtpCode('');
      setOtpMessage('');
      setOtpError('');
      setEmailVerified(false);
      setEmailVerificationToken('');
    }
  };

  const handleSendOtp = async () => {
    setOtpError('');
    setOtpMessage('');
    const trimmed = form.email.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setOtpError('Please enter a valid Gmail / email address (including @) first.');
      return;
    }
    setOtpSending(true);
    try {
      const res = await apiRequest('/auth/email-verification/send-otp', {
        method: 'POST',
        body: JSON.stringify({ email: trimmed, purpose: 'register' }),
      });
      setOtpSent(true);
      setOtpMessage(res.message || 'Verification code sent via Gmail SMTP! Check your Inbox and Spam folder.');
    } catch (err) {
      setOtpError(err.message || 'Failed to send verification code.');
    } finally {
      setOtpSending(false);
    }
  };

  const handleVerifyOtp = async () => {
    setOtpError('');
    setOtpMessage('');
    if (otpCode.trim().length < 6) {
      setOtpError('Please enter the 6-digit verification code from your Gmail.');
      return;
    }
    setOtpVerifying(true);
    try {
      const res = await apiRequest('/auth/email-verification/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ email: form.email.trim(), otp_code: otpCode.trim() }),
      });
      setEmailVerified(true);
      setEmailVerificationToken(res.email_verification_token);
      setOtpMessage(res.message || 'Email verified successfully!');
    } catch (err) {
      setOtpError(err.message || 'Invalid or expired verification code.');
    } finally {
      setOtpVerifying(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (smtpEnabled && !emailVerified) {
      setError('Please verify your Gmail / email address with the 6-digit SMTP verification code before creating your account.');
      return;
    }
    if (!isValidIndianMobile(form.phone)) {
      setError(t('indianMobileError'));
      return;
    }
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (form.password !== form.confirm_password) {
      setError('Password and Confirm Password do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        ...form,
        date_of_birth: form.date_of_birth || null,
        email_verification_token: emailVerificationToken || null,
      };
      const data = await apiRequest('/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setSuccessMsg('Account created successfully! Redirecting to your Patient Portal...');
      login(data.access_token, data.user, true);
      setTimeout(() => navigate('/patient/dashboard'), 900);
    } catch (err) {
      setError(err.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <PublicNavbar />
      <div className="flex-1 max-w-4xl w-full mx-auto px-4 py-8 sm:py-12">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card p-6 sm:p-10"
        >
          <div className="flex items-center gap-3 mb-6">
            <CareConnectLogoSVG size={48} />
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
                {t('patientRegistration')}
              </h1>
              <p className="text-sm text-slate-500">
                {t('registerSubtitle')}
              </p>
            </div>
          </div>

          {error && (
            <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="mb-5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              {successMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t('fullName')}</label>
              <input
                name="full_name"
                required
                minLength={2}
                value={form.full_name}
                onChange={onChange}
                placeholder="e.g. Ramesh Kumar"
                className="input-field"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center justify-between">
                <span>{t('emailAddress')} *</span>
                {emailVerified && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                    <MailCheck className="w-3.5 h-3.5" /> Verified
                  </span>
                )}
              </label>
              <div className="flex gap-2">
                <input
                  type="email"
                  name="email"
                  required
                  value={form.email}
                  onChange={onChange}
                  placeholder="you@gmail.com"
                  className="input-field flex-1"
                />
                {smtpEnabled && !emailVerified && (
                  <button
                    type="button"
                    onClick={handleSendOtp}
                    disabled={otpSending}
                    className="btn-secondary text-xs whitespace-nowrap px-3 shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {otpSending ? 'Sending...' : otpSent ? 'Resend' : 'Verify Gmail'}
                  </button>
                )}
              </div>

              {smtpEnabled && otpSent && !emailVerified && (
                <div className="mt-2 p-2.5 rounded-xl bg-sky-50 border border-cyan-200 space-y-2">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      placeholder="Enter verification code from Gmail"
                      className="input-field text-xs font-mono flex-1"
                      maxLength={12}
                    />
                    <button
                      type="button"
                      onClick={handleVerifyOtp}
                      disabled={otpVerifying}
                      className="btn-teal text-xs whitespace-nowrap px-3 shrink-0"
                    >
                      {otpVerifying ? 'Checking...' : 'Confirm Code'}
                    </button>
                  </div>
                </div>
              )}

              {otpMessage && (
                <p className={`text-[11px] mt-1 font-medium ${emailVerified ? 'text-emerald-700' : 'text-cyan-800'}`}>
                  {otpMessage}
                </p>
              )}
              {otpError && (
                <p className="text-[11px] mt-1 font-medium text-rose-600">{otpError}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t('indianMobileLabel')}</label>
              <div className="flex">
                <span className="inline-flex items-center px-3 rounded-l-xl border border-r-0 border-slate-200 bg-slate-100 text-xs font-bold text-slate-700">
                  +91
                </span>
                <input
                  type="tel"
                  name="phone"
                  required
                  value={form.phone}
                  onChange={onChange}
                  placeholder="9876543210"
                  className="input-field rounded-l-none"
                />
              </div>
              <p className="text-[11px] text-slate-500 mt-1">{t('indianMobileHint')}</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t('dateOfBirth')}</label>
              <input
                type="date"
                name="date_of_birth"
                value={form.date_of_birth}
                onChange={onChange}
                className="input-field"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t('gender')}</label>
              <select name="gender" value={form.gender} onChange={onChange} className="input-field">
                <option value="Male">{t('male')}</option>
                <option value="Female">{t('female')}</option>
                <option value="Other">{t('other')}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t('bloodGroup')}</label>
              <select name="blood_group" value={form.blood_group} onChange={onChange} className="input-field">
                {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((bg) => (
                  <option key={bg} value={bg}>{bg}</option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t('streetAddress')}</label>
              <input
                name="address"
                required
                minLength={3}
                value={form.address}
                onChange={onChange}
                placeholder="House no., street or landmark"
                className="input-field"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t('village')}</label>
              <input
                name="village"
                required
                minLength={2}
                value={form.village}
                onChange={onChange}
                placeholder="e.g. Rampur"
                className="input-field"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t('cityDistrict')}</label>
              <input
                name="city"
                required
                minLength={2}
                value={form.city}
                onChange={onChange}
                placeholder="e.g. Bengaluru Rural"
                className="input-field"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t('state')}</label>
              <input
                name="state"
                required
                minLength={2}
                value={form.state}
                onChange={onChange}
                placeholder="e.g. Karnataka"
                className="input-field"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t('passwordLabel')}</label>
              <div className="relative">
                <input
                  type={showPw ? 'text' : 'password'}
                  name="password"
                  required
                  minLength={8}
                  value={form.password}
                  onChange={onChange}
                  placeholder="Min 8 characters"
                  className="input-field pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-3 top-2.5 text-slate-400"
                >
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {form.password && (
                <div className="mt-1.5">
                  <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                    <div className={`h-full ${strength.color} ${strength.width} transition-all`} />
                  </div>
                  <span className="text-[11px] text-slate-500">Strength: {strength.label}</span>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t('confirmPasswordLabel')}</label>
              <input
                type={showPw ? 'text' : 'password'}
                name="confirm_password"
                required
                minLength={8}
                autoComplete="new-password"
                value={form.confirm_password}
                onChange={onChange}
                onPaste={(e) => e.preventDefault()}
                onDrop={(e) => e.preventDefault()}
                placeholder="Re-enter password (type manually)"
                className="input-field"
              />
              <p className="text-[11px] text-amber-700 mt-1">{t('noPasteHint')}</p>
            </div>

            <div className="sm:col-span-2 pt-2">
              <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
                <UserPlus className="w-4 h-4" />
                {submitting ? t('creatingAccount') : t('createAccountBtn')}
              </button>
            </div>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            {t('alreadyRegistered')}{' '}
            <Link to="/login" className="font-bold text-care-royal hover:underline">
              {t('signInHere')}
            </Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
