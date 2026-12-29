import React, { createContext, useContext, useEffect, useState } from 'react';
import type { WikiData } from './types';

type Store = { data: WikiData | null; loading: boolean; error: string | null; reload: () => void };
const WikiCtx = createContext<Store | null>(null);

export function WikiProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<WikiData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    let alive = true; setLoading(true); setError(null);
    fetch('/data/wiki.json').then(async (r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const j = await r.json(); if (alive) { setData(j); setLoading(false); }
    }).catch((e) => { if (alive) { setError(String(e?.message || e)); setLoading(false); } });
    return () => { alive = false; };
  }, [nonce]);
  return <WikiCtx.Provider value={{ data, loading, error, reload: () => setNonce(n => n + 1) }}>{children}</WikiCtx.Provider>;
}
export function useWiki(): Store {
  const c = useContext(WikiCtx); if (!c) throw new Error('WikiProvider missing'); return c;
}
export function useWikiData(): WikiData {
  const s = useWiki(); if (!s.data) throw new Error('wiki data not loaded'); return s.data;
}
