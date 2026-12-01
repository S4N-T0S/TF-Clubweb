import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { VaultDataContext } from './VaultDataContext';

// Everything past the landing page is one chunk (../core), fetched as soon as this module loads.
const corePromise = import('../core');
corePromise.catch(() => {});
const loadCore = () =>
  corePromise.catch(() => {
    throw new Error('Could not load the vault. Check your connection and reload the page.');
  });

// Holds the parsed export for the whole vault session. Lives above the vault's
// internal <Routes> so navigating between sub-pages never re-parses.
//
// Everything here is in-memory only: no persistence to disk/IndexedDB, no
// network. Reloading the tab discards the data — by design, for a privacy tool.
//
// Upgrade path: ingest+parse+model are pure modules, so the heavy parse step
// can be moved into a Web Worker (new Worker(new URL('../lib/worker.js', ...)))
// without touching the pages. Kept on the main thread for the baseline, with
// async yielding so the UI stays responsive.
//
// The context object and the useVaultData hook live in ./VaultDataContext so
// this file can export only a component — required for React Fast Refresh.

export const VaultDataProvider = ({ children }) => {
  const [status, setStatus] = useState('idle'); // idle | loading | ready | error
  const [progress, setProgress] = useState('');
  const [error, setError] = useState(null);
  const [model, setModel] = useState(null);
  const [isSample, setIsSample] = useState(false);
  // Which expected SAR components turned up in the last real import (null for the sample / before any load)
  const [importSummary, setImportSummary] = useState(null);
  // An import that something else has replaced since it started must not land.
  const run = useRef(0);
  // The loaded ../core module.
  const [core, setCore] = useState(null);
  // Stops a pending sample from navigating after the vault was left.
  const mounted = useRef(true);

  useEffect(() => {
    let live = true;
    mounted.current = true;
    corePromise.then((m) => {
      if (!live) return;
      setCore(m);
      m.preloadVaultImages();
      m.preloadVaultData();
    }, () => {});
    return () => { live = false; mounted.current = false; };
  }, []);

  const load = useCallback(async (fileList) => {
    const mine = ++run.current;
    const report = (msg) => {
      if (mine === run.current) setProgress(msg);
    };
    setStatus('loading');
    setError(null);
    setIsSample(false);
    setImportSummary(null);
    setProgress('Reading files…');
    try {
      const { ingestFiles, summarizeFileset, parseFileset, buildModel, preloadVaultImages } = await loadCore();
      if (mine !== run.current) return;
      // Warm the weapon/map image cache now (during import) so the Matches page
      // and weapon-filter picker are ready by the time the user gets there.
      preloadVaultImages();
      const fileset = await ingestFiles(fileList, report);
      if (mine !== run.current) return;
      const summary = summarizeFileset(fileset);
      const raw = await parseFileset(fileset, report);
      if (mine !== run.current) return;
      setProgress('Building dashboards…');
      const built = buildModel(raw);
      setImportSummary(summary);
      setIsSample(false);
      setModel(built);
      setStatus('ready');
      setProgress('');
    } catch (e) {
      if (mine !== run.current) return;
      console.error('[vault] load failed:', e);
      setError(e?.message || 'Failed to read this export.');
      setStatus('error');
    }
  }, []);

  // Load the built-in fictional player so visitors can explore the dashboard
  // before their own export arrives. Synthesised entirely in-browser through the
  // same buildModel() pipeline a real upload uses — see lib/sampleData.js.
  // Resolves true once the sample is showing.
  const loadSample = useCallback(async () => {
    const mine = ++run.current;
    setError(null);
    setProgress('');
    setImportSummary(null);
    try {
      let m = core;
      if (!m) {
        setStatus('loading');
        setProgress('Loading the vault…');
        m = await loadCore();
        if (mine !== run.current || !mounted.current) return false;
        setProgress('');
      }
      m.preloadVaultImages();
      setModel(m.buildModel(m.buildSampleRaw()));
      setIsSample(true);
      setStatus('ready');
      return true;
    } catch (e) {
      if (mine !== run.current) return false;
      console.error('[vault] sample build failed:', e);
      setError(e?.message || 'Failed to build the sample.');
      setStatus('error');
      return false;
    }
  }, [core]);

  const reset = useCallback(() => {
    run.current++;
    setModel(null);
    setError(null);
    setProgress('');
    setIsSample(false);
    setImportSummary(null);
    setStatus('idle');
  }, []);

  const value = useMemo(
    () => ({
      status, progress, error, model, isSample, importSummary, load, loadSample, reset,
      hasData: status === 'ready' && !!model && !!core,
      Dashboard: core?.VaultDashboard ?? null,
    }),
    [status, progress, error, model, isSample, importSummary, load, loadSample, reset, core]
  );

  return <VaultDataContext.Provider value={value}>{children}</VaultDataContext.Provider>;
};
