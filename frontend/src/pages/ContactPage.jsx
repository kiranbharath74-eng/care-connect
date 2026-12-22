import React, { useState } from 'react';
import { CheckCircle2, Mail, MapPin, Phone, Send } from 'lucide-react';
import PublicNavbar from '../components/PublicNavbar';
import { useLanguage } from '../hooks/useLanguage';
import { apiRequest } from '../services/api';

export default function ContactPage() {
  const [form, setForm] = useState({ name: '', email: '', phone: '', subject: '', message: '' });
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const { t } = useLanguage();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await apiRequest('/public/contact', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setSent(true);
      setForm({ name: '', email: '', phone: '', subject: '', message: '' });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <PublicNavbar />
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-10 grid md:grid-cols-12 gap-8">
        <div className="md:col-span-5 space-y-4">
          <h1 className="font-display text-3xl font-extrabold text-slate-900">{t('contactTitle')}</h1>
          <p className="text-sm text-slate-600">{t('contactSubtitle')}</p>
          <div className="glass-card p-5 space-y-4 text-sm">
            <div className="flex items-start gap-3">
              <Mail className="w-5 h-5 text-care-royal shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-slate-900">{t('supportEmail')}</p>
                <p className="text-slate-600">support@careconnect.org</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="w-5 h-5 text-care-teal shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-slate-900">{t('ruralHelpline')}</p>
                <p className="text-slate-600">1800-120-4455 (Mon-Sat, 8 AM - 8 PM)</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-slate-900">{t('outreachHub')}</p>
                <p className="text-slate-600">Digital Rural Health Block, Academic Prototype Center</p>
              </div>
            </div>
          </div>
        </div>

        <div className="md:col-span-7 glass-card p-6 sm:p-8">
          <h2 className="font-display text-xl font-bold text-slate-900 mb-4">{t('sendMessageHeading')}</h2>

          {sent && (
            <div className="mb-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              {t('supportSavedMsg')}
            </div>
          )}
          {error && (
            <div className="mb-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <input
                required
                placeholder="Your Full Name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="input-field"
              />
              <input
                type="email"
                required
                placeholder="Your Email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="input-field"
              />
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <input
                placeholder="Phone (Optional)"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="input-field"
              />
              <input
                required
                placeholder="Subject"
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
                className="input-field"
              />
            </div>
            <textarea
              required
              rows={4}
              placeholder="Write your question or support request..."
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              className="input-field"
            />
            <button type="submit" disabled={submitting} className="btn-primary w-full">
              <Send className="w-4 h-4" />
              {submitting ? 'Submitting...' : t('submitSupportBtn')}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
