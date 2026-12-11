import { useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { FirebaseErrorBoundary } from './components/FirebaseErrorBoundary';
import { ToastStack } from './components/ui/Primitives';
import { StorePage } from './pages/StorePage';
import { JoinPage } from './pages/JoinPage';
import { HowToUsePage } from './pages/HowToUsePage';
import { OrderConfirmationPage } from './pages/OrderConfirmationPage';
import { PartnerAuthPage } from './pages/partner/PartnerAuthPage';
import { PartnerShell } from './pages/partner/PartnerShell';
import { PartnerOverview } from './pages/partner/PartnerOverview';
import { PartnerLinkPage } from './pages/partner/PartnerLinkPage';
import { PartnerOrdersPage } from './pages/partner/PartnerOrdersPage';
import { PartnerTeamOrdersPage } from './pages/partner/PartnerTeamOrdersPage';
import { PartnerWalletPage } from './pages/partner/PartnerWalletPage';
import { PartnerTeamPage } from './pages/partner/PartnerTeamPage';
import { PartnerRewardsPage } from './pages/partner/PartnerRewardsPage';
import { PartnerMarketingPage } from './pages/partner/PartnerMarketingPage';
import { PartnerGuidePage } from './pages/partner/PartnerGuidePage';
import { PartnerProfilePage } from './pages/partner/PartnerProfilePage';
import { PartnerGrowthCenterPage } from './pages/partner/PartnerGrowthCenterPage';
import { AdminShell } from './pages/admin/AdminShell';
import { AdminOverview } from './pages/admin/AdminOverview';
import { AdminRecruitmentPage } from './pages/admin/AdminRecruitmentPage';
import { AdminOrdersPage } from './pages/admin/AdminOrdersPage';
import { AdminPartnersPage } from './pages/admin/AdminPartnersPage';
import { AdminCommissionsPage } from './pages/admin/AdminCommissionsPage';
import { AdminWithdrawalsPage } from './pages/admin/AdminWithdrawalsPage';
import { AdminAssetsPage } from './pages/admin/AdminAssetsPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';
import { AdminReportsPage } from './pages/admin/AdminReportsPage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <FirebaseErrorBoundary>
      <HashRouter>
        <AppProvider>
          <ScrollToTop />
          <Routes>
            <Route path="/" element={<Navigate to="/store" replace />} />
            <Route path="/store" element={<StorePage />} />
            <Route path="/store/:ref" element={<StorePage />} />
            <Route path="/join" element={<JoinPage />} />
            <Route path="/join/:invite" element={<JoinPage />} />
            <Route path="/how-to-use" element={<HowToUsePage />} />
            <Route path="/order/:id" element={<OrderConfirmationPage />} />
            <Route path="/partner/login" element={<PartnerAuthPage initialMode="login" />} />
            <Route path="/partner/signup" element={<PartnerAuthPage initialMode="signup" />} />
            <Route path="/partner" element={<PartnerShell />}>
              <Route index element={<PartnerOverview />} />
              <Route path="link" element={<PartnerLinkPage />} />
              <Route path="orders" element={<PartnerOrdersPage />} />
              <Route path="team-orders" element={<PartnerTeamOrdersPage />} />
              <Route path="earnings" element={<PartnerWalletPage />} />
              <Route path="team" element={<PartnerTeamPage />} />
              <Route path="growth" element={<PartnerGrowthCenterPage />} />
              <Route path="rewards" element={<PartnerRewardsPage />} />
              <Route path="marketing" element={<PartnerMarketingPage />} />
              <Route path="guide" element={<PartnerGuidePage />} />
              <Route path="profile" element={<PartnerProfilePage />} />
            </Route>
            <Route path="/admin" element={<AdminShell />}>
              <Route index element={<AdminOverview />} />
              <Route path="recruitment" element={<AdminRecruitmentPage />} />
              <Route path="orders" element={<AdminOrdersPage />} />
              <Route path="partners" element={<AdminPartnersPage />} />
              <Route path="commissions" element={<AdminCommissionsPage />} />
              <Route path="withdrawals" element={<AdminWithdrawalsPage />} />
              <Route path="assets" element={<AdminAssetsPage />} />
              <Route path="settings" element={<AdminSettingsPage />} />
              <Route path="reports" element={<AdminReportsPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/store" replace />} />
          </Routes>
          <ToastStack />
        </AppProvider>
      </HashRouter>
    </FirebaseErrorBoundary>
  );
}
