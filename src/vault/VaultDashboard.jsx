import { Routes, Route, Navigate } from 'react-router-dom';
import { VaultLayout } from './VaultLayout';
import { CareerPage } from './pages/CareerPage';
import { RatingsPage } from './pages/RatingsPage';
import { TrendsPage } from './pages/TrendsPage';
import { MatchesPage } from './pages/MatchesPage';
import { WeaponsPage } from './pages/WeaponsPage';
import { BreakdownPage } from './pages/BreakdownPage';
import { LoadoutsPage } from './pages/LoadoutsPage';
import { PurchasesPage } from './pages/PurchasesPage';
import { CollectionPage } from './pages/CollectionPage';
import { SessionsPage } from './pages/SessionsPage';
import { EmailsPage } from './pages/EmailsPage';
import { SupportPage } from './pages/SupportPage';
import { AccountPage } from './pages/AccountPage';
import { VAULT_BASE } from '../constants';

export const VaultDashboard = () => (
  <VaultLayout>
    <Routes>
      <Route index element={<CareerPage />} />
      <Route path="ratings" element={<RatingsPage />} />
      <Route path="trends" element={<TrendsPage />} />
      <Route path="matches" element={<MatchesPage />} />
      <Route path="weapons" element={<WeaponsPage />} />
      <Route path="breakdown" element={<BreakdownPage />} />
      <Route path="loadouts" element={<LoadoutsPage />} />
      <Route path="purchases" element={<PurchasesPage />} />
      <Route path="collection" element={<CollectionPage />} />
      <Route path="sessions" element={<SessionsPage />} />
      <Route path="emails" element={<EmailsPage />} />
      <Route path="support" element={<SupportPage />} />
      <Route path="account" element={<AccountPage />} />
      <Route path="*" element={<Navigate to={VAULT_BASE} replace />} />
    </Routes>
  </VaultLayout>
);
