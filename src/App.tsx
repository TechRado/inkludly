import { Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { AnimatePresence, MotionConfig } from "framer-motion";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/hooks/useAuth";
import RouteSkeleton from "@/components/layout/RouteSkeleton";
import { lazyWithRetry as lazy } from "@/lib/lazyWithRetry";
import { ProtectedRoute } from "./components/ProtectedRoute";


// Eager: the two entry points a first-time visitor hits. Loading these
// lazily would only add a spinner to the very first paint.
import Index from "./pages/Index.tsx";
import Auth from "./pages/Auth.tsx";

// Lazy: everything reachable only after navigation. Keeps the heavy PDF
// pages (BillingAssistant, the two Antrag views) and the admin tools out
// of the initial bundle.
const Dashboard = lazy(() => import("./pages/Dashboard.tsx"));
const SitterProfile = lazy(() => import("./pages/SitterProfile.tsx"));
const ElternProfile = lazy(() => import("./pages/ElternProfile.tsx"));
const SitterSuche = lazy(() => import("./pages/SitterSuche.tsx"));
const SitterDetail = lazy(() => import("./pages/SitterDetail.tsx"));
const Nachrichten = lazy(() => import("./pages/Nachrichten.tsx"));
const NotFound = lazy(() => import("./pages/NotFound.tsx"));
const Impressum = lazy(() => import("./pages/Impressum.tsx"));
const Datenschutz = lazy(() => import("./pages/Datenschutz.tsx"));
const AGB = lazy(() => import("./pages/AGB.tsx"));
const Admin = lazy(() => import("./pages/Admin.tsx"));
const AdminAuditLog = lazy(() => import("./pages/AdminAuditLog.tsx"));
const AdminBetaCodes = lazy(() => import("./pages/AdminBetaCodes.tsx"));
const AntragVerhinderungspflege = lazy(() => import("./pages/AntragVerhinderungspflege.tsx"));
const PensionApplicationView = lazy(() => import("./pages/PensionApplicationView.tsx"));
const BillingAssistant = lazy(() => import("./pages/BillingAssistant.tsx"));
const PasswortZuruecksetzen = lazy(() => import("./pages/PasswortZuruecksetzen.tsx"));
const KindDetail = lazy(() => import("./pages/KindDetail.tsx"));
const Buchungen = lazy(() => import("./pages/Buchungen.tsx"));
const BookingDetail = lazy(() => import("./pages/BookingDetail.tsx"));
const Termine = lazy(() => import("./pages/Termine.tsx"));
const Onboarding = lazy(() => import("./pages/Onboarding.tsx"));
const WelcomeWizard = lazy(() => import("./components/WelcomeWizard.tsx"));

const queryClient = new QueryClient();

const AnimatedRoutes = () => {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait">
      <Suspense fallback={<RouteSkeleton />}>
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
      </Suspense>
    </AnimatePresence>
  );
};

const App = () => (
  <MotionConfig reducedMotion="user">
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
  </MotionConfig>
);

export default App;
