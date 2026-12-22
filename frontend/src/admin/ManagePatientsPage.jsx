import React, { useEffect, useState } from 'react';
import { Eye, Search, Trash2, UserCheck, UserX } from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';
import UserAvatar from '../components/UserAvatar';
import { useLanguage } from '../hooks/useLanguage';
import { apiRequest } from '../services/api';

export default function ManagePatientsPage() {
  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null); // { type: 'deactivate' | 'remove', patient }
  const [statusMsg, setStatusMsg] = useState('');
  const { t, tName } = useLanguage();

  const load = () => {
    setLoading(true);
    const qs = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
    apiRequest(`/admin/patients${qs}`)
      .then(setPatients)
      .finally(() => setLoading(false));
  };

  useEffect(load, [search]);

  const executeAction = async () => {
    if (!confirmAction) return;
    const { type, patient } = confirmAction;
    if (type === 'remove') {
      const res = await apiRequest(`/admin/patients/${patient.id}`, { method: 'DELETE' });
      setStatusMsg(res.message);
    } else if (type === 'deactivate') {
      await apiRequest(`/admin/users/${patient.user_id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: false }),
      });
      setStatusMsg(`Deactivated ${patient.full_name} and cleared all clinical & report data.`);
    }
    setConfirmAction(null);
    load();
  };

  const activatePatient = async (pt) => {
    await apiRequest(`/admin/users/${pt.user_id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ is_active: true }),
    });
    setStatusMsg(`Re-activated account for ${pt.full_name}.`);
    load();
  };

  return (
    <div className="space-y-5">
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-lg text-slate-900">{t('navManagePatients')}</h2>
          <p className="text-xs text-slate-500">
            Search patient profiles. Deactivating or removing a patient permanently clears their appointments, messages, and report files.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, village, code..."
            className="input-field pl-10"
          />
        </div>
      </div>

      {statusMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
          {statusMsg}
        </div>
      )}

      {loading ? (
        <LoadingSpinner label="Loading patients..." />
      ) : (
        <div className="glass-card overflow-x-auto p-4">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 text-xs">
                <th className="py-2.5 pr-4">Patient</th>
                <th className="py-2.5 pr-4">Code / User ID</th>
                <th className="py-2.5 pr-4">Village / City</th>
                <th className="py-2.5 pr-4">Phone</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {patients.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/60">
                  <td className="py-3 pr-4 flex items-center gap-2.5">
                    <UserAvatar avatarUrl={p.avatar_url} name={p.full_name} className="w-8 h-8 rounded-lg text-xs" />
                    <div>
                      <p className="font-semibold text-slate-900">{tName(p.full_name)}</p>
                      <p className="text-xs text-slate-500">{p.email}</p>
                    </div>
                  </td>
                  <td className="py-3 pr-4 font-mono text-xs text-care-royal">
                    {p.patient_code} <span className="text-slate-400">(#{p.user_id})</span>
                  </td>
                  <td className="py-3 pr-4 text-xs">{p.village}, {p.city}</td>
                  <td className="py-3 pr-4 text-xs">{p.phone}</td>
                  <td className="py-3 pr-4">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        p.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {p.is_active ? 'Active' : 'Disabled (Cleared)'}
                    </span>
                  </td>
                  <td className="py-3 flex flex-wrap gap-2">
                    <button type="button" onClick={() => setSelected(p)} className="btn-secondary text-xs py-1 px-2.5">
                      <Eye className="w-3.5 h-3.5" /> View
                    </button>
                    {p.is_active ? (
                      <button
                        type="button"
                        onClick={() => setConfirmAction({ type: 'deactivate', patient: p })}
                        className="text-xs py-1 px-2.5 rounded-xl border font-semibold inline-flex items-center gap-1 bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100"
                      >
                        <UserX className="w-3.5 h-3.5" /> {t('deactivateClear')}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => activatePatient(p)}
                        className="text-xs py-1 px-2.5 rounded-xl border font-semibold inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                      >
                        <UserCheck className="w-3.5 h-3.5" /> {t('activateUser')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setConfirmAction({ type: 'remove', patient: p })}
                      className="text-xs py-1 px-2.5 rounded-xl border font-semibold inline-flex items-center gap-1 bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> {t('removePatientClear')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-card max-w-md w-full p-6 space-y-3 text-sm">
            <h3 className="font-display font-bold text-lg text-slate-900">{tName(selected.full_name)}</h3>
            <p className="text-xs font-mono text-care-royal">
              {selected.patient_code} &bull; {t('userIdLabel')} #{selected.user_id}
            </p>
            <div className="bg-slate-50 p-3 rounded-xl text-xs space-y-1 text-slate-700">
              <p><strong>Email:</strong> {selected.email}</p>
              <p><strong>Phone:</strong> {selected.phone}</p>
              <p><strong>Gender / Blood:</strong> {selected.gender} / {selected.blood_group || 'N/A'}</p>
              <p><strong>Address:</strong> {selected.address}, {selected.village}, {selected.city}, {selected.state}</p>
            </div>
            <div className="flex justify-end">
              <button type="button" onClick={() => setSelected(null)} className="btn-primary text-xs">
                {t('close')}
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmAction && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-card max-w-md w-full p-6 space-y-4">
            <h3 className="font-display font-bold text-lg text-rose-700">
              {confirmAction.type === 'remove' ? t('removePatientClear') : t('deactivateClear')}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              This will permanently clear all appointments, consultation notes, chat conversations/messages, notifications, and uploaded medical report files for{' '}
              <strong>{tName(confirmAction.patient.full_name)} ({confirmAction.patient.patient_code})</strong>
              {confirmAction.type === 'remove' ? ', and delete the patient account completely.' : ', and deactivate their login.'}
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmAction(null)} className="btn-secondary text-xs">
                {t('cancel')}
              </button>
              <button
                type="button"
                onClick={executeAction}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700"
              >
                Confirm & Clear Data
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
