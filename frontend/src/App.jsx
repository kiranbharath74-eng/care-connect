import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import {
  Activity,
  BadgeCheck,
  BarChart3,
  Bell,
  CalendarCheck,
  ClipboardList,
  FileText,
  FileUp,
  LayoutDashboard,
  LifeBuoy,
  MessageSquare,
  Search,
  Settings,
  ShieldCheck,
  Stethoscope,
  User,
  Users,
} from 'lucide-react';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { LanguageProvider, useLanguage } from './hooks/useLanguage';
import LoadingSpinner from './components/LoadingSpinner';
import OfflineGate from './components/OfflineGate';
import PortalLayout from './layouts/PortalLayout';

// Public Pages
import LaunchPage from './pages/LaunchPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import AboutPage from './pages/AboutPage';
import ServicesPage from './pages/ServicesPage';
import PublicDoctorsPage from './pages/PublicDoctorsPage';
import ContactPage from './pages/ContactPage';

// Lazy-loaded Portal Pages for Rural Low-Bandwidth Optimization
const PatientDashboard = lazy(() => import('./patient/PatientDashboard'));
const PatientProfilePage = lazy(() => import('./patient/PatientProfilePage'));
const PatientDoctorsPage = lazy(() => import('./patient/PatientDoctorsPage'));
const AppointmentBookingPage = lazy(() => import('./patient/AppointmentBookingPage'));
const UploadReportsPage = lazy(() => import('./patient/UploadReportsPage'));
const MedicalRecordsPage = lazy(() => import('./patient/MedicalRecordsPage'));

const DoctorDashboard = lazy(() => import('./doctor/DoctorDashboard'));
const DoctorProfilePage = lazy(() => import('./doctor/DoctorProfilePage'));
const DoctorPatientsPage = lazy(() => import('./doctor/DoctorPatientsPage'));
const DoctorAppointmentsPage = lazy(() => import('./doctor/DoctorAppointmentsPage'));
const DoctorReportsPage = lazy(() => import('./pages/shared/ManageReportsPage'));
const DoctorConsultationsPage = lazy(() => import('./doctor/DoctorConsultationsPage'));

const AdminDashboard = lazy(() => import('./admin/AdminDashboard'));
const ManagePatientsPage = lazy(() => import('./admin/ManagePatientsPage'));
const ManageDoctorsPage = lazy(() => import('./admin/ManageDoctorsPage'));
const AdminAppointmentsPage = lazy(() => import('./admin/AdminAppointmentsPage'));
const AdminAuditLogsPage = lazy(() => import('./admin/AdminAuditLogsPage'));
const AdminAnalyticsPage = lazy(() => import('./admin/AdminAnalyticsPage'));
const AdminSupportPage = lazy(() => import('./admin/AdminSupportPage'));
const AdminReportsPage = lazy(() => import('./pages/shared/ManageReportsPage'));

const MessagesPage = lazy(() => import('./pages/shared/MessagesPage'));
const NotificationsPage = lazy(() => import('./pages/shared/NotificationsPage'));
const SettingsPage = lazy(() => import('./pages/shared/SettingsPage'));
const VideoConsultationPage = lazy(() => import('./pages/shared/VideoConsultationPage'));

function ProtectedRoute({ allowedRole, children }) {
  const { user, loading, isAuthenticated } = useAuth();
  if (loading) return <LoadingSpinner />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (user.role !== allowedRole) return <Navigate to={`/${user.role}/dashboard`} replace />;
  return children;
}

const PATIENT_NAV = [
  { to: '/patient/dashboard', labelKey: 'navDashboard', icon: LayoutDashboard },
  { to: '/patient/profile', labelKey: 'navMyProfile', icon: User },
  { to: '/patient/doctors', labelKey: 'navDoctors', icon: Search },
  { to: '/patient/appointments', labelKey: 'navAppointments', icon: CalendarCheck },
  { to: '/patient/messages', labelKey: 'navMessages', icon: MessageSquare },
  { to: '/patient/reports', labelKey: 'navMedicalReports', icon: FileText },
  { to: '/patient/records', labelKey: 'navMedicalRecords', icon: ClipboardList },
  { to: '/patient/notifications', labelKey: 'navNotifications', icon: Bell },
  { to: '/patient/settings', labelKey: 'navSettings', icon: Settings },
];

const DOCTOR_NAV = [
  { to: '/doctor/dashboard', labelKey: 'navDashboard', icon: LayoutDashboard },
  { to: '/doctor/profile', labelKey: 'navMyProfile', icon: User },
  { to: '/doctor/patients', labelKey: 'navMyPatients', icon: Users },
  { to: '/doctor/appointments', labelKey: 'navAppointments', icon: CalendarCheck },
  { to: '/doctor/messages', labelKey: 'navMessages', icon: MessageSquare },
  { to: '/doctor/reports', labelKey: 'navDoctorReports', icon: FileUp },
  { to: '/doctor/consultations', labelKey: 'navConsultations', icon: ClipboardList },
  { to: '/doctor/notifications', labelKey: 'navNotifications', icon: Bell },
  { to: '/doctor/settings', labelKey: 'navSettings', icon: Settings },
];

const ADMIN_NAV = [
  { to: '/admin/dashboard', labelKey: 'navDashboard', icon: LayoutDashboard },
  { to: '/admin/patients', labelKey: 'navManagePatients', icon: Users },
  { to: '/admin/doctors', labelKey: 'navManageDoctors', icon: Stethoscope },
  { to: '/admin/verify-doctors', labelKey: 'navVerifyDoctors', icon: BadgeCheck },
  { to: '/admin/appointments', labelKey: 'navAppointments', icon: CalendarCheck },
  { to: '/admin/reports', labelKey: 'navManageReports', icon: FileUp },
  { to: '/admin/audit-logs', labelKey: 'navAudit', icon: ShieldCheck },
  { to: '/admin/support', labelKey: 'navSupport', icon: LifeBuoy },
  { to: '/admin/analytics', labelKey: 'navAnalytics', icon: BarChart3 },
  { to: '/admin/settings', labelKey: 'navSettings', icon: Settings },
];

function PortalPage({ roleKey, navItems, titleKey, fallbackTitle, element }) {
  const { t } = useLanguage();
  const translatedNav = navItems.map((item) => ({
    ...item,
    label: t(item.labelKey),
  }));
  return (
    <PortalLayout roleLabel={t(roleKey)} navItems={translatedNav} title={titleKey ? t(titleKey) : fallbackTitle}>
      <Suspense fallback={<LoadingSpinner />}>{element}</Suspense>
    </PortalLayout>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <OfflineGate>
        <AuthProvider>
          <BrowserRouter>
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<LaunchPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/services" element={<ServicesPage />} />
            <Route path="/doctors" element={<PublicDoctorsPage />} />
            <Route path="/contact" element={<ContactPage />} />

            {/* Patient Portal */}
            <Route
              path="/patient/*"
              element={
                <ProtectedRoute allowedRole="patient">
                  <Routes>
                    <Route path="dashboard" element={<PortalPage roleKey="patientPortal" navItems={PATIENT_NAV} titleKey="navDashboard" element={<PatientDashboard />} />} />
                    <Route path="profile" element={<PortalPage roleKey="patientPortal" navItems={PATIENT_NAV} titleKey="navMyProfile" element={<PatientProfilePage />} />} />
                    <Route path="doctors" element={<PortalPage roleKey="patientPortal" navItems={PATIENT_NAV} titleKey="navDoctors" element={<PatientDoctorsPage />} />} />
                    <Route path="appointments" element={<PortalPage roleKey="patientPortal" navItems={PATIENT_NAV} titleKey="navAppointments" element={<AppointmentBookingPage />} />} />
                    <Route path="video/:appointmentCode" element={<PortalPage roleKey="patientPortal" navItems={PATIENT_NAV} titleKey="videoRoomTitle" element={<VideoConsultationPage />} />} />
                    <Route path="book" element={<Navigate to="/patient/appointments" replace />} />
                    <Route path="messages" element={<PortalPage roleKey="patientPortal" navItems={PATIENT_NAV} titleKey="navMessages" element={<MessagesPage />} />} />
                    <Route path="reports" element={<PortalPage roleKey="patientPortal" navItems={PATIENT_NAV} titleKey="navMedicalReports" element={<UploadReportsPage />} />} />
                    <Route path="records" element={<PortalPage roleKey="patientPortal" navItems={PATIENT_NAV} titleKey="navMedicalRecords" element={<MedicalRecordsPage />} />} />
                    <Route path="notifications" element={<PortalPage roleKey="patientPortal" navItems={PATIENT_NAV} titleKey="navNotifications" element={<NotificationsPage />} />} />
                    <Route path="settings" element={<PortalPage roleKey="patientPortal" navItems={PATIENT_NAV} titleKey="navSettings" element={<SettingsPage />} />} />
                    <Route path="*" element={<Navigate to="dashboard" replace />} />
                  </Routes>
                </ProtectedRoute>
              }
            />

            {/* Doctor Portal */}
            <Route
              path="/doctor/*"
              element={
                <ProtectedRoute allowedRole="doctor">
                  <Routes>
                    <Route path="dashboard" element={<PortalPage roleKey="doctorPortal" navItems={DOCTOR_NAV} titleKey="navDashboard" element={<DoctorDashboard />} />} />
                    <Route path="profile" element={<PortalPage roleKey="doctorPortal" navItems={DOCTOR_NAV} titleKey="navMyProfile" element={<DoctorProfilePage />} />} />
                    <Route path="patients" element={<PortalPage roleKey="doctorPortal" navItems={DOCTOR_NAV} titleKey="navMyPatients" element={<DoctorPatientsPage />} />} />
                    <Route path="appointments" element={<PortalPage roleKey="doctorPortal" navItems={DOCTOR_NAV} titleKey="navAppointments" element={<DoctorAppointmentsPage />} />} />
                    <Route path="video/:appointmentCode" element={<PortalPage roleKey="doctorPortal" navItems={DOCTOR_NAV} titleKey="videoRoomTitle" element={<VideoConsultationPage />} />} />
                    <Route path="messages" element={<PortalPage roleKey="doctorPortal" navItems={DOCTOR_NAV} titleKey="navMessages" element={<MessagesPage />} />} />
                    <Route path="reports" element={<PortalPage roleKey="doctorPortal" navItems={DOCTOR_NAV} titleKey="navDoctorReports" element={<DoctorReportsPage role="doctor" />} />} />
                    <Route path="consultations" element={<PortalPage roleKey="doctorPortal" navItems={DOCTOR_NAV} titleKey="navConsultations" element={<DoctorConsultationsPage />} />} />
                    <Route path="notifications" element={<PortalPage roleKey="doctorPortal" navItems={DOCTOR_NAV} titleKey="navNotifications" element={<NotificationsPage />} />} />
                    <Route path="settings" element={<PortalPage roleKey="doctorPortal" navItems={DOCTOR_NAV} titleKey="navSettings" element={<SettingsPage />} />} />
                    <Route path="*" element={<Navigate to="dashboard" replace />} />
                  </Routes>
                </ProtectedRoute>
              }
            />

            {/* Admin Portal */}
            <Route
              path="/admin/*"
              element={
                <ProtectedRoute allowedRole="admin">
                  <Routes>
                    <Route path="dashboard" element={<PortalPage roleKey="adminPortal" navItems={ADMIN_NAV} titleKey="navDashboard" element={<AdminDashboard />} />} />
                    <Route path="patients" element={<PortalPage roleKey="adminPortal" navItems={ADMIN_NAV} titleKey="navManagePatients" element={<ManagePatientsPage />} />} />
                    <Route path="doctors" element={<PortalPage roleKey="adminPortal" navItems={ADMIN_NAV} titleKey="navManageDoctors" element={<ManageDoctorsPage />} />} />
                    <Route path="verify-doctors" element={<PortalPage roleKey="adminPortal" navItems={ADMIN_NAV} titleKey="navVerifyDoctors" element={<ManageDoctorsPage verifyMode />} />} />
                    <Route path="appointments" element={<PortalPage roleKey="adminPortal" navItems={ADMIN_NAV} titleKey="navAppointments" element={<AdminAppointmentsPage />} />} />
                    <Route path="reports" element={<PortalPage roleKey="adminPortal" navItems={ADMIN_NAV} titleKey="navManageReports" element={<AdminReportsPage role="admin" />} />} />
                    <Route path="audit-logs" element={<PortalPage roleKey="adminPortal" navItems={ADMIN_NAV} titleKey="navAudit" element={<AdminAuditLogsPage />} />} />
                    <Route path="support" element={<PortalPage roleKey="adminPortal" navItems={ADMIN_NAV} titleKey="navSupport" element={<AdminSupportPage />} />} />
                    <Route path="analytics" element={<PortalPage roleKey="adminPortal" navItems={ADMIN_NAV} titleKey="navAnalytics" element={<AdminAnalyticsPage />} />} />
                    <Route path="settings" element={<PortalPage roleKey="adminPortal" navItems={ADMIN_NAV} titleKey="navSettings" element={<SettingsPage />} />} />
                    <Route path="*" element={<Navigate to="dashboard" replace />} />
                  </Routes>
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
      </OfflineGate>
    </LanguageProvider>
  );
}
