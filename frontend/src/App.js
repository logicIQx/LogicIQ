import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { Toaster } from "sonner";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import Layout from "./components/Layout";
import DomainChecker from "./pages/DomainChecker";
import EmailVerifier from "./pages/EmailVerifier";
import PlagiarismChecker from "./pages/PlagiarismChecker";
import SocialScanner from "./pages/SocialScanner";
import EcommerceScanner from "./pages/EcommerceScanner";
import WebsiteSafety from "./pages/WebsiteSafety";
import ScanHistory from "./pages/ScanHistory";
import CryptoChecker from "./pages/CryptoChecker";
import SocialAuthenticity from "./pages/SocialAuthenticity";
import PriceChecker from "./pages/PriceChecker";
import SupplierDirectory from "./pages/SupplierDirectory";
import DarkWebDashboard from "./pages/DarkWebDashboard";
import Settings from "./pages/Settings";
import Watchlist from "./pages/Watchlist";
import ThreatFeed from "./pages/ThreatFeed";
import "./App.css";

const LoadingScreen = () => (
  <div className="min-h-screen flex items-center justify-center" style={{ background: '#02040A' }}>
    <div className="text-center">
      <div className="spinner mx-auto mb-4" style={{ width: 40, height: 40 }} />
      <p className="text-white/50 text-sm">Loading Logic.IQ...</p>
    </div>
  </div>
);

const ProtectedRoute = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" replace />;
  return <Layout>{children}</Layout>;
};

const PublicRoute = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (user) return <Navigate to="/dashboard" replace />;
  return children;
};

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<PublicRoute><Landing /></PublicRoute>} />
      <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
      <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />
      <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
      <Route path="/tools/domain" element={<ProtectedRoute><DomainChecker /></ProtectedRoute>} />
      <Route path="/tools/email" element={<ProtectedRoute><EmailVerifier /></ProtectedRoute>} />
      <Route path="/tools/plagiarism" element={<ProtectedRoute><PlagiarismChecker /></ProtectedRoute>} />
      <Route path="/tools/social" element={<ProtectedRoute><SocialScanner /></ProtectedRoute>} />
      <Route path="/tools/ecommerce" element={<ProtectedRoute><EcommerceScanner /></ProtectedRoute>} />
      <Route path="/tools/safety" element={<ProtectedRoute><WebsiteSafety /></ProtectedRoute>} />
      <Route path="/tools/crypto" element={<ProtectedRoute><CryptoChecker /></ProtectedRoute>} />
      <Route path="/tools/authenticity" element={<ProtectedRoute><SocialAuthenticity /></ProtectedRoute>} />
      <Route path="/tools/price" element={<ProtectedRoute><PriceChecker /></ProtectedRoute>} />
      <Route path="/tools/supplier" element={<ProtectedRoute><SupplierDirectory /></ProtectedRoute>} />
      <Route path="/tools/darkweb" element={<ProtectedRoute><DarkWebDashboard /></ProtectedRoute>} />
      <Route path="/history" element={<ProtectedRoute><ScanHistory /></ProtectedRoute>} />
      <Route path="/watchlist" element={<ProtectedRoute><Watchlist /></ProtectedRoute>} />
      <Route path="/threat-feed" element={<ProtectedRoute><ThreatFeed /></ProtectedRoute>} />
      <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Toaster
          richColors
          position="top-right"
          toastOptions={{
            style: {
              background: 'rgba(9, 9, 11, 0.9)',
              border: '1px solid rgba(255,255,255,0.1)',
              color: '#fff',
              backdropFilter: 'blur(20px)',
            },
          }}
        />
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
