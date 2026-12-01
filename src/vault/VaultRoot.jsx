import { Navigate, useLocation } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { VaultDataProvider } from './context/VaultDataProvider';
import { useVaultData } from './context/VaultDataContext';
import { VaultLanding } from './VaultLanding';
import { BetaBanner } from './components/BetaBanner';
import { VAULT_BASE, VAULT_OG_IMAGE, VAULT_OG_IMAGE_ALT } from '../constants';

// Gate: until an export is parsed, every vault path shows the upload landing
const VaultInner = () => {
  const { hasData, Dashboard } = useVaultData();
  const location = useLocation();
  if (!hasData) {
    const onBase = location.pathname === VAULT_BASE || location.pathname === `${VAULT_BASE}/`;
    return onBase ? <VaultLanding /> : <Navigate to={VAULT_BASE} replace />;
  }
  return <Dashboard />;
};

// Self-contained: renders NONE of the leaderboard app, makes no network calls except the Collection page's item pictures
// Per-page SEO/robots is set deeper: the landing page (VaultLanding) is indexable with full meta; the data sub-pages (VaultLayout) are noindex
const VaultRoot = () => {
  return (
    <VaultDataProvider>
      <Helmet>
        <title>Your Data Vault · OG Club</title>
        <meta property="og:image" content={VAULT_OG_IMAGE} />
        <meta property="og:image:alt" content={VAULT_OG_IMAGE_ALT} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:image" content={VAULT_OG_IMAGE} />
      </Helmet>
      <VaultInner />
      <BetaBanner />
    </VaultDataProvider>
  );
};

export default VaultRoot;
