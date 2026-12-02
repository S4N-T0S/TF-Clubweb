import { useParams, useNavigate, Outlet, useLocation, useSearchParams } from 'react-router-dom';
import { useState, useEffect, useCallback, useMemo, useRef, Suspense } from 'react';
import { createPortal } from 'react-dom';
import { useLeaderboard } from './hooks/useLeaderboard';
import { useVersionCheck } from './hooks/useVersionCheck';
import { ClubsView } from './components/views/ClubsView';
import { GlobalView } from './components/views/GlobalView';
import { HubView } from './components/views/HubView';
import { ErrorDisplay } from './components/ErrorDisplay';
import { LoadingDisplay } from './components/LoadingDisplay';
import { AppNavBar } from './components/navigation/AppNavBar';
import { MobileTabBar } from './components/navigation/MobileTabBar';
import { Footer } from './components/Footer';
import { safeParseUsernameFromUrl, formatUsernameForUrl, parseMultipleUsernamesFromUrl, formatMultipleUsernamesForUrl } from './utils/urlHandler';
import { useMobileDetect } from './hooks/useMobileDetect';
import SearchModal from './components/modals/SearchModal';
import MembersModal from './components/modals/MembersModal';
import { UpdateModal } from './components/modals/UpdateModal';
import { ToastStack } from './components/ToastStack';
import { useToasts } from './hooks/useToasts';
import { getStoredTab, setStoredTab, getStoredEventsLastSeenTs, setStoredEventsLastSeenTs, cleanupDeprecatedCache } from './services/localStorageManager';
import { fetchRecentEvents } from './services/ev-api';
import { ModalProvider } from './context/ModalProvider';
import { SEASONS, currentSeasonKey } from './services/historicalDataService';
import { cleanupExpiredCacheItems } from './services/idbCache';
import { SEOHead } from './components/SEOHead';
import { LazyBoundary } from './components/LazyBoundary';

// Shared loading overlay shown while a lazy modal chunk downloads.
const MODAL_FALLBACK = (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
    <LoadingDisplay variant="component" />
  </div>
);

const VIEW_ROUTES = { hub: '/', global: '/leaderboard', clubs: '/clubs', events: '/events', spray: '/spray-patterns' };

const ModalPortal = ({ children }) => {
  return createPortal(children, document.body);
};

const App = () => {
  const isMobile = useMobileDetect() || false;
  const navigate = useNavigate();
  const location = useLocation();
  const { graph, season: seasonIdFromUrl, history, weapon: weaponSlug } = useParams();
  
  // Check for frontend updates every 5 minutes
  const updateAvailable = useVersionCheck(5 * 60 * 1000);

  // --> Global View State
  const [view, setView] = useState(() => {
    const path = location.pathname;
    if (path.startsWith('/leaderboard')) return 'global';
    if (path.startsWith('/clubs')) return 'clubs';
    if (path.startsWith('/hub')) return 'hub';
    if (path.startsWith('/spray-patterns')) return 'spray';
    if (path.startsWith('/events')) return 'events';
    return getStoredTab();
  });

  // --> Derived Modal Data

  // Graph Data
  const { main: graphEmbarkId, compare: graphCompareIds } = useMemo(() =>
    graph ? parseMultipleUsernamesFromUrl(graph) : { main: null, compare: [] },
    [graph]);

  const graphSeasonId = useMemo(() => {
    if (!seasonIdFromUrl) return SEASONS[currentSeasonKey]?.id;
    return parseInt(seasonIdFromUrl, 10) || SEASONS[currentSeasonKey]?.id;
  }, [seasonIdFromUrl]);

  // Search Data
  const initialSearchQuery = history ? safeParseUsernameFromUrl(history) : '';

  // --> Stacked Modal Logic

  const isOverlayModalPath = location.pathname.startsWith('/graph') || location.pathname.startsWith('/history');
  // The view/modal a stacked overlay (graph/history) was opened on top of.
  // Carried in history state so browser Back/Forward restore it correctly.
  const background = location.state?.background || '';

  // Memoize these states to prevent unnecessary re-calculations
  const modalStates = useMemo(() => ({
    isMembersOpen: location.pathname.startsWith('/members') || (isOverlayModalPath && background.startsWith('/members')),
    isGraphOpen: !!graph && !!graphEmbarkId,
    isSearchOpen: location.pathname.startsWith('/history') || (isOverlayModalPath && background.startsWith('/history')),
    isInfoOpen: location.pathname.startsWith('/info')
  }), [location.pathname, isOverlayModalPath, background, graph, graphEmbarkId]);

  const { isMembersOpen, isGraphOpen, isSearchOpen, isInfoOpen } = modalStates;

  // --> Modal Keys
  // - New Key = Hard Reset
  // - Same Key = Persist
  const [modalKeys, setModalKeys] = useState({
    graph: 0,
    search: 0,
    members: 0,
    info: 0
  });

  // --> Data Loading
  const autoRefresh = true;
  const currentSeason = currentSeasonKey;
  const [showFavourites, setShowFavourites] = useState(false);

  // URL-synced season (?season=S8, ?season=ALL). Absent / invalid -> current.
  // Writing `currentSeason` deletes the param so clean URLs stay clean.
  // Frozen when off /leaderboard (e.g. modal overlay at /events) so the
  // background leaderboard doesn't reset to current season while obscured.
  const [searchParams, setSearchParams] = useSearchParams();
  const isOnLeaderboard = location.pathname.startsWith('/leaderboard');
  const frozenSeasonRef = useRef(currentSeason);
  const selectedSeasonLive = useMemo(() => {
    const s = searchParams.get('season');
    if (!s) return currentSeason;
    if (s === 'ALL') return 'ALL';
    return SEASONS[s] ? s : currentSeason;
  }, [searchParams, currentSeason]);
  if (isOnLeaderboard) frozenSeasonRef.current = selectedSeasonLive;
  const selectedSeason = isOnLeaderboard ? selectedSeasonLive : frozenSeasonRef.current;
  const setSelectedSeason = useCallback((next, { resetPage = false } = {}) => {
    setSearchParams(prev => {
      const n = new URLSearchParams(prev);
      if (!next || next === currentSeason) n.delete('season');
      else n.set('season', next);
      if (resetPage) n.delete('page');
      return n;
    }, { replace: true });
  }, [setSearchParams, currentSeason]);

  // Toast store. Stacks by default; useLeaderboard claims the keyed 'leaderboard' slot.
  const { toasts, pushToast, dismissToast } = useToasts();

  const {
    topClubs,
    globalLeaderboard,
    currentRubyCutoff,
    loading,
    error,
    refreshData,
    lastUpdated
  } = useLeaderboard(autoRefresh, pushToast, dismissToast);

  // "New events" dot on the nav's Events tab. True when the freshness probe
  // found events newer than the stored last-seen timestamp.
  const [hasNewEvents, setHasNewEvents] = useState(false);
  const landedOnEventsRef = useRef(location.pathname.startsWith('/events'));

  // --> Effects

  // Run cache cleanup on initial application load
  useEffect(() => {
    cleanupDeprecatedCache();
    cleanupExpiredCacheItems();
  }, []);

  // Root is the hub; a first landing there goes to the last-used tab.
  const landingRedirectRef = useRef(undefined);
  useEffect(() => {
    const path = location.pathname;
    if (landingRedirectRef.current === undefined) {
      landingRedirectRef.current = path === '/' ? VIEW_ROUTES[getStoredTab()] : null;
    }
    if (path === '/') {
      const target = landingRedirectRef.current;
      if (target && target !== '/') navigate(target, { replace: true });
      else setView('hub');
      return;
    }
    landingRedirectRef.current = null;
    // Sync 'view' state with current URL
    if (path.startsWith('/hub')) navigate('/', { replace: true });
    else if (path.startsWith('/leaderboard')) setView('global');
    else if (path.startsWith('/clubs')) setView('clubs');
    else if (path.startsWith('/spray-patterns')) setView('spray');
    else if (path.startsWith('/events')) setView('events');
    // Note: Modals (like /graph) do not change the background view
  }, [location.pathname, navigate]);

  // Update localstorage whenever view changes
  useEffect(() => {
    if (['hub', 'clubs', 'global', 'events'].includes(view)) {
      setStoredTab(view);
    }
  }, [view]);

  // Reset favourites view when leaving the leaderboard. Season is URL-driven
  // so no manual reset needed — navigating to /clubs via <Link> drops the query.
  useEffect(() => {
    if (view !== 'global') {
      setShowFavourites(false);
    }
  }, [view]);

  // One-shot events freshness probe, deferred so it never competes with the
  // initial leaderboard fetch. Reuses ev-api's IndexedDB cache, so it costs at
  // most one request per session; skipped entirely when the session lands on
  // /events (the view's own fetch covers it and the visit marks it seen).
  useEffect(() => {
    if (loading || landedOnEventsRef.current) return;
    const timer = setTimeout(async () => {
      try {
        const res = await fetchRecentEvents(false, currentSeasonKey);
        const maxTs = res.data.reduce((max, e) => Math.max(max, (e.endTimestamp || e.startTimestamp)?.getTime() || 0), 0);
        // Read the stored timestamp AFTER the fetch so a mark-seen that landed
        // while the probe was in flight wins the race.
        if (maxTs > getStoredEventsLastSeenTs()) setHasNewEvents(true);
      } catch { /* offline or API down: just no dot */ }
    }, 4000);
    return () => clearTimeout(timer);
  }, [loading]);

  // Visiting the events view marks everything currently known as seen.
  useEffect(() => {
    if (view === 'events' && !loading) {
      setStoredEventsLastSeenTs(Date.now());
      setHasNewEvents(false);
    }
  }, [view, loading]);

  // --> Handlers

  const showToast = useCallback((toastOptions) => {
    pushToast(toastOptions);
  }, [pushToast]);

  const openModal = useCallback((newPath) => {
    // Push a browser history entry so Back/Forward work. Remember the current
    // location (path + search) as the background, so stacked overlays (e.g. a graph
    // opened from the events modal) keep what's underneath, and closing returns there
    // (restoring ?page=N etc.). Forward then reopens the modal.
    navigate(newPath, { state: { background: location.pathname + location.search } });
  }, [location.pathname, location.search, navigate]);

  const closeModal = useCallback(() => {
    // Go back to the background, which is the previous history entry — so the URL,
    // scroll and state restore naturally and the modal lands in Forward (browser Back
    // and a Forward-reopen both behave as users expect). Without a background (deep
    // link, or a manual URL edit that reloaded the page) there may be unrelated/stale
    // entries behind us, so jump straight home instead of walking back through them.
    if (location.state?.background) navigate(-1);
    else navigate(VIEW_ROUTES[view] || '/', { replace: true });
  }, [navigate, location.state, view]);

  const closeAllModals = useCallback(() => {
    navigate(VIEW_ROUTES[view] || '/', { replace: true });
  }, [navigate, view]);

  const handleClubClick = useCallback((clubTag, seasonKey = null) => {
    seasonKey = seasonKey || currentSeason;
    // Close all modals and reset history before changing view.
    // Build the full /leaderboard URL (search + optional season) in one go so
    // the destination is shareable and only one history entry is written.
    closeAllModals();
    const params = new URLSearchParams();
    params.set('search', `[${clubTag}]`);
    if (seasonKey && seasonKey !== currentSeason) params.set('season', seasonKey);
    navigate(`/leaderboard?${params.toString()}`, { replace: true });

    const message = /\d/.test(seasonKey)
      ? `Searching in Season ${seasonKey.slice(1)}.`
      : `Searching in ${seasonKey}.`;

    showToast({
      title: `Club Search: ${clubTag}`,
      message: message,
      type: 'info',
      duration: 3500
    });
  }, [closeAllModals, currentSeason, showToast, navigate]);

  // --> Modal Open Handlers with Key Logic

  // Helper to generate a new key for a modal ONLY if we are opening it fresh.
  const refreshKey = useCallback((modalName) => {
    setModalKeys(prev => ({ ...prev, [modalName]: Date.now() }));
  }, []);

  const handleInfoModalOpen = useCallback(() => {
    refreshKey('info');
    openModal('/info');
  }, [openModal, refreshKey]);

  const handleMembersModalOpen = useCallback(() => {
    refreshKey('members');
    openModal('/members');
  }, [openModal, refreshKey]);

  const handleSearchModalOpen = useCallback((initialSearch = '') => {
    // Only refresh key if we aren't ALREADY in the search modal.
    // This keeps the modal alive if the user is just updating the query via URL.
    if (!location.pathname.startsWith('/history')) {
      refreshKey('search');
    }
    const path = `/history${initialSearch ? `/${formatUsernameForUrl(initialSearch)}` : ''}`;
    // If the search modal is already open with the same search term, do nothing to prevent unnecessary navigation.
    if (location.pathname.startsWith('/history') && history === formatUsernameForUrl(initialSearch)) return;
    openModal(path);
  }, [openModal, location.pathname, history, refreshKey]);

  const handleSearchSubmit = useCallback((query) => {
    // Replace (not push) so re-searching inside the modal doesn't spam history, but
    // keep the existing state so `background` survives — otherwise closing after a
    // re-search would drop you on the home page instead of the view you came from.
    navigate(`/history/${query}`, { replace: true, state: location.state });
  }, [navigate, location.state]);

  const handleGraphModalOpen = useCallback((embarkId, compareIds = [], seasonKey = null) => {
    // If no seasonKey is provided, default to the current season.
    const effectiveSeasonKey = seasonKey || currentSeason;
    const seasonId = SEASONS[effectiveSeasonKey]?.id;

    if (seasonId === undefined || seasonId === null) {
      showToast({ message: `Cannot open graph for season ${effectiveSeasonKey}. No data available.`, type: 'error' });
      return;
    }

    // Only refresh key if we aren't ALREADY in the graph modal.
    // This prevents re-mounting/flickering when switching seasons or adding comparisons.
    if (!location.pathname.startsWith('/graph')) {
      refreshKey('graph');
    }

    const urlString = formatMultipleUsernamesForUrl(embarkId, compareIds);
    openModal(`/graph/${seasonId}/${urlString}`);
  }, [openModal, currentSeason, showToast, location.pathname, refreshKey]);

  // --> 8. Render

  if (error) return (
    <ErrorDisplay
      error={error}
      // Force refresh (bypass IDB read + browser cache reload)
      onRetry={() => refreshData(true, true)}
    />
  );

  return (
    <div className="min-h-screen bg-gray-900">
      <ModalProvider>
        <UpdateModal isVisible={updateAvailable} />

        <SEOHead
          view={view}
          weaponSlug={weaponSlug}
          searchModalState={{ isOpen: isSearchOpen, initialSearch: initialSearchQuery }}
          graphModalState={{ isOpen: isGraphOpen, embarkId: graphEmbarkId, compareIds: graphCompareIds, seasonId: graphSeasonId }}
          membersModalOpen={isMembersOpen}
          infoModalOpen={isInfoOpen}
        />

        <ToastStack toasts={toasts} onDismiss={dismissToast} isMobile={isMobile} />

        {/* Main Content: Conditionally rendered based on loading state*/}
        {loading ? (
          <LoadingDisplay />
        ) : (
          <>
            <AppNavBar
              activeTab={view}
              isMobile={isMobile}
              onOpenSearch={() => handleSearchModalOpen()}
              onOpenMembers={handleMembersModalOpen}
              onOpenInfo={handleInfoModalOpen}
              hasNewEvents={hasNewEvents}
            />
            {isMobile && (
              <MobileTabBar
                activeTab={view}
                onOpenMembers={handleMembersModalOpen}
                onOpenInfo={handleInfoModalOpen}
                hasNewEvents={hasNewEvents}
              />
            )}
            <div className="max-w-7xl mx-auto p-4">
            <div className="bg-gray-800 rounded-lg shadow-xl p-6 mb-6">
              {view === 'hub' && (
                <HubView />
              )}
              {view === 'spray' && (
                <LazyBoundary
                  loader={() => import('./components/views/SprayPatternsView').then(m => ({ default: m.SprayPatternsView }))}
                  fallback={<LoadingDisplay variant="component" />}
                  variant="inline"
                >
                  {(SprayPatternsView) => <SprayPatternsView />}
                </LazyBoundary>
              )}
              {view === 'events' && (
                <LazyBoundary
                  loader={() => import('./components/views/EventsView')}
                  fallback={<LoadingDisplay variant="component" />}
                  variant="inline"
                >
                  {(EventsView) => (
                    <EventsView
                      isMobile={isMobile}
                      onPlayerSearch={handleSearchModalOpen}
                      onClubClick={handleClubClick}
                      onGraphOpen={(embarkId, seasonKey) => handleGraphModalOpen(embarkId, [], seasonKey)}
                      showToast={showToast}
                      rubyReleased={currentRubyCutoff !== false}
                    />
                  )}
                </LazyBoundary>
              )}
              {view === 'clubs' && (
                <ClubsView
                  topClubs={topClubs}
                  onClubClick={handleClubClick}
                  isMobile={isMobile}
                />
              )}
              {view === 'global' && (
                <GlobalView
                  currentSeason={currentSeason}
                  selectedSeason={selectedSeason}
                  setSelectedSeason={setSelectedSeason}
                  globalLeaderboard={globalLeaderboard}
                  currentRubyCutoff={currentRubyCutoff}
                  onPlayerSearch={(name) => handleSearchModalOpen(name)}
                  onGraphOpen={(embarkId, seasonKey) => handleGraphModalOpen(embarkId, [], seasonKey)}
                  isMobile={isMobile}
                  lastLeaderboardUpdate={lastUpdated}
                  showFavourites={showFavourites}
                  setShowFavourites={setShowFavourites}
                  showToast={showToast}
                />
              )}
            </div>

            <Footer isMobile={isMobile} />
            </div>
          </>
        )}

        {/* Modals: Rendered OUTSIDE the loading conditional */}
        <ModalPortal>
          {isInfoOpen && (
            <LazyBoundary
              loader={() => import('./components/modals/InfoModal')}
              fallback={MODAL_FALLBACK}
              variant="modal"
              onClose={closeModal}
            >
              {(InfoModal) => (
                <InfoModal
                  key={`info-${modalKeys.info}`}
                  isOpen={isInfoOpen}
                  onClose={closeModal}
                  isMobile={isMobile}
                />
              )}
            </LazyBoundary>
          )}

          {isMembersOpen && (
            <Suspense fallback={<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"><LoadingDisplay variant="component" /></div>}>
              <MembersModal
                key={`members-${modalKeys.members}`}
                isOpen={isMembersOpen}
                onClose={closeModal}
                globalLeaderboard={globalLeaderboard}
                onGraphOpen={(embarkId) => handleGraphModalOpen(embarkId)}
                onPlayerSearch={(name) => handleSearchModalOpen(name)}
                isMobile={isMobile}
                isCovered={isSearchOpen || isGraphOpen}
              />
            </Suspense>
          )}

          {isSearchOpen && (
            <Suspense fallback={<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"><LoadingDisplay variant="component" /></div>}>
              <SearchModal
                key={`search-${modalKeys.search}`}
                isOpen={isSearchOpen}
                onClose={closeModal}
                initialSearch={initialSearchQuery}
                currentSeasonData={globalLeaderboard}
                onSearch={handleSearchSubmit}
                isMobile={isMobile}
                onClubClick={handleClubClick}
                onGraphOpen={(embarkId, seasonKey) => handleGraphModalOpen(embarkId, [], seasonKey)}
                isLeaderboardLoading={loading}
                isCovered={isGraphOpen}
                rubyReleased={currentRubyCutoff !== false}
              />
            </Suspense>
          )}

          {isGraphOpen && (
            <LazyBoundary
              loader={() => import('./components/modals/GraphModal')}
              fallback={MODAL_FALLBACK}
              variant="modal"
              onClose={closeModal}
            >
              {(GraphModal) => (
                <GraphModal
                  key={`graph-${modalKeys.graph}`}
                  isOpen={isGraphOpen}
                  onClose={closeModal}
                  embarkId={graphEmbarkId}
                  compareIds={graphCompareIds}
                  seasonId={graphSeasonId}
                  globalLeaderboard={globalLeaderboard}
                  currentRubyCutoff={currentRubyCutoff}
                  isMobile={isMobile}
                  lastLeaderboardUpdate={lastUpdated}
                  showToast={showToast}
                />
              )}
            </LazyBoundary>
          )}
        </ModalPortal>

        <Outlet />
      </ModalProvider>
    </div>
  );
};

export default App;