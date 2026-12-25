import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Building2, CalendarCheck, CheckCircle2, Clock, MapPin, Phone, QrCode, Video, X, XCircle } from 'lucide-react';
import Calendar3D from '../components/Calendar3D';
import BookingConfirmation3D from '../components/BookingConfirmation3D';
import CareConnectUpiScanner from '../components/CareConnectUpiScanner';
import LoadingSpinner from '../components/LoadingSpinner';
import UserAvatar from '../components/UserAvatar';
import { useAuth } from '../hooks/useAuth';
import { useLanguage } from '../hooks/useLanguage';
import { apiRequest } from '../services/api';

export default function AppointmentBookingPage() {
  const [searchParams] = useSearchParams();
  const { lowDataMode } = useAuth();
  const { t, tName, tSpec, tClinic, tStatus } = useLanguage();

  const [doctors, setDoctors] = useState([]);
  const [clinics, setClinics] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState(
    Number(searchParams.get('doctorId')) || ''
  );
  const [selectedDate, setSelectedDate] = useState('');
  const [slotsData, setSlotsData] = useState(null);
  const [loadingSlots, setLoadingSlots] = useState(false);

  const [selectedTime, setSelectedTime] = useState('');
  const [consultationType, setConsultationType] = useState('online');
  const [hospitalAddressConfirmed, setHospitalAddressConfirmed] = useState(true);
  const [reason, setReason] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('upi_qr');
  const [upiApp, setUpiApp] = useState('Google Pay');
  const [upiRef, setUpiRef] = useState('');
  const [payModalAppt, setPayModalAppt] = useState(null);
  const [modalUpiApp, setModalUpiApp] = useState('Google Pay');
  const [modalUpiRef, setModalUpiRef] = useState('');
  const [payingModal, setPayingModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedAppt, setConfirmedAppt] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    try {
      const [docRes, clinicRes, apptRes] = await Promise.all([
        apiRequest('/public/doctors?page=1&page_size=50'),
        apiRequest('/public/clinics'),
        apiRequest('/appointments'),
      ]);
      const docs = docRes.items || [];
      setDoctors(docs);
      setClinics(clinicRes.items || []);
      setAppointments(apptRes || []);
      if (!selectedDoctorId && docs.length > 0) {
        setSelectedDoctorId(docs[0].id);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const selectedDoctor = useMemo(
    () => doctors.find((d) => d.id === Number(selectedDoctorId)) || null,
    [doctors, selectedDoctorId]
  );

  const mainHospital = clinics[0] || null;

  const workingDays = useMemo(() => {
    if (!selectedDoctor?.availability?.length) return [0, 1, 2, 3, 4, 5];
    return selectedDoctor.availability.filter((a) => a.is_available).map((a) => a.day_of_week);
  }, [selectedDoctor]);

  useEffect(() => {
    if (!selectedDoctorId || !selectedDate) {
      setSlotsData(null);
      return;
    }
    setLoadingSlots(true);
    setSelectedTime('');
    apiRequest(`/public/doctors/${selectedDoctorId}/slots?date=${selectedDate}`)
      .then(setSlotsData)
      .catch((err) => setError(err.message))
      .finally(() => setLoadingSlots(false));
  }, [selectedDoctorId, selectedDate]);

  const handleBook = async (e) => {
    e.preventDefault();
    if (!selectedDoctorId || !selectedDate || !selectedTime) {
      setError('Please select a doctor, date, and available time slot.');
      return;
    }
    if (consultationType === 'online' && paymentMethod !== 'upi_qr') {
      setError('Pay later at clinic is not available for Video Consultations. Please pay via UPI Scanner.');
      return;
    }
    if (paymentMethod === 'upi_qr' && upiRef.trim().length < 6) {
      setError('Please scan the CARE CONNECT UPI QR code and enter your UPI Transaction / UTR Reference (min 6 chars), or click Auto-Fill Demo UTR.');
      return;
    }
    if (consultationType === 'in_person' && (!mainHospital || !hospitalAddressConfirmed)) {
      setError(t('hospitalLocationRequiredErr'));
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const payload = {
        doctor_id: Number(selectedDoctorId),
        appointment_date: selectedDate,
        appointment_time: selectedTime,
        consultation_type: consultationType,
        reason,
        payment_method: paymentMethod,
        upi_app: paymentMethod === 'upi_qr' ? upiApp : null,
        upi_ref_number: paymentMethod === 'upi_qr' ? upiRef.trim() : null,
      };
      if (consultationType === 'in_person' && mainHospital) {
        payload.clinic_location_id = mainHospital.id;
      }
      const created = await apiRequest('/appointments', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setConfirmedAppt(created);
      setReason('');
      setSelectedTime('');
      setUpiRef('');
      await loadData();
    } catch (err) {
      setError(err.message);
      // Refresh slots in case another patient booked that slot concurrently
      if (selectedDoctorId && selectedDate) {
        apiRequest(`/public/doctors/${selectedDoctorId}/slots?date=${selectedDate}`)
          .then(setSlotsData)
          .catch(() => {});
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (id) => {
    try {
      await apiRequest(`/appointments/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'cancelled' }),
      });
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCompletePendingPayment = async (e) => {
    e.preventDefault();
    if (!payModalAppt) return;
    setPayingModal(true);
    setError('');
    try {
      await apiRequest('/payments/upi-pay', {
        method: 'POST',
        body: JSON.stringify({
          appointment_id: payModalAppt.id,
          payment_method: 'upi_qr',
          upi_app: modalUpiApp,
          upi_ref_number: modalUpiRef.trim(),
        }),
      });
      setPayModalAppt(null);
      setModalUpiRef('');
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setPayingModal(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading 3D Appointment Booking..." />;

  if (confirmedAppt) {
    return (
      <BookingConfirmation3D
        appointment={confirmedAppt}
        lowDataMode={lowDataMode}
        onClose={() => setConfirmedAppt(null)}
        onViewAppointments={() => setConfirmedAppt(null)}
      />
    );
  }

  return (
    <div className="space-y-8">
      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      {/* 3D Booking Studio */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-4">
          <div className="glass-card p-5 space-y-3">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
              1. Select Specialist
            </label>
            <select
              value={selectedDoctorId}
              onChange={(e) => {
                setSelectedDoctorId(Number(e.target.value));
                setSelectedDate('');
                setSelectedTime('');
              }}
              className="input-field"
            >
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {tName(d.full_name)} — {tSpec(d.specialization)} (INR {d.consultation_fee})
                </option>
              ))}
            </select>

            {selectedDoctor && (
              <div className="flex items-center gap-3.5 pt-2">
                <UserAvatar
                  avatarUrl={selectedDoctor.avatar_url}
                  name={selectedDoctor.full_name}
                  className="w-14 h-14 rounded-2xl ring-2 ring-cyan-200"
                />
                <div className="min-w-0">
                  <p className="font-display font-bold text-slate-900 text-sm truncate">
                    {tName(selectedDoctor.full_name)}
                  </p>
                  <p className="text-xs font-semibold text-cyan-700">{tSpec(selectedDoctor.specialization)}</p>
                  <p className="text-[11px] text-slate-500 truncate">{tClinic(selectedDoctor.hospital_clinic)}</p>
                </div>
              </div>
            )}
          </div>

          <Calendar3D
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            workingDays={workingDays}
          />
        </div>

        {/* Right: Slots + Form + Booking Summary */}
        <form onSubmit={handleBook} className="lg:col-span-7 glass-card p-6 space-y-5">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">
              2. Choose Time Slot & Consultation Details
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Real-time slots fetched from PostgreSQL/SQL database. Double booking is automatically blocked.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Available Time Slots {selectedDate ? `for ${selectedDate}` : '(Pick a date on the 3D calendar)'}
            </label>
            {!selectedDate ? (
              <div className="p-4 rounded-xl bg-slate-50 border border-dashed border-slate-300 text-xs text-slate-500">
                Select an available date on the 3D calendar to load time slots.
              </div>
            ) : loadingSlots ? (
              <p className="text-xs text-cyan-700">Checking real-time slot availability...</p>
            ) : !slotsData?.is_working_day ? (
              <p className="text-xs text-amber-700 bg-amber-50 p-3 rounded-xl border border-amber-200">
                Doctor is unavailable on this date. Please pick another day.
              </p>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {slotsData.available_slots.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setSelectedTime(slot)}
                    className={`py-2 px-2 rounded-xl text-xs font-semibold border transition ${
                      selectedTime === slot
                        ? 'bg-gradient-to-r from-care-royal to-care-teal text-white border-transparent shadow'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-cyan-400'
                    }`}
                  >
                    <Clock className="w-3 h-3 inline mr-1" />
                    {slot}
                  </button>
                ))}
                {slotsData.booked_slots.map((slot) => (
                  <button
                    key={`booked-${slot}`}
                    type="button"
                    disabled
                    title="Already booked"
                    className="py-2 px-2 rounded-xl text-xs font-medium bg-slate-100 text-slate-400 border border-slate-200 line-through cursor-not-allowed"
                  >
                    {slot}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Consultation Type
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setConsultationType('online');
                  setPaymentMethod('upi_qr');
                }}
                className={`p-3 rounded-xl border text-left flex items-center gap-3 transition ${
                  consultationType === 'online'
                    ? 'border-care-royal bg-sky-50/80 ring-2 ring-cyan-200'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <Video className="w-5 h-5 text-care-royal" />
                <div>
                  <p className="text-xs font-bold text-slate-900">{t('videoConsultation')}</p>
                  <p className="text-[11px] text-slate-500">Live 360p WebRTC room + chat</p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setConsultationType('in_person')}
                className={`p-3 rounded-xl border text-left flex items-center gap-3 transition ${
                  consultationType === 'in_person'
                    ? 'border-care-teal bg-teal-50/80 ring-2 ring-teal-200'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <MapPin className="w-5 h-5 text-care-teal" />
                <div>
                  <p className="text-xs font-bold text-slate-900">{t('inPersonVisit')}</p>
                  <p className="text-[11px] text-slate-500">CARE CONNECT Main Hospital, Bengaluru</p>
                </div>
              </button>
            </div>
          </div>

          {consultationType === 'in_person' && (
            <div className="rounded-2xl bg-teal-50/60 border-2 border-teal-200 p-4 space-y-3">
              <div>
                <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-care-teal shrink-0" />
                  {t('visitHospitalLocationTitle')}
                </h3>
                <p className="text-[11px] text-teal-800">{t('visitHospitalSubtitle')}</p>
              </div>

              {mainHospital ? (
                <div className="p-3.5 rounded-xl bg-white border border-emerald-200 text-xs space-y-1.5 shadow-sm">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-bold text-slate-900 flex items-center gap-1.5">
                      <Building2 className="w-4 h-4 text-care-royal shrink-0" />
                      {tClinic(mainHospital.name)}
                    </p>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-semibold shrink-0">
                      {mainHospital.city}, {mainHospital.state}
                    </span>
                  </div>
                  <p className="text-slate-700 leading-relaxed">
                    {mainHospital.address}, {mainHospital.city}, {mainHospital.state} -{' '}
                    <strong>{mainHospital.pincode}</strong>
                  </p>
                  {mainHospital.landmark && (
                    <p className="text-[11px] text-slate-500">
                      Landmark: {mainHospital.landmark} &bull; {mainHospital.timings}
                    </p>
                  )}
                  <p className="text-[11px] text-slate-600 flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-care-teal" /> {mainHospital.phone}
                  </p>

                  <label className="pt-2 mt-1 border-t border-slate-100 flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hospitalAddressConfirmed}
                      onChange={(e) => setHospitalAddressConfirmed(e.target.checked)}
                      className="rounded border-slate-300 text-care-teal"
                    />
                    {t('confirmHospitalVisitCheckbox')}
                  </label>
                </div>
              ) : (
                <p className="text-xs text-rose-700">Unable to load Bengaluru hospital location.</p>
              )}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Consultation Reason / Symptoms *
            </label>
            <textarea
              required
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Briefly describe your health concern or reason for visit..."
              className="input-field"
            />
          </div>

          {/* Simple Online UPI Payment + CARE CONNECT Scanner */}
          <div className="space-y-3">
            <label className="block text-xs font-semibold text-slate-700">
              {t('paymentMethodLabel')}
            </label>
            <div className={`grid gap-3 ${consultationType === 'in_person' ? 'sm:grid-cols-2' : 'grid-cols-1'}`}>
              <button
                type="button"
                onClick={() => setPaymentMethod('upi_qr')}
                className={`p-3 rounded-xl border text-left flex items-center gap-3 transition ${
                  paymentMethod === 'upi_qr'
                    ? 'border-care-royal bg-sky-50/80 ring-2 ring-cyan-200'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <QrCode className="w-5 h-5 text-care-royal shrink-0" />
                <div>
                  <p className="text-xs font-bold text-slate-900">{t('payViaUpiScanner')}</p>
                  <p className="text-[11px] text-slate-500">
                    {consultationType === 'online'
                      ? 'Required for Video Consultations — GPay, PhonePe, Paytm, BHIM'
                      : 'GPay, PhonePe, Paytm, BHIM'}
                  </p>
                </div>
              </button>
              {consultationType === 'in_person' && (
                <button
                  type="button"
                  onClick={() => setPaymentMethod('pay_at_clinic')}
                  className={`p-3 rounded-xl border text-left flex items-center gap-3 transition ${
                    paymentMethod === 'pay_at_clinic'
                      ? 'border-care-teal bg-teal-50/80 ring-2 ring-teal-200'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <Clock className="w-5 h-5 text-care-teal shrink-0" />
                  <div>
                    <p className="text-xs font-bold text-slate-900">{t('payLaterClinic')}</p>
                    <p className="text-[11px] text-slate-500">Pay via UPI later or in person</p>
                  </div>
                </button>
              )}
            </div>

            {paymentMethod === 'upi_qr' && (
              <CareConnectUpiScanner
                amount={selectedDoctor?.consultation_fee ?? 0}
                note={`CARE CONNECT ${selectedDoctor?.full_name || 'Consultation'}`}
                upiApp={upiApp}
                onChangeUpiApp={setUpiApp}
                upiRef={upiRef}
                onChangeUpiRef={setUpiRef}
                compact
              />
            )}
          </div>

          {/* Booking Summary */}
          <div className="rounded-2xl bg-gradient-to-r from-sky-50 to-teal-50 border border-cyan-200/70 p-4 text-xs space-y-1.5">
            <p className="font-bold text-slate-900 uppercase tracking-wider text-[11px]">
              Booking Summary
            </p>
            <div className="flex justify-between">
              <span className="text-slate-600">Doctor:</span>
              <span className="font-semibold text-slate-900">{tName(selectedDoctor?.full_name) || '-'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Date & Time:</span>
              <span className="font-semibold text-slate-900">
                {selectedDate || 'Not selected'} {selectedTime ? `at ${selectedTime}` : ''}
              </span>
            </div>
            {consultationType === 'in_person' && (
              <div className="flex justify-between gap-4">
                <span className="text-slate-600 shrink-0">{t('visitLocationLabel')}:</span>
                <span className="font-semibold text-slate-900 text-right">
                  {mainHospital && hospitalAddressConfirmed
                    ? `${tClinic(mainHospital.name)} — ${mainHospital.address}, ${mainHospital.city}, ${mainHospital.state} (${mainHospital.pincode})`
                    : 'Confirmation required above'}
                </span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-slate-600">Consultation Fee:</span>
              <span className="font-bold text-emerald-700">
                INR {selectedDoctor?.consultation_fee ?? 0}
              </span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || !selectedDate || !selectedTime}
            className="btn-primary w-full py-3"
          >
            <CalendarCheck className="w-4 h-4" />
            {submitting ? 'Confirming Appointment...' : 'Confirm & Book Appointment'}
          </button>
        </form>
      </div>

      {/* Patient Appointments List */}
      <div className="glass-card p-6 space-y-4">
        <h3 className="font-display text-lg font-bold text-slate-900">My Appointments</h3>
        {appointments.length === 0 ? (
          <p className="text-sm text-slate-500">You have not booked any appointments yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 text-xs">
                  <th className="py-2.5 pr-4">ID</th>
                  <th className="py-2.5 pr-4">Doctor</th>
                  <th className="py-2.5 pr-4">Booked Date & Time</th>
                  <th className="py-2.5 pr-4">Type</th>
                  <th className="py-2.5 pr-4">Payment</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {appointments.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/60">
                    <td className="py-3 pr-4 font-mono font-semibold text-care-royal">{a.appointment_code}</td>
                    <td className="py-3 pr-4">
                      <p className="font-semibold text-slate-900">{tName(a.doctor_name)}</p>
                      <p className="text-xs text-slate-500">{tSpec(a.doctor_specialization)}</p>
                    </td>
                    <td className="py-3 pr-4">
                      <p className="font-semibold text-slate-800">{a.appointment_date} at {a.appointment_time}</p>
                      {a.consultation_type === 'online' && (
                        <p className="text-[11px] text-care-teal font-medium">
                          {t('joinAtScheduledTime')}
                        </p>
                      )}
                    </td>
                    <td className="py-3 pr-4 capitalize">
                      {a.consultation_type === 'online' ? t('videoConsultation') : t('inPersonVisit')}
                      {a.consultation_type === 'in_person' && a.clinic_address && (
                        <p className="text-[11px] text-slate-500 normal-case max-w-[240px]">
                          <MapPin className="w-3 h-3 inline mr-0.5 text-care-teal" />
                          {tClinic(a.clinic_name || a.doctor_hospital)} — {a.clinic_address}
                          {a.clinic_city ? `, ${a.clinic_city}` : ''}
                          {a.clinic_state ? `, ${a.clinic_state}` : ''}
                          {a.clinic_pincode ? ` - ${a.clinic_pincode}` : ''}
                        </p>
                      )}
                    </td>
                    <td className="py-3 pr-4">
                      {a.payment_status === 'paid' ? (
                        <div>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800">
                            <CheckCircle2 className="w-3 h-3" /> {t('paidBadge')} • INR {a.consultation_fee}
                          </span>
                          {a.transaction_id && (
                            <p className="text-[10px] font-mono text-slate-500 mt-0.5">
                              {a.transaction_id} ({a.upi_app || 'UPI'})
                            </p>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-1">
                          <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800">
                            {t('paymentPendingBadge')} • INR {a.consultation_fee}
                          </span>
                          {a.status !== 'cancelled' && a.status !== 'rejected' && (
                            <div>
                              <button
                                type="button"
                                onClick={() => {
                                  setPayModalAppt(a);
                                  setModalUpiRef('');
                                }}
                                className="text-[11px] font-bold text-care-royal hover:underline inline-flex items-center gap-1"
                              >
                                <QrCode className="w-3 h-3" /> {t('payNowUpi')}
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${
                          a.status === 'accepted'
                            ? 'bg-emerald-100 text-emerald-800'
                            : a.status === 'completed'
                              ? 'bg-sky-100 text-sky-800'
                              : a.status === 'rejected' || a.status === 'cancelled'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {tStatus(a.status)}
                      </span>
                    </td>
                    <td className="py-3 flex flex-wrap items-center gap-2">
                      {a.consultation_type === 'online' && ['pending', 'accepted', 'rescheduled'].includes(a.status) && (
                        <Link
                          to={`/patient/video/${a.appointment_code}`}
                          className="btn-teal text-[11px] py-1 px-2.5"
                        >
                          <Video className="w-3.5 h-3.5" /> {t('joinVideoCall')}
                        </Link>
                      )}
                      {['pending', 'accepted', 'rescheduled'].includes(a.status) && (
                        <button
                          type="button"
                          onClick={() => handleCancel(a.id)}
                          className="text-xs text-rose-600 hover:underline inline-flex items-center gap-1"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {/* UPI Scanner Payment Modal for Pending Appointments */}
      {payModalAppt && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={handleCompletePendingPayment} className="glass-card max-w-xl w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display font-bold text-lg text-slate-900">{t('payViaUpiScanner')}</h3>
                <p className="text-xs text-slate-500">
                  {payModalAppt.appointment_code} &bull; {tName(payModalAppt.doctor_name)}
                </p>
              </div>
              <button type="button" onClick={() => setPayModalAppt(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <CareConnectUpiScanner
              amount={payModalAppt.consultation_fee}
              note={payModalAppt.appointment_code}
              upiApp={modalUpiApp}
              onChangeUpiApp={setModalUpiApp}
              upiRef={modalUpiRef}
              onChangeUpiRef={setModalUpiRef}
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPayModalAppt(null)} className="btn-secondary text-xs">
                Cancel
              </button>
              <button type="submit" disabled={payingModal || modalUpiRef.trim().length < 6} className="btn-primary text-xs">
                <CheckCircle2 className="w-4 h-4" />
                {payingModal ? 'Verifying Payment...' : 'Confirm UPI Payment'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
