import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { AnimatePresence } from "framer-motion";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/hooks/useAuth";
import Index from "./pages/Index.tsx";
import Auth from "./pages/Auth.tsx";
import SitterProfile from "./pages/SitterProfile.tsx";
import ElternProfile from "./pages/ElternProfile.tsx";
import SitterSuche from "./pages/SitterSuche.tsx";
import SitterDetail from "./pages/SitterDetail.tsx";
import Nachrichten from "./pages/Nachrichten.tsx";
import NotFound from "./pages/NotFound.tsx";
import Impressum from "./pages/Impressum.tsx";
import Datenschutz from "./pages/Datenschutz.tsx";
import AGB from "./pages/AGB.tsx";
import Admin from "./pages/Admin.tsx";
import AdminAuditLog from "./pages/AdminAuditLog.tsx";
import AdminBetaCodes from "./pages/AdminBetaCodes.tsx";
import AntragVerhinderungspflege from "./pages/AntragVerhinderungspflege.tsx";
import PensionApplicationView from "./pages/PensionApplicationView.tsx";
import BillingAssistant from "./pages/BillingAssistant.tsx";
import PasswortZuruecksetzen from "./pages/PasswortZuruecksetzen.tsx";
import Dashboard from "./pages/Dashboard.tsx";
import KindDetail from "./pages/KindDetail.tsx";
import Buchungen from "./pages/Buchungen.tsx";
import BookingDetail from "./pages/BookingDetail.tsx";
import Termine from "./pages/Termine.tsx";
import Onboarding from "./pages/Onboarding.tsx";
import WelcomeWizard from "./components/WelcomeWizard.tsx";
import { ProtectedRoute } from "./components/ProtectedRoute";

const queryClient = new QueryClient();

const AnimatedRoutes = () => {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<Index />} />
        <Route path="/auth" element={<Auth />} />
        <Route path="/login" element={<Auth />} />
        <Route path="/registrieren" element={<Auth />} />
        <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/sitter/profil" element={<ProtectedRoute><SitterProfile /></ProtectedRoute>} />
        <Route path="/eltern/profil" element={<ProtectedRoute><ElternProfile /></ProtectedRoute>} />
        <Route path="/suche" element={<ProtectedRoute><SitterSuche /></ProtectedRoute>} />
        <Route path="/fachkraft/:id" element={<SitterDetail />} />
        <Route path="/nachrichten" element={<ProtectedRoute><Nachrichten /></ProtectedRoute>} />
        <Route path="/impressum" element={<Impressum />} />
        <Route path="/datenschutz" element={<Datenschutz />} />
        <Route path="/agb" element={<AGB />} />
        <Route path="/admin" element={<ProtectedRoute><Admin /></ProtectedRoute>} />
        <Route path="/admin/audit-log" element={<ProtectedRoute><AdminAuditLog /></ProtectedRoute>} />
        <Route path="/admin/beta-codes" element={<ProtectedRoute><AdminBetaCodes /></ProtectedRoute>} />
        <Route path="/antrag-verhinderungspflege" element={<AntragVerhinderungspflege />} />
        <Route path="/antrag-rentenversicherung" element={<PensionApplicationView />} />
        <Route path="/abrechnung" element={<ProtectedRoute><BillingAssistant /></ProtectedRoute>} />
        <Route path="/passwort-zuruecksetzen" element={<PasswortZuruecksetzen />} />
        <Route path="/kind/:id" element={<ProtectedRoute><KindDetail /></ProtectedRoute>} />
        <Route path="/buchungen" element={<ProtectedRoute><Buchungen /></ProtectedRoute>} />
        <Route path="/buchungen/:id" element={<ProtectedRoute><BookingDetail /></ProtectedRoute>} />
        <Route path="/termine" element={<ProtectedRoute><Termine /></ProtectedRoute>} />
        <Route path="/onboarding" element={<ProtectedRoute><Onboarding /></ProtectedRoute>} />
        <Route path="/budget-wizard" element={<ProtectedRoute><WelcomeWizard /></ProtectedRoute>} />
        {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </AnimatePresence>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <AnimatedRoutes />
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
