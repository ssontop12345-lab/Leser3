import { useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import {
  clearPendingSupervisorInviteIntent,
  getValidPendingSupervisorInviteIntent,
  resolveSafePostInviteRedirect,
} from './utils/supervisorInviteFlow';
import { FirebaseErrorBoundary } from './components/FirebaseErrorBoundary';
import { ToastStack } from './components/ui/Primitives';
import { StorePage } from './pages/StorePage';
import { JoinPage } from './pages/JoinPage';
import { RecruitPage } from './pages/RecruitPage';
import { HowToUsePage } from './pages/HowToUsePage';
import { OrderConfirmationPage } from './pages/OrderConfirmationPage';
import { PartnerAuthPage } from './pages/partner/PartnerAuthPage';
import { PartnerShell } from './pages/partner/PartnerShell';
import { PartnerOverview } from './pages/partner/PartnerOverview';
import { PartnerSuccessCenterPage } from './pages/partner/PartnerSuccessCenterPage';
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
import { PartnerAssistantPage } from './pages/partner/PartnerAssistantPage';
import { SupervisorShell } from './pages/supervisor/SupervisorShell';
import { SupervisorOverview } from './pages/supervisor/SupervisorOverview';
import { SupervisorLinkPage } from './pages/supervisor/SupervisorLinkPage';
import { SupervisorLandingPage } from './pages/supervisor/SupervisorLandingPage';
import { SupervisorTeamPage } from './pages/supervisor/SupervisorTeamPage';
import { SupervisorFunnelPage } from './pages/supervisor/SupervisorFunnelPage';
import { SupervisorTeamOrdersPage } from './pages/supervisor/SupervisorTeamOrdersPage';
import { SupervisorWalletPage } from './pages/supervisor/SupervisorWalletPage';
import { SupervisorLibraryPage } from './pages/supervisor/SupervisorLibraryPage';
import { SupervisorGuidePage } from './pages/supervisor/SupervisorGuidePage';
import { SupervisorTrainingPage } from './pages/supervisor/SupervisorTrainingPage';
import { SupervisorInvitePage } from './pages/SupervisorInvitePage';
import { AdminShell } from './pages/admin/AdminShell';
import { AdminOverview } from './pages/admin/AdminOverview';
import { AdminRecruitmentPage } from './pages/admin/AdminRecruitmentPage';
import { AdminSupervisorsPage } from './pages/admin/AdminSupervisorsPage';
import { AdminOrdersPage } from './pages/admin/AdminOrdersPage';
import { AdminPartnersPage } from './pages/admin/AdminPartnersPage';
import { AdminCommissionsPage } from './pages/admin/AdminCommissionsPage';
import { AdminWithdrawalsPage } from './pages/admin/AdminWithdrawalsPage';
import { AdminAssetsPage } from './pages/admin/AdminAssetsPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';
import { AdminReportsPage } from './pages/admin/AdminReportsPage';
import { AdminReviewsPage } from './pages/admin/AdminReviewsPage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
}

function SupervisorInviteRedirectRecovery() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { authReady, firebaseUser, partnerLoading, supervisorLoading, supervisorAccount } = useApp();

  useEffect(() => {
    if (!authReady || partnerLoading || supervisorLoading || !firebaseUser) return;
    const intent = getValidPendingSupervisorInviteIntent();
    if (!intent || !intent.redirectPending) return;

    if (supervisorAccount) {
      clearPendingSupervisorInviteIntent();
      if (!pathname.startsWith('/supervisor')) {
        navigate(resolveSafePostInviteRedirect('/supervisor'), { replace: true });
      }
      return;
    }

    const expectedInvitePath = `/supervisor-invite/${encodeURIComponent(intent.token)}`;
    if (pathname !== expectedInvitePath && pathname !== `/supervisor-invite/${intent.token}`) {
      navigate(expectedInvitePath, { replace: true });
    }
  }, [authReady, partnerLoading, supervisorLoading, firebaseUser, supervisorAccount, pathname, navigate]);

  return null;
}

export default function App() {
  return (
    <FirebaseErrorBoundary>
      <HashRouter>
        <AppProvider>
          <ScrollToTop />
          <SupervisorInviteRedirectRecovery />
          <Routes>
            <Route path="/" element={<Navigate to="/store" replace />} />
            <Route path="/store" element={<StorePage />} />
            <Route path="/store/:ref" element={<StorePage />} />
            <Route path="/join" element={<JoinPage />} />
            <Route path="/join/:invite" element={<JoinPage />} />
            <Route path="/recruit" element={<RecruitPage />} />
            <Route path="/recruit/:code" element={<RecruitPage />} />
            <Route path="/supervisor-invite/:token" element={<SupervisorInvitePage />} />
            <Route path="/how-to-use" element={<HowToUsePage />} />
            <Route path="/order/:id" element={<OrderConfirmationPage />} />
            <Route path="/partner/login" element={<PartnerAuthPage initialMode="login" />} />
            <Route path="/partner/signup" element={<PartnerAuthPage initialMode="signup" />} />
            <Route path="/partner" element={<PartnerShell />}>
              <Route index element={<PartnerOverview />} />
              <Route path="success" element={<PartnerSuccessCenterPage />} />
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
              <Route path="assistant" element={<PartnerAssistantPage />} />
            </Route>
            <Route path="/supervisor" element={<SupervisorShell />}>
              <Route index element={<SupervisorOverview />} />
              <Route path="link" element={<SupervisorLinkPage />} />
              <Route path="landing" element={<SupervisorLandingPage />} />
              <Route path="team" element={<SupervisorTeamPage />} />
              <Route path="funnel" element={<SupervisorFunnelPage />} />
              <Route path="orders" element={<SupervisorTeamOrdersPage />} />
              <Route path="wallet" element={<SupervisorWalletPage />} />
              <Route path="library" element={<SupervisorLibraryPage />} />
              <Route path="training" element={<SupervisorTrainingPage />} />
              <Route path="guide" element={<SupervisorGuidePage />} />
            </Route>
            <Route path="/admin" element={<AdminShell />}>
              <Route index element={<AdminOverview />} />
              <Route path="recruitment" element={<AdminRecruitmentPage />} />
              <Route path="supervisors" element={<AdminSupervisorsPage />} />
              <Route path="orders" element={<AdminOrdersPage />} />
              <Route path="partners" element={<AdminPartnersPage />} />
              <Route path="commissions" element={<AdminCommissionsPage />} />
              <Route path="withdrawals" element={<AdminWithdrawalsPage />} />
              <Route path="assets" element={<AdminAssetsPage />} />
              <Route path="settings" element={<AdminSettingsPage />} />
              <Route path="reports" element={<AdminReportsPage />} />
              <Route path="reviews" element={<AdminReviewsPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/store" replace />} />
          </Routes>
          <ToastStack />
        </AppProvider>
      </HashRouter>
    </FirebaseErrorBoundary>
  );
}
