import { useEffect } from 'react';
import { Routes, Route, useLocation, Navigate } from 'react-router-dom';
import TopBar from './components/TopBar';
import AdPopup from './components/AdPopup';
import Header from './components/Header';
import Footer from './components/Footer';
import Home from './pages/Home';
import PortalLogin from './pages/PortalLogin';
import ContactUs from './pages/ContactUs';
import LinkedInCallback from './pages/LinkedInCallback';
import TermsConditions from './pages/TermsConditions';
import PrivacyPolicy from './pages/PrivacyPolicy';
import AboutUs from './pages/AboutUs';
import Blog from './pages/Blog';
import DoctorRegistration from './pages/DoctorRegistration';
import HospitalRegistration from './pages/HospitalRegistration';
import HRRegistration from './pages/HRRegistration';
import PartnerRegistration from './pages/PartnerRegistration';
import AdminLogin from './pages/AdminLogin';
import AdminDashboard from './pages/AdminDashboard';
import AdminServiceSubmissions from './pages/AdminServiceSubmissions';
import AdminLeads from './pages/AdminLeads';
import HRExtractor from './pages/HRExtractor';
import AdminBlogs from './pages/AdminBlogs';
import Services from './pages/Services';
import ServicesDirectory from './pages/ServicesDirectory';
import Samples from './pages/Samples';
import FindDoctor from './pages/FindDoctor';
import VideoConsultation from './pages/VideoConsultation';
import DeveloperPage from './pages/DeveloperPage';
import RegistrationSuccess from './pages/RegistrationSuccess';
import ResetPassword from './pages/ResetPassword';
import VerifyCard from './pages/VerifyCard';
import HospitalServices from './pages/HospitalServices';
import DevershRegistration from './pages/DevershRegistration';
import { MyDevershProfile, BrowseDeversh, DevershConnections, DevershMessages, DevershVideoCalls, DevershCall, IncomingDevershCall } from './pages/DevershPages';
import DevershErrorBoundary from './components/DevershErrorBoundary';
import MatrimonyToast from './components/MatrimonyToast';
import SideChat from './components/SideChat';
import { AuthProvider, useAuth } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';

function AppContent() {
  const location = useLocation();
  const { user } = useAuth();

  const isDevershPage = location.pathname.startsWith('/portal/deversh/');
  const isDevershCall = location.pathname.includes('/call/');
  const isAuthPage = location.pathname.startsWith('/portal/') && !isDevershPage;
  const isAdminPage = location.pathname.startsWith('/admin');
  const isConsultPage = location.pathname.startsWith('/consultation/');
  const isResetPage = location.pathname === '/reset-password';
  const isVerifyPage = location.pathname.startsWith('/verify/');

  const isCleanPage = isAuthPage || isAdminPage || isConsultPage || isResetPage || isVerifyPage || isDevershCall;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);


  return (
    <div className="app">
      {/* 10-Second Popup Ad */}
      {!isAdminPage && !isConsultPage && !isVerifyPage && !isAuthPage && !isResetPage && <AdPopup />}
      {!isCleanPage && <TopBar />}
      {!isCleanPage && <Header />}
      {!isCleanPage && <SideChat />}
      <MatrimonyToast />
      {user && <IncomingDevershCall />}
      <Routes>
        <Route path="/portal/:type" element={<PortalLogin />} />
        <Route path="/portal/doctor/register" element={<DoctorRegistration />} />
        <Route path="/portal/hospital/register" element={<HospitalRegistration />} />
        <Route path="/portal/hr/register" element={<HRRegistration />} />
        <Route path="/portal/hrm-partner/register" element={<PartnerRegistration />} />
        <Route path="/portal/deversh/register" element={<ProtectedRoute><DevershErrorBoundary><DevershRegistration /></DevershErrorBoundary></ProtectedRoute>} />
        <Route path="/portal/deversh/me" element={<ProtectedRoute><DevershErrorBoundary><MyDevershProfile /></DevershErrorBoundary></ProtectedRoute>} />
        <Route path="/portal/deversh/browse" element={<ProtectedRoute><DevershErrorBoundary><BrowseDeversh /></DevershErrorBoundary></ProtectedRoute>} />
        <Route path="/portal/deversh/connections" element={<ProtectedRoute><DevershErrorBoundary><DevershConnections /></DevershErrorBoundary></ProtectedRoute>} />
        <Route path="/portal/deversh/messages" element={<ProtectedRoute><DevershErrorBoundary><DevershMessages /></DevershErrorBoundary></ProtectedRoute>} />
        <Route path="/portal/deversh/calls" element={<ProtectedRoute><DevershErrorBoundary><DevershVideoCalls /></DevershErrorBoundary></ProtectedRoute>} />
        <Route path="/portal/deversh/call/:callId" element={<ProtectedRoute><DevershErrorBoundary><DevershCall /></DevershErrorBoundary></ProtectedRoute>} />
        <Route path="/portal/linkedin-callback" element={<LinkedInCallback />} />
        <Route path="/" element={<ProtectedRoute><Home /></ProtectedRoute>} />
        <Route path="/contact" element={<ProtectedRoute><ContactUs /></ProtectedRoute>} />
        <Route path="/terms" element={<TermsConditions />} />
        <Route path="/privacy" element={<PrivacyPolicy />} />
        <Route path="/about" element={<AboutUs />} />
        <Route path="/developers" element={<DeveloperPage />} />
        <Route path="/registration-success" element={<ProtectedRoute><RegistrationSuccess /></ProtectedRoute>} />
        <Route path="/blog" element={<ProtectedRoute><Blog /></ProtectedRoute>} />
        <Route path="/services" element={<ProtectedRoute><Services /></ProtectedRoute>} />
        <Route path="/services/directory" element={<ProtectedRoute><ServicesDirectory /></ProtectedRoute>} />
        <Route path="/hospital-services" element={<HospitalServices />} />
        <Route path="/samples" element={<ProtectedRoute><Samples /></ProtectedRoute>} />
        <Route path="/find-doctor" element={<ProtectedRoute><FindDoctor /></ProtectedRoute>} />
        <Route path="/verify/:idNo" element={<VerifyCard />} />
        <Route path="/admin/services" element={<AdminServiceSubmissions />} />
        <Route path="/admin" element={<Navigate to="/admin/login" replace />} />
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin/mou" element={<AdminDashboard />} />
        <Route path="/admin/mou/:portalType" element={<AdminDashboard />} />
        <Route path="/admin/dashboard" element={<AdminDashboard />} />
        <Route path="/admin/matrimony/video-credits" element={<AdminDashboard />} />
        <Route path="/admin/leads" element={<AdminLeads />} />
        <Route path="/admin/blogs" element={<AdminBlogs />} />
        <Route path="/hr-extractor" element={<ProtectedRoute><HRExtractor /></ProtectedRoute>} />
        <Route path="/consultation/:roomId" element={<ProtectedRoute><VideoConsultation /></ProtectedRoute>} />
        <Route path="/reset-password" element={<ResetPassword />} />
      </Routes>
      {!isCleanPage && <Footer />}
    </div>
  );
}

function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App;
