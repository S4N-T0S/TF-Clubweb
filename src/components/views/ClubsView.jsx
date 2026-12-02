import { usePagination } from '../../hooks/usePagination';
import { SearchBar } from '../SearchBar';
import { Pagination } from '../Pagination';
import { BackToTop } from '../BackToTop';
import { useSwipe } from '../../hooks/useSwipe';
import { SortButton } from '../SortButton';
import { useRef, useMemo, useState, useLayoutEffect, useEffect, useId } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown } from 'lucide-react';
import { useSearchParams, useLocation } from 'react-router-dom';
import { ClubTag } from '../ClubTag';
import { useModal } from '../../context/ModalProvider';
import { buildClubSearchHref } from '../../utils/modalHrefs';
import { SEASONS, currentSeasonKey, getSeasonClubs } from '../../services/historicalDataService';

const NoResultsMessage = () => {
  return (
    <div className="p-6 text-center text-gray-400">
      <p>No clubs found for your search query.</p>
      <p className="mt-2">Try searching for a club tag with brackets (e.g., [OG]) in the Global View.</p>
    </div>
  );
};

let closeOpenTip = null;

const InfoTip = ({ label, title, children }) => {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const buttonRef = useRef(null);
  const tipRef = useRef(null);
  const hoverRef = useRef(false);
  const id = useId();

  useLayoutEffect(() => {
    if (!open) { setPos(null); return; }
    const b = buttonRef.current.getBoundingClientRect();
    const t = tipRef.current.getBoundingClientRect();
    const margin = 8;
    const left = Math.min(Math.max(b.left + b.width / 2 - t.width / 2, margin), window.innerWidth - t.width - margin);
    const below = b.bottom + 6;
    const top = below + t.height > window.innerHeight - margin ? b.top - 6 - t.height : below;
    setPos({ left, top });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    closeOpenTip?.();
    closeOpenTip = close;
    const onPointerDown = (e) => {
      if (!buttonRef.current?.contains(e.target) && !tipRef.current?.contains(e.target)) close();
    };
    const onKey = (e) => { if (e.key === 'Escape') { close(); buttonRef.current?.focus(); } };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      if (closeOpenTip === close) closeOpenTip = null;
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-describedby={open ? id : undefined}
        onPointerEnter={(e) => { if (e.pointerType === 'mouse') { hoverRef.current = true; setOpen(true); } }}
        onPointerLeave={(e) => { if (e.pointerType === 'mouse') { hoverRef.current = false; setOpen(false); } }}
        onFocus={(e) => { if (e.target.matches(':focus-visible')) setOpen(true); }}
        onBlur={() => { if (!hoverRef.current) setOpen(false); }}
        onClick={() => setOpen(o => hoverRef.current || !o)}
        className="cursor-help rounded-sm text-left underline decoration-dotted decoration-gray-500 underline-offset-4 hover:decoration-gray-300 aria-expanded:decoration-gray-300 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-blue-500 transition-colors"
      >
        {label}
      </button>
      {open && createPortal(
        <div
          ref={tipRef}
          id={id}
          role="tooltip"
          style={{ left: pos?.left ?? 0, top: pos?.top ?? 0, visibility: pos ? 'visible' : 'hidden' }}
          className="fixed z-60 w-max max-w-[min(16rem,calc(100vw-16px))] rounded-lg bg-gray-900 border border-gray-700 px-3 py-2 text-xs font-normal text-left leading-relaxed text-gray-300 shadow-xl"
        >
          <div className="font-semibold text-gray-100">{title}</div>
          {children}
        </div>,
        document.body
      )}
    </>
  );
};

const MembersLabel = () => (
  <InfoTip label="Members" title="Members in the Top 10k">
    Only players ranked in the Top 10k are visible on the leaderboard, so members below it aren&apos;t counted.
  </InfoTip>
);

const AvgScoreLabel = () => (
  <InfoTip label="Avg Score" title="Average score per member">
    Total Score divided by Members.
  </InfoTip>
);

const ClubRow = ({ club, onClubClick, isMobile, selectedSeason }) => {
  // Mobile row rendering
  if (isMobile) {
    return (
      <div
        className="flex flex-col gap-2 p-4 border-b border-gray-700 bg-gray-800 rounded-lg shadow-xs
        active:bg-gray-750 active:scale-[0.99] transition-all duration-150 ease-in-out"
      >
        <div className="flex justify-between items-center">
          <span className="text-gray-300 font-bold">
            #{club.originalRank.toLocaleString()}
          </span>
          <ClubTag
            tag={club.tag}
            officialClubName={club.officialClubName}
            href={buildClubSearchHref(club.tag, selectedSeason)}
            onClick={(e) => { e.preventDefault(); onClubClick(club.tag, selectedSeason); }}
            unofficialClassName={`hover:text-blue-400 cursor-pointer ${club.tag === 'OG' ? 'text-blue-500' : 'text-gray-300'}`}
          />
        </div>
        <div className="flex justify-between items-center">
          <div className="text-gray-400"><MembersLabel /></div>
          <div className="text-gray-300 font-semibold">
            {club.memberCount.toLocaleString()}
          </div>
        </div>
        <div className="flex justify-between items-center">
          <div className="text-gray-400"><AvgScoreLabel /></div>
          <div className="text-gray-300 font-semibold">
            {Math.round(club.averageScore).toLocaleString()}
          </div>
        </div>
        <div className="flex justify-between items-center">
          <div className="text-gray-400">Total Score</div>
          <div className="text-gray-300 font-semibold">
            {club.totalScore.toLocaleString()}
          </div>
        </div>
      </div>
    );
  }
  
  // Desktop row rendering
  return (
    <tr
      key={club.tag + (club.officialClubName ? '-official' : '')}
      className={`border-t border-gray-700 ${
        club.tag === 'OG' ? 'bg-blue-900/20' : 'hover:bg-gray-700'
      }`}
    >
      <td className="px-4 py-2 text-gray-300">
        #{club.originalRank.toLocaleString()}
      </td>
      <td className="px-4 py-2">
        <ClubTag
          tag={club.tag}
          officialClubName={club.officialClubName}
          href={buildClubSearchHref(club.tag, selectedSeason)}
          onClick={(e) => { e.preventDefault(); onClubClick(club.tag, selectedSeason); }}
          unofficialClassName={`hover:text-blue-400 cursor-pointer ${club.tag === 'OG' ? 'text-blue-500' : 'text-gray-300'}`}
        />
      </td>
      <td className="px-4 py-2 text-gray-300">
        {club.memberCount.toLocaleString()}
      </td>
      <td className="px-4 py-2 text-gray-300">
        {Math.round(club.averageScore).toLocaleString()}
      </td>
      <td className="px-4 py-2 text-gray-300">
        {club.totalScore.toLocaleString()}
      </td>
    </tr>
  );
};

export const ClubsView = ({ topClubs, onClubClick, isMobile }) => {
  const { isModalOpen } = useModal();
  const searchInputRef = useRef(null);
  const viewContainerRef = useRef(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();

  const isOnClubs = location.pathname.startsWith('/clubs');
  const frozenSeasonRef = useRef(currentSeasonKey);
  const selectedSeasonLive = useMemo(() => {
    const s = searchParams.get('season');
    if (!s) return currentSeasonKey;
    return SEASONS[s]?.hasClubs ? s : currentSeasonKey;
  }, [searchParams]);
  if (isOnClubs) frozenSeasonRef.current = selectedSeasonLive;
  const selectedSeason = isOnClubs ? selectedSeasonLive : frozenSeasonRef.current;
  const isCurrentSeason = selectedSeason === currentSeasonKey;

  // Season + page reset go in one atomic setSearchParams call — two separate
  // updates would race on the same stale params (see usePagination/App notes).
  const handleSeasonChange = (e) => {
    const next = e.target.value;
    setSearchParams(prev => {
      const n = new URLSearchParams(prev);
      if (!next || next === currentSeasonKey) n.delete('season');
      else n.set('season', next);
      n.delete('page'); // new season -> back to page 1
      return n;
    }, { replace: true });
  };

  const { slideDirection, showIndicator } = useSwipe(
    () => currentPage < totalPages && handlePageChange(currentPage + 1),
    () => currentPage > 1 && handlePageChange(currentPage - 1),
    {
      enableIndicator: true,
      onSwipeStart: () => {
        // Optional callback
      },
      onSwipeEnd: () => {
        // Optional callback
      },
      isSwipeActive: !isModalOpen,
      targetRef: viewContainerRef,
    }
  );

  // Top clubs for the selected season. The current season uses the live
  // aggregate passed from App; historical seasons are computed from static JSON.
  // Ranks are assigned after sorting so each season is numbered from #1.
  const rankedClubs = useMemo(() => {
    const source = isCurrentSeason ? topClubs : getSeasonClubs(selectedSeason);
    return source.map((club, index) => ({ ...club, originalRank: index + 1 }));
  }, [isCurrentSeason, selectedSeason, topClubs]);

  const {
    searchQuery,
    setSearchQuery,
    currentItems,
    currentPage,
    totalPages,
    startIndex,
    endIndex,
    handlePageChange,
    filteredItems,
    sortConfig,
    handleSort,
    buildPageHref,
  } = usePagination(rankedClubs, isMobile ? 15 : 15, false, { urlSync: true, basePath: '/clubs' }); // Same items on mobile or desktop, but just added for future ref.

  return (
    <div ref={viewContainerRef}>
      <div className="mb-3 flex flex-wrap items-baseline gap-x-2">
        <h1 className="text-lg font-bold text-white">THE FINALS Club Leaderboard</h1>
        <p className="text-sm text-gray-400">
          {SEASONS[selectedSeason]?.label}, ranked by combined rank score
        </p>
      </div>
      <div className="flex flex-col sm:flex-row gap-2 mb-4 items-stretch sm:items-center">
        <div className="flex-1">
          <SearchBar
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Search through clubs..."
            searchInputRef={searchInputRef}
          />
        </div>
        <div className="flex items-center gap-2">
          <div className="relative w-full sm:w-48 shrink-0">
            <select
              value={selectedSeason}
              onChange={handleSeasonChange}
              aria-label="Select season"
              className={`appearance-none w-full bg-gray-700 text-gray-200 rounded-lg pl-4 pr-10 py-1.5 border cursor-pointer ${
                selectedSeason !== currentSeasonKey ? 'border-blue-500 border-2' : 'border-gray-600'
              } focus:ring-2 focus:ring-blue-500 focus-visible:ring-blue-500 focus-visible:border-blue-500 focus-visible:outline-hidden text-sm h-10.5`}
            >
              {/* Seasons before S5 predate clubs — shown but disabled. 'ALL' is disabled */}
              {Object.entries(SEASONS).reverse().map(([key, season]) =>
                key !== 'ALL' && (
                  <option key={key} value={key} disabled={!season.hasClubs}>
                    {season.label}{season.hasClubs ? '' : ' (no clubs)'}
                  </option>
                )
              )}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          </div>
        </div>
      </div>
      <div className="page-transition-container">
      <div className={`page-content ${slideDirection}`} key={currentPage}>
      <div className="table-container">
        {isMobile ? (
          <div>
            {currentItems.length === 0 ? (
              <NoResultsMessage />
            ) : (
              currentItems.map((club) => (
                <ClubRow
                  key={club.tag + (club.officialClubName ? '-official' : '')}
                  club={club}
                  onClubClick={onClubClick}
                  isMobile={true}
                  selectedSeason={selectedSeason}
                />
              ))
            )}
          </div>
        ) : (
          <div className="overflow-hidden rounded-lg">
            <table className="w-full min-w-160 rounded-lg">
              <thead>
                <tr className="bg-gray-700">
                  <th className="px-4 py-2 text-left text-gray-300">
                    <div className="flex items-center">
                      Rank
                      <SortButton
                        field="originalRank"
                        sortConfig={sortConfig}
                        onSort={handleSort}
                      />
                    </div>
                  </th>
                  <th className="px-4 py-2 text-left text-gray-300">
                    <div className="flex items-center">
                      Club
                      <SortButton
                        field="tag"
                        sortConfig={sortConfig}
                        onSort={handleSort}
                      />
                    </div>
                  </th>
                  <th className="px-4 py-2 text-left text-gray-300">
                    <div className="flex items-center">
                      <MembersLabel />
                      <SortButton
                        field="memberCount"
                        sortConfig={sortConfig}
                        onSort={handleSort}
                      />
                    </div>
                  </th>
                  <th className="px-4 py-2 text-left text-gray-300">
                    <div className="flex items-center">
                      <AvgScoreLabel />
                      <SortButton
                        field="averageScore"
                        sortConfig={sortConfig}
                        onSort={handleSort}
                      />
                    </div>
                  </th>
                  <th className="px-4 py-2 text-left text-gray-300">
                    <div className="flex items-center">
                      Total Score
                      <SortButton
                        field="totalScore"
                        sortConfig={sortConfig}
                        onSort={handleSort}
                      />
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody>
                {currentItems.length === 0 ? (
                  <tr>
                    <td colSpan="5">
                      <NoResultsMessage />
                    </td>
                  </tr>
                ) : (
                  currentItems.map((club) => (
                    <ClubRow
                      key={club.tag + (club.officialClubName ? '-official' : '')}
                      club={club}
                      onClubClick={onClubClick}
                      isMobile={false}
                      selectedSeason={selectedSeason}
                    />
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
      </div>
      <div className={`page-number-indicator ${showIndicator ? 'visible' : 'hidden'}`}>
        Page {currentPage}/{totalPages}
      </div>
      </div>
      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        startIndex={startIndex}
        endIndex={endIndex}
        totalItems={filteredItems.length}
        onPageChange={handlePageChange}
        buildPageHref={buildPageHref}
      />
      <BackToTop isMobile={isMobile} />
    </div>
  );
};
