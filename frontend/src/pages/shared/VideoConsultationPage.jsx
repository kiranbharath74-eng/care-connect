import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock,
  MessageSquare,
  Mic,
  MicOff,
  MonitorPlay,
  PhoneOff,
  Send,
  Signal,
  Video,
  VideoOff,
  Zap,
} from 'lucide-react';
import LoadingSpinner from '../../components/LoadingSpinner';
import UserAvatar from '../../components/UserAvatar';
import { useAuth } from '../../hooks/useAuth';
import { useLanguage } from '../../hooks/useLanguage';
import { apiRequest, buildVideoWsUrl, getStoredToken } from '../../services/api';

/**
 * Generates a lightweight animated HTML5 canvas MediaStream when a physical
 * webcam is unavailable or occupied (ideal for single-laptop college demos).
 */
function createAnimatedDemoStream(name, roleLabel, bgHex = '#0a2540') {
  const canvas = document.createElement('canvas');
  canvas.width = 480;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  let rafId = 0;
  let tick = 0;

  const draw = () => {
    tick += 0.05;
    const grad = ctx.createLinearGradient(0, 0, 480, 320);
    grad.addColorStop(0, bgHex);
    grad.addColorStop(1, '#0d9488');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 480, 320);

    // Subtle pulsing rings around avatar circle
    const pulse = 54 + Math.sin(tick * 2) * 5;
    ctx.beginPath();
    ctx.arc(240, 128, pulse, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(240, 128, 44, 0, Math.PI * 2);
    ctx.fillStyle = '#e0f2fe';
    ctx.fill();

    const initials = (name || 'U')
      .replace(/^Dr\.\s*/i, '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0].toUpperCase())
      .join('');
    ctx.fillStyle = '#0a2540';
    ctx.font = 'bold 28px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(initials || 'CC', 240, 129);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px Inter, sans-serif';
    ctx.fillText(name || 'Participant', 240, 206);

    ctx.fillStyle = '#a5f3fc';
    ctx.font = '13px Inter, sans-serif';
    ctx.fillText(`${roleLabel} • Live Video Stream`, 240, 232);

    // Animated ECG waveform at bottom
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let x = 40; x <= 440; x += 8) {
      const y = 278 + Math.sin(x * 0.08 + tick * 3) * 8;
      if (x === 40) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    rafId = requestAnimationFrame(draw);
  };

  draw();
  const stream = canvas.captureStream ? canvas.captureStream(15) : new MediaStream();
  return {
    stream,
    stop: () => cancelAnimationFrame(rafId),
  };
}

export default function VideoConsultationPage() {
  const { appointmentCode } = useParams();
  const { user } = useAuth();
  const { t, tName, tSpec, tStatus } = useLanguage();
  const navigate = useNavigate();

  const [appointment, setAppointment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Media & Signaling State
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [lowDataVideo, setLowDataVideo] = useState(true);
  const [peerConnected, setPeerConnected] = useState(false);
  const [peerName, setPeerName] = useState('');
  const [demoSimActive, setDemoSimActive] = useState(false);
  const [usingFallbackCanvas, setUsingFallbackCanvas] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [wsState, setWsState] = useState('connecting');

  // In-call Chat
  const [chatMsgs, setChatMsgs] = useState([]);
  const [chatText, setChatText] = useState('');

  // Doctor quick notes inside call
  const [clinicalNotes, setClinicalNotes] = useState('');
  const [followUp, setFollowUp] = useState('');
  const [notesSaved, setNotesSaved] = useState('');

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const localStreamRef = useRef(null);
  const pcRef = useRef(null);
  const wsRef = useRef(null);
  const localFallbackStopRef = useRef(null);
  const remoteDemoStopRef = useRef(null);

  const isDoctor = user?.role === 'doctor';
  const backUrl = isDoctor ? '/doctor/appointments' : '/patient/appointments';

  // Load appointment metadata
  useEffect(() => {
    setLoading(true);
    apiRequest('/appointments')
      .then((list) => {
        const found = (list || []).find((a) => a.appointment_code === appointmentCode);
        if (!found) {
          setError(`Appointment ${appointmentCode} was not found for your account.`);
        } else {
          setAppointment(found);
          setPeerName(isDoctor ? found.patient_name : found.doctor_name);
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [appointmentCode, isDoctor]);

  // Call duration timer when peer connected or demo simulation active
  useEffect(() => {
    if (!peerConnected && !demoSimActive) return undefined;
    const timer = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [peerConnected, demoSimActive]);

  const [nowTick, setNowTick] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const scheduleInfo = useMemo(() => {
    if (!appointment) return null;
    const slotDt = new Date(`${appointment.appointment_date}T${appointment.appointment_time}:00`);
    const diffMs = slotDt.getTime() - nowTick;
    const absMin = Math.floor(Math.abs(diffMs) / 60000);
    const isActiveWindow = diffMs <= 15 * 60000 && diffMs >= -60 * 60000;
    const isBefore = diffMs > 15 * 60000;

    let countdownLabel = '';
    if (isActiveWindow) {
      countdownLabel = t('liveSlotActive');
    } else if (isBefore) {
      const days = Math.floor(absMin / (60 * 24));
      const hrs = Math.floor((absMin % (60 * 24)) / 60);
      const mins = absMin % 60;
      countdownLabel = `Opens in ${days > 0 ? `${days}d ` : ''}${hrs}h ${mins}m`;
    } else {
      countdownLabel = 'Booked slot time has passed (Demo mode still available)';
    }

    return {
      isActiveWindow,
      isBefore,
      countdownLabel,
      currentTimeStr: new Date(nowTick).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    };
  }, [appointment, nowTick, t]);

  const formattedTimer = useMemo(() => {
    const m = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
    const s = String(elapsedSec % 60).padStart(2, '0');
    return `${m}:${s}`;
  }, [elapsedSec]);

  // Initialize local camera/mic (with automatic canvas stream fallback) & WebRTC WebSocket signaling
  useEffect(() => {
    if (!appointment) return undefined;
    let active = true;

    const setupMediaAndSignaling = async () => {
      let stream = null;
      try {
        if (navigator.mediaDevices?.getUserMedia) {
          stream = await navigator.mediaDevices.getUserMedia({
            video: lowDataVideo ? { width: 480, height: 320, frameRate: 15 } : true,
            audio: true,
          });
          setUsingFallbackCanvas(false);
        }
      } catch {
        // Fallback when webcam is busy or unavailable on single-PC demo
      }

      if (!stream) {
        const demo = createAnimatedDemoStream(
          user.full_name,
          isDoctor ? 'Doctor' : 'Patient',
          isDoctor ? '#0f4c81' : '#0a2540'
        );
        stream = demo.stream;
        localFallbackStopRef.current = demo.stop;
        setUsingFallbackCanvas(true);
      }

      if (!active) {
        stream.getTracks().forEach((tr) => tr.stop());
        return;
      }

      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }

      const token = getStoredToken();
      if (!token) return;

      const pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
      });
      pcRef.current = pc;

      stream.getTracks().forEach((track) => pc.addTrack(track, stream));

      pc.ontrack = (evt) => {
        if (remoteVideoRef.current && evt.streams[0]) {
          remoteVideoRef.current.srcObject = evt.streams[0];
          setPeerConnected(true);
        }
      };

      const ws = new WebSocket(buildVideoWsUrl(appointment.appointment_code, token));
      wsRef.current = ws;

      pc.onicecandidate = (evt) => {
        if (evt.candidate && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'ice_candidate', candidate: evt.candidate }));
        }
      };

      ws.onopen = () => {
        setWsState('connected');
      };

      ws.onclose = () => {
        setWsState('closed');
      };

      ws.onmessage = async (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'room_state') {
            if (msg.peers?.length > 0) {
              setPeerName(msg.peers[0].name);
              const offer = await pc.createOffer();
              await pc.setLocalDescription(offer);
              ws.send(JSON.stringify({ type: 'offer', sdp: offer }));
            }
          } else if (msg.type === 'peer_joined') {
            setPeerName(msg.name);
            setChatMsgs((prev) => [
              ...prev,
              { system: true, text: `${msg.name} joined the video consultation.` },
            ]);
          } else if (msg.type === 'peer_left') {
            setPeerConnected(false);
            if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
            setChatMsgs((prev) => [
              ...prev,
              { system: true, text: 'Other participant left the call.' },
            ]);
          } else if (msg.type === 'offer') {
            await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            ws.send(JSON.stringify({ type: 'answer', sdp: answer }));
          } else if (msg.type === 'answer') {
            await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
          } else if (msg.type === 'ice_candidate' && msg.candidate) {
            await pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
          } else if (msg.type === 'call_chat') {
            setChatMsgs((prev) => [
              ...prev,
              { sender: msg.sender, text: msg.text, time: msg.time, mine: false },
            ]);
          }
        } catch {
          // Ignore malformed signaling messages
        }
      };
    };

    setupMediaAndSignaling();

    return () => {
      active = false;
      localFallbackStopRef.current?.();
      remoteDemoStopRef.current?.();
      localStreamRef.current?.getTracks().forEach((tr) => tr.stop());
      pcRef.current?.close();
      wsRef.current?.close();
    };
  }, [appointment?.appointment_code]);

  const toggleMic = () => {
    const next = !micOn;
    setMicOn(next);
    localStreamRef.current?.getAudioTracks().forEach((tr) => {
      tr.enabled = next;
    });
  };

  const toggleCam = () => {
    const next = !camOn;
    setCamOn(next);
    localStreamRef.current?.getVideoTracks().forEach((tr) => {
      tr.enabled = next;
    });
  };

  const toggleDemoSimulation = () => {
    if (demoSimActive) {
      remoteDemoStopRef.current?.();
      remoteDemoStopRef.current = null;
      if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
      setDemoSimActive(false);
      setPeerConnected(false);
      return;
    }

    const counterpartName = isDoctor ? appointment.patient_name : appointment.doctor_name;
    const counterpartRole = isDoctor ? 'Patient (Demo Peer)' : `${appointment.doctor_specialization} (Demo Peer)`;
    const sim = createAnimatedDemoStream(counterpartName, counterpartRole, '#1e3a8a');
    remoteDemoStopRef.current = sim.stop;
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = sim.stream;
    }
    setPeerName(counterpartName);
    setDemoSimActive(true);
    setPeerConnected(true);
    setChatMsgs((prev) => [
      ...prev,
      {
        system: true,
        text: `1-Screen Demo Simulation started with ${counterpartName}.`,
      },
    ]);
  };

  const sendCallChat = (e) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    const payload = {
      type: 'call_chat',
      sender: user.full_name,
      text: chatText.trim(),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
    setChatMsgs((prev) => [...prev, { ...payload, mine: true }]);
    setChatText('');
  };

  const handleSaveDoctorNotes = async (e) => {
    e.preventDefault();
    if (!appointment || !clinicalNotes.trim()) return;
    setNotesSaved('');
    try {
      await apiRequest('/doctor/consultations', {
        method: 'POST',
        body: JSON.stringify({
          appointment_id: appointment.id,
          consultation_date: new Date().toISOString().slice(0, 10),
          clinical_notes: clinicalNotes.trim(),
          follow_up_instructions: followUp.trim() || null,
          status: 'completed',
        }),
      });
      setNotesSaved('Consultation notes saved to SQL & appointment marked completed.');
      setAppointment((prev) => (prev ? { ...prev, status: 'completed' } : prev));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleEndCall = () => {
    localFallbackStopRef.current?.();
    remoteDemoStopRef.current?.();
    localStreamRef.current?.getTracks().forEach((tr) => tr.stop());
    pcRef.current?.close();
    wsRef.current?.close();
    navigate(backUrl);
  };

  if (loading) return <LoadingSpinner label="Preparing Video Consultation Room..." />;
  if (error) {
    return (
      <div className="glass-card p-6 space-y-4">
        <p className="text-sm text-rose-700">{error}</p>
        <Link to={backUrl} className="btn-secondary text-xs">
          <ArrowLeft className="w-4 h-4" /> Back to Appointments
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Info & How Demo Works Banner */}
      <div className="glass-card p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2.5 py-0.5 rounded-full bg-cyan-100 text-care-royal font-mono text-xs font-bold">
              {appointment.appointment_code}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-semibold capitalize">
              {tStatus(appointment.status)}
            </span>
            <span className="inline-flex items-center gap-1 text-xs text-slate-500">
              <Signal className="w-3.5 h-3.5 text-emerald-600" />
              Signaling: {wsState}
            </span>
          </div>
          <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 mt-1">
            {t('videoRoomTitle')}: {tName(appointment.doctor_name)} &harr; {tName(appointment.patient_name)}
          </h2>
          <p className="text-xs text-slate-500">
            {tSpec(appointment.doctor_specialization)} &bull; {appointment.appointment_date} {appointment.appointment_time} &bull; Reason: {appointment.reason}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleDemoSimulation}
            className={`text-xs px-3.5 py-2 rounded-xl font-semibold inline-flex items-center gap-1.5 border transition ${
              demoSimActive
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-sky-50 text-care-royal border-cyan-200 hover:bg-sky-100'
            }`}
          >
            <MonitorPlay className="w-4 h-4" />
            {demoSimActive ? t('stopDemoSim') : t('simulatePeerDemo')}
          </button>
          <Link to={backUrl} className="btn-secondary text-xs py-2">
            <ArrowLeft className="w-3.5 h-3.5" /> Appointments
          </Link>
        </div>
      </div>

      {/* Booked Date & Time Join Schedule Card */}
      <div
        className={`rounded-2xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          scheduleInfo?.isActiveWindow
            ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
            : 'bg-gradient-to-r from-sky-50 via-indigo-50 to-cyan-50 border-cyan-200 text-slate-900'
        }`}
      >
        <div className="flex items-start gap-3">
          <div
            className={`p-2.5 rounded-xl shrink-0 ${
              scheduleInfo?.isActiveWindow ? 'bg-emerald-600 text-white' : 'bg-care-royal text-white'
            }`}
          >
            <CalendarClock className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-care-royal">
              {t('bookedSlotTimeLabel')}
            </p>
            <p className="font-display font-extrabold text-base sm:text-lg">
              {appointment.appointment_date} at {appointment.appointment_time}
            </p>
            <p className="text-xs text-slate-600 mt-0.5">
              {scheduleInfo?.isActiveWindow ? t('liveSlotActive') : t('beforeSlotNotice')}
            </p>
          </div>
        </div>
        <div className="text-left sm:text-right shrink-0 space-y-1">
          <span
            className={`inline-block px-3 py-1 rounded-full text-xs font-bold ${
              scheduleInfo?.isActiveWindow
                ? 'bg-emerald-600 text-white'
                : 'bg-amber-100 text-amber-900 border border-amber-200'
            }`}
          >
            {scheduleInfo?.countdownLabel}
          </span>
          <p className="text-[11px] text-slate-500 flex items-center sm:justify-end gap-1">
            <Clock className="w-3 h-3" /> Current Time: {scheduleInfo?.currentTimeStr}
          </p>
        </div>
      </div>

      {/* How Video Consultation Works Guide */}
      <div className="p-3.5 rounded-2xl bg-sky-50/90 border border-sky-200 text-xs text-sky-950 flex flex-wrap items-center justify-between gap-2">
        <span>
          <strong>How Video Consultation Works:</strong> Open this same room (<span className="font-mono font-bold">{appointment.appointment_code}</span>) as Doctor in Tab 1 and Patient in Tab 2 for live WebRTC video, <strong>or</strong> click <strong>{t('simulatePeerDemo')}</strong> above to demonstrate both sides on a single screen!
        </span>
        {usingFallbackCanvas && (
          <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-semibold">
            Demo Canvas Stream Active (No Webcam Needed)
          </span>
        )}
      </div>

      <div className="grid lg:grid-cols-12 gap-5">
        {/* Video Stage */}
        <div className="lg:col-span-8 space-y-4">
          <div className="relative rounded-3xl overflow-hidden bg-slate-950 aspect-video shadow-card3d border border-cyan-500/20">
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="w-full h-full object-cover"
            />

            {!peerConnected && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 bg-gradient-to-br from-slate-950 via-care-navy to-sky-950 text-white">
                <UserAvatar
                  avatarUrl={isDoctor ? appointment.patient_avatar : appointment.doctor_avatar}
                  name={isDoctor ? appointment.patient_name : appointment.doctor_name}
                  className="w-20 h-20 rounded-2xl ring-4 ring-cyan-400/40 mb-3 text-2xl"
                />
                <p className="font-display font-bold text-lg">
                  Waiting for {tName(peerName)} to join...
                </p>
                <p className="text-xs text-cyan-200/80 mt-1 max-w-md">
                  Share room code <span className="font-mono font-bold text-white">{appointment.appointment_code}</span> with the other user, or click <strong>{t('simulatePeerDemo')}</strong> to preview a live consultation now.
                </p>
              </div>
            )}

            {/* Top HUD */}
            <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
              <span className="px-3 py-1 rounded-full bg-slate-900/75 backdrop-blur text-white text-xs font-semibold flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${peerConnected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
                {peerConnected ? `Connected • ${formattedTimer}` : 'Waiting for peer'}
              </span>
              <span className="px-3 py-1 rounded-full bg-slate-900/75 backdrop-blur text-cyan-200 text-xs font-semibold flex items-center gap-1">
                <Zap className="w-3.5 h-3.5 text-amber-400" />
                {lowDataVideo ? t('lowDataVideo') : 'HD Video'}
              </span>
            </div>

            {/* Local Self Preview (PiP) */}
            <div className="absolute bottom-3 right-3 w-36 sm:w-44 aspect-video rounded-2xl overflow-hidden border-2 border-cyan-300/70 bg-slate-900 shadow-lg">
              <video
                ref={localVideoRef}
                autoPlay
                muted
                playsInline
                className={`w-full h-full object-cover ${!camOn ? 'opacity-20' : ''}`}
              />
              <span className="absolute bottom-1 left-2 text-[10px] font-semibold text-white bg-black/50 px-1.5 py-0.5 rounded">
                You ({user?.role})
              </span>
            </div>
          </div>

          {/* Call Controls Bar */}
          <div className="glass-card p-4 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={toggleMic}
              className={`px-4 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-2 border transition ${
                micOn
                  ? 'bg-white text-slate-800 border-slate-200 hover:border-cyan-300'
                  : 'bg-rose-50 text-rose-700 border-rose-200'
              }`}
            >
              {micOn ? <Mic className="w-4 h-4 text-care-royal" /> : <MicOff className="w-4 h-4" />}
              {micOn ? t('muteMic') : t('unmuteMic')}
            </button>

            <button
              type="button"
              onClick={toggleCam}
              className={`px-4 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-2 border transition ${
                camOn
                  ? 'bg-white text-slate-800 border-slate-200 hover:border-cyan-300'
                  : 'bg-rose-50 text-rose-700 border-rose-200'
              }`}
            >
              {camOn ? <Video className="w-4 h-4 text-care-teal" /> : <VideoOff className="w-4 h-4" />}
              {camOn ? t('cameraOff') : t('cameraOn')}
            </button>

            <button
              type="button"
              onClick={() => setLowDataVideo((v) => !v)}
              className={`px-4 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-2 border transition ${
                lowDataVideo
                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              <Zap className="w-4 h-4" />
              {lowDataVideo ? '360p Saver ON' : 'Switch to 360p Saver'}
            </button>

            <button
              type="button"
              onClick={handleEndCall}
              className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-2 shadow"
            >
              <PhoneOff className="w-4 h-4" />
              {t('endVideoCall')}
            </button>
          </div>
        </div>

        {/* Right Side: Live In-Call Chat + Doctor Consultation Notes */}
        <div className="lg:col-span-4 space-y-4">
          <div className="glass-card p-4 flex flex-col h-80">
            <h3 className="font-display font-bold text-sm text-slate-900 flex items-center gap-2 pb-2 border-b border-slate-100">
              <MessageSquare className="w-4 h-4 text-care-royal" />
              {t('inCallChat')}
            </h3>
            <div className="flex-1 overflow-y-auto py-3 space-y-2 text-xs">
              {chatMsgs.length === 0 && (
                <p className="text-slate-400 text-center py-8">
                  Live call messages appear here...
                </p>
              )}
              {chatMsgs.map((m, i) =>
                m.system ? (
                  <p key={i} className="text-center text-[11px] text-cyan-700 bg-cyan-50 py-1 px-2 rounded-lg">
                    {m.text}
                  </p>
                ) : (
                  <div
                    key={i}
                    className={`p-2.5 rounded-xl ${
                      m.mine ? 'bg-care-royal text-white ml-6' : 'bg-slate-100 text-slate-800 mr-6'
                    }`}
                  >
                    <p className="font-semibold text-[10px] opacity-80">{tName(m.sender)} • {m.time}</p>
                    <p>{m.text}</p>
                  </div>
                )
              )}
            </div>
            <form onSubmit={sendCallChat} className="flex gap-2 pt-2 border-t border-slate-100">
              <input
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Type message in call..."
                className="input-field py-1.5 text-xs flex-1"
              />
              <button type="submit" className="btn-primary py-1.5 px-3 text-xs">
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>

          {isDoctor && (
            <form onSubmit={handleSaveDoctorNotes} className="glass-card p-4 space-y-3">
              <h3 className="font-display font-bold text-sm text-slate-900 flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-care-teal" />
                Doctor Consultation Notes
              </h3>
              <textarea
                required
                rows={3}
                value={clinicalNotes}
                onChange={(e) => setClinicalNotes(e.target.value)}
                placeholder="Record consultation summary during or after video call..."
                className="input-field text-xs"
              />
              <input
                value={followUp}
                onChange={(e) => setFollowUp(e.target.value)}
                placeholder="Follow-up instructions (optional)"
                className="input-field text-xs"
              />
              {notesSaved && (
                <p className="text-xs text-emerald-700 flex items-center gap-1 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" /> {notesSaved}
                </p>
              )}
              <button type="submit" className="btn-teal w-full text-xs py-2">
                {t('saveConsultNotes')}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
