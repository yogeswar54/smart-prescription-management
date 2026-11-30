import { Routes, Route, Navigate } from 'react-router-dom'

// Public layout & pages
import MainLayout from './layouts/MainLayout.jsx'
import LandingPage from './pages/LandingPage.jsx'
import NotFound from './pages/NotFound.jsx'

// Auth & status pages
import Login from './pages/auth/Login.jsx'
import PatientRegister from './pages/auth/PatientRegister.jsx'
import PharmacyRegister from './pages/auth/PharmacyRegister.jsx'
import DoctorRegister from './pages/auth/DoctorRegister.jsx'
import DoctorLogin from './pages/auth/DoctorLogin.jsx'
import PendingApproval from './pages/auth/PendingApproval.jsx'
import Suspended from './pages/auth/Suspended.jsx'
import Unauthorized from './pages/auth/Unauthorized.jsx'

// Route guards & dashboard layout
import ProtectedRoute from './routes/ProtectedRoute.jsx'
import RoleBasedRoute from './routes/RoleBasedRoute.jsx'
import DashboardLayout from './components/layout/DashboardLayout.jsx'

// Patient role pages
import PatientDashboard from './pages/patient/PatientDashboard.jsx'
import PatientPrescriptions from './pages/patient/PatientPrescriptions.jsx'
import PrescriptionUpload from './pages/patient/PrescriptionUpload.jsx'
import PrescriptionDetail from './pages/patient/PrescriptionDetail.jsx'
import PrescriptionAnalysis from './pages/patient/PrescriptionAnalysis.jsx'
import PrescriptionVerification from './pages/patient/PrescriptionVerification.jsx'
import PrescriptionExplanation from './pages/patient/PrescriptionExplanation.jsx'
import MedicationScheduleOverview from './pages/patient/MedicationScheduleOverview.jsx'
import CreateSchedule from './pages/patient/CreateSchedule.jsx'
import ScheduleConfirmation from './pages/patient/ScheduleConfirmation.jsx'
import ScheduleDetails from './pages/patient/ScheduleDetails.jsx'
import TodaysReminders from './pages/patient/TodaysReminders.jsx'
import PatientHistory from './pages/patient/PatientHistory.jsx'
import PatientOrders from './pages/patient/PatientOrders.jsx'
import PatientVoice from './pages/patient/PatientVoice.jsx'
import PatientGuardian from './pages/patient/PatientGuardian.jsx'
import PatientProfile from './pages/patient/PatientProfile.jsx'
import FindDoctor from './pages/patient/FindDoctor.jsx'
import FindPharmacy from './pages/patient/FindPharmacy.jsx'

// Doctor role pages
import DoctorDashboard from './pages/doctor/DoctorDashboard.jsx'
import DoctorConsultations from './pages/doctor/DoctorConsultations.jsx'
import DoctorPatients from './pages/doctor/DoctorPatients.jsx'
import DoctorPrescriptions from './pages/doctor/DoctorPrescriptions.jsx'
import DoctorAvailability from './pages/doctor/DoctorAvailability.jsx'
import DoctorNotifications from './pages/doctor/DoctorNotifications.jsx'
import DoctorProfile from './pages/doctor/DoctorProfile.jsx'

// Pharmacy role pages
import PharmacyDashboard from './pages/pharmacy/PharmacyDashboard.jsx'
import PharmacyRequests from './pages/pharmacy/PharmacyRequests.jsx'
import PharmacyOrders from './pages/pharmacy/PharmacyOrders.jsx'
import PharmacyAvailability from './pages/pharmacy/PharmacyAvailability.jsx'
import PharmacyDelivery from './pages/pharmacy/PharmacyDelivery.jsx'
import PharmacyProfile from './pages/pharmacy/PharmacyProfile.jsx'

// Admin role pages
import AdminDashboard from './pages/admin/AdminDashboard.jsx'
import AdminUsers from './pages/admin/AdminUsers.jsx'
import AdminPatients from './pages/admin/AdminPatients.jsx'
import AdminDoctors from './pages/admin/AdminDoctors.jsx'
import AdminPharmacies from './pages/admin/AdminPharmacies.jsx'
import AdminOrders from './pages/admin/AdminOrders.jsx'
import AdminIssues from './pages/admin/AdminIssues.jsx'
import AdminAnalytics from './pages/admin/AdminAnalytics.jsx'
import AdminProfile from './pages/admin/AdminProfile.jsx'

function App() {
  return (
    <Routes>
      {/* Public Pages with Standard MainLayout */}
      <Route element={<MainLayout />}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/auth/login" element={<Login />} />
        <Route path="/auth/login/doctor" element={<DoctorLogin />} />
        <Route path="/auth/register/patient" element={<PatientRegister />} />
        <Route path="/auth/register/pharmacy" element={<PharmacyRegister />} />
        <Route path="/auth/register/doctor" element={<DoctorRegister />} />
        <Route path="/auth/pending-approval" element={<PendingApproval />} />
        <Route path="/auth/suspended" element={<Suspended />} />
        <Route path="/auth/unauthorized" element={<Unauthorized />} />
        <Route path="/unauthorized" element={<Navigate to="/auth/unauthorized" replace />} />
        <Route path="/login" element={<Navigate to="/auth/login" replace />} />
        <Route path="*" element={<NotFound />} />
      </Route>

      {/* PATIENT ROLE ROUTES (Protected + Role Guarded + Dashboard Layout) */}
      <Route
        path="/patient"
        element={
          <ProtectedRoute>
            <RoleBasedRoute allowedRoles={['PATIENT']}>
              <DashboardLayout />
            </RoleBasedRoute>
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/patient/dashboard" replace />} />
        <Route path="dashboard" element={<PatientDashboard />} />
        <Route path="prescriptions" element={<PatientPrescriptions />} />
        <Route path="prescriptions/upload" element={<PrescriptionUpload />} />
        <Route path="prescriptions/:id" element={<PrescriptionDetail />} />
        <Route path="prescriptions/:id/analysis" element={<PrescriptionAnalysis />} />
        <Route path="prescriptions/:id/verify" element={<PrescriptionVerification />} />
        <Route path="prescriptions/:id/explanation" element={<PrescriptionExplanation />} />
        <Route path="medication-schedule" element={<MedicationScheduleOverview />} />
        <Route path="medication-schedule/create/:prescriptionId" element={<CreateSchedule />} />
        <Route path="medication-schedule/:id/confirm" element={<ScheduleConfirmation />} />
        <Route path="medication-schedule/:id" element={<ScheduleDetails />} />
        <Route path="medication-reminders" element={<TodaysReminders />} />
        <Route path="medications" element={<Navigate to="/patient/medication-schedule" replace />} />
        <Route path="history" element={<PatientHistory />} />
        <Route path="orders" element={<PatientOrders />} />
        <Route path="pharmacies" element={<FindPharmacy />} />
        <Route path="voice-assistant" element={<PatientVoice />} />
        <Route path="voice" element={<Navigate to="/patient/voice-assistant" replace />} />
        <Route path="guardian" element={<PatientGuardian />} />
        <Route path="doctors" element={<FindDoctor />} />
        <Route path="profile" element={<PatientProfile />} />
      </Route>

      {/* DOCTOR ROLE ROUTES (Protected + Role Guarded + Dashboard Layout) */}
      <Route
        path="/doctor"
        element={
          <ProtectedRoute>
            <RoleBasedRoute allowedRoles={['DOCTOR']}>
              <DashboardLayout />
            </RoleBasedRoute>
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/doctor/dashboard" replace />} />
        <Route path="dashboard" element={<DoctorDashboard />} />
        <Route path="consultations" element={<DoctorConsultations />} />
        <Route path="patients" element={<DoctorPatients />} />
        <Route path="prescriptions" element={<DoctorPrescriptions />} />
        <Route path="history" element={<DoctorConsultations historyOnly />} />
        <Route path="availability" element={<DoctorAvailability />} />
        <Route path="notifications" element={<DoctorNotifications />} />
        <Route path="profile" element={<DoctorProfile />} />
      </Route>

      {/* PHARMACY ROLE ROUTES (Protected + Role Guarded + Dashboard Layout) */}
      <Route
        path="/pharmacy"
        element={
          <ProtectedRoute>
            <RoleBasedRoute allowedRoles={['PHARMACY']}>
              <DashboardLayout />
            </RoleBasedRoute>
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/pharmacy/dashboard" replace />} />
        <Route path="dashboard" element={<PharmacyDashboard />} />
        <Route path="requests" element={<PharmacyRequests />} />
        <Route path="orders" element={<PharmacyOrders />} />
        <Route path="availability" element={<PharmacyAvailability />} />
        <Route path="delivery" element={<PharmacyDelivery />} />
        <Route path="profile" element={<PharmacyProfile />} />
      </Route>

      {/* ADMIN ROLE ROUTES (Protected + Role Guarded + Dashboard Layout) */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute>
            <RoleBasedRoute allowedRoles={['ADMIN']}>
              <DashboardLayout />
            </RoleBasedRoute>
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="dashboard" element={<AdminDashboard />} />
        <Route path="users" element={<AdminUsers />} />
        <Route path="patients" element={<AdminPatients />} />
        <Route path="doctors" element={<AdminDoctors />} />
        <Route path="pharmacies" element={<AdminPharmacies />} />
        <Route path="orders" element={<AdminOrders />} />
        <Route path="issues" element={<AdminIssues />} />
        <Route path="analytics" element={<AdminAnalytics />} />
        <Route path="profile" element={<AdminProfile />} />
      </Route>
    </Routes>
  )
}

export default App
