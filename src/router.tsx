import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

type Loc = { path: string; search: string };
type RouterValue = Loc & { navigate: (to: string, opts?: { replace?: boolean }) => void };

const RouterContext = createContext<RouterValue | null>(null);

function readLoc(): Loc {
  let path = window.location.pathname;
  try { path = decodeURIComponent(path); } catch { /* keep raw */ }
  return { path, search: window.location.search };
}

export function RouterProvider({ children }: { children: React.ReactNode }) {
  const [loc, setLoc] = useState<Loc>(() => readLoc());
  useEffect(() => {
    const onPop = () => setLoc(readLoc());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const navigate = useCallback((to: string, opts?: { replace?: boolean }) => {
    if (opts?.replace) window.history.replaceState(null, '', to);
    else window.history.pushState(null, '', to);
    setLoc(readLoc());
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);
  return <RouterContext.Provider value={{ ...loc, navigate }}>{children}</RouterContext.Provider>;
}

export function useRouter(): RouterValue {
  const ctx = useContext(RouterContext);
  if (!ctx) throw new Error('RouterProvider missing');
  return ctx;
}

export function Link({ to, children, className, onClick, ...rest }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) {
  const { navigate } = useRouter();
  return (
    <a
      href={to}
      className={className}
      onClick={(e) => { onClick?.(e); if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; e.preventDefault(); navigate(to); }}
      {...rest}
    >{children}</a>
  );
}
