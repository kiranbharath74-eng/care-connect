import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, LogOut, Shield, Sliders, Zap } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { apiRequest } from '../../services/api';

export default function SettingsPage() {
  const { user, logout, lowDataMode, toggleLowDataMode } = useAuth();
  const navigate = useNavigate();

  const [pwForm, setPwForm] = useState({ current_password: '', new_password: '' });
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');

  const [prefs, setPrefs] = useState({
    notification_email: true,
    notification_sms: true,
    share_records_with_doctors: true,
  });
  const [prefSaved, setPrefSaved] = useState('');

  useEffect(() => {
    if (user?.role === 'patient') {
      apiRequest('/patient/profile')
        .then((p) => {
          setPrefs({
            notification_email: p.notification_email,
            notification_sms: p.notification_sms,
            share_records_with_doctors: p.share_records_with_doctors,
          });
        })
        .catch(() => {});
    }
  }, [user?.role]);

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPwMsg('');
    setPwErr('');
    try {
      const res = await apiRequest('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify(pwForm),
      });
      setPwMsg(res.message);
      setPwForm({ current_password: '', new_password: '' });
    } catch (err) {
      setPwErr(err.message);
    }
  };

  const savePatientPrefs = async (next) => {
    setPrefs(next);
    if (user?.role !== 'patient') return;
    try {
      await apiRequest('/patient/profile', {
        method: 'PUT',
        body: JSON.stringify({ ...next, low_data_mode: lowDataMode }),
      });
      setPrefSaved('Preferences saved to SQL database.');
      setTimeout(() => setPrefSaved(''), 2500);
    } catch {}
  };

  return (
    <div className="grid lg:grid-cols-2 gap-6">
      <div className="glass-card p-6 space-y-5">
        <div className="flex items-center gap-2">
          <Sliders className="w-5 h-5 text-care-royal" />
          <h2 className="font-display font-bold text-lg text-slate-900">
            Connectivity & Preferences
          </h2>
        </div>

        <div className="p-4 rounded-xl bg-amber-50/80 border border-amber-200 flex items-center justify-between gap-4">
          <div>
            <p className="font-semibold text-sm text-slate-900 flex items-center gap-1.5">
              <Zap className="w-4 h-4 text-amber-600" /> Low-Data Mode
            </p>
            <p className="text-xs text-slate-600 mt-0.5">
              Disables heavy 3D canvases and uses lightweight SVG visuals for slow 2G/3G connections.
            </p>
          </div>
          <input
            type="checkbox"
            checked={lowDataMode}
            onChange={(e) => toggleLowDataMode(e.target.checked)}
            className="w-5 h-5 accent-amber-600 cursor-pointer"
          />
        </div>

        {user?.role === 'patient' && (
          <div className="space-y-3 text-sm">
            <label className="flex items-center justify-between p-3 rounded-xl bg-white border border-slate-200">
              <span>Email Appointment Notifications</span>
              <input
                type="checkbox"
                checked={prefs.notification_email}
                onChange={(e) =>
                  savePatientPrefs({ ...prefs, notification_email: e.target.checked })
                }
                className="w-4 h-4 accent-cyan-600"
              />
            </label>
            <label className="flex items-center justify-between p-3 rounded-xl bg-white border border-slate-200">
              <span>SMS / Village Alert Notifications</span>
              <input
                type="checkbox"
                checked={prefs.notification_sms}
                onChange={(e) =>
                  savePatientPrefs({ ...prefs, notification_sms: e.target.checked })
                }
                className="w-4 h-4 accent-cyan-600"
              />
            </label>
            <label className="flex items-center justify-between p-3 rounded-xl bg-white border border-slate-200">
              <span className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-emerald-600" />
                Allow Assigned Doctors to View My Reports
              </span>
              <input
                type="checkbox"
                checked={prefs.share_records_with_doctors}
                onChange={(e) =>
                  savePatientPrefs({ ...prefs, share_records_with_doctors: e.target.checked })
                }
                className="w-4 h-4 accent-emerald-600"
              />
            </label>
            {prefSaved && <p className="text-xs text-emerald-700 font-medium">{prefSaved}</p>}
          </div>
        )}

        <div className="pt-2 flex flex-wrap gap-3">
          {user?.role !== 'admin' && (
            <Link to={`/${user?.role}/profile`} className="btn-secondary text-xs">
              Edit Profile Details
            </Link>
          )}
          <button
            type="button"
            onClick={() => {
              logout();
              navigate('/login');
            }}
            className="px-4 py-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-rose-100"
          >
            <LogOut className="w-4 h-4" /> Logout
          </button>
        </div>
      </div>

      <div className="glass-card p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Lock className="w-5 h-5 text-care-teal" />
          <h2 className="font-display font-bold text-lg text-slate-900">Change Password</h2>
        </div>
        {pwMsg && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
            {pwMsg}
          </div>
        )}
        {pwErr && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
            {pwErr}
          </div>
        )}
        <form onSubmit={handlePasswordChange} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Current Password
            </label>
            <input
              type="password"
              required
              value={pwForm.current_password}
              onChange={(e) => setPwForm({ ...pwForm, current_password: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              New Password (min 8 chars)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={pwForm.new_password}
              onChange={(e) => setPwForm({ ...pwForm, new_password: e.target.value })}
              className="input-field"
            />
          </div>
          <button type="submit" className="btn-primary text-xs">
            Update Password
          </button>
        </form>
      </div>
    </div>
  );
}
