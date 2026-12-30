import { useCallback, useEffect, useState } from 'react';
import { EDITION_ROUTES, type EditionRoutePath } from '@triolingo/shared';

export type AppRouteKey =
  | 'learn'
  | 'hangul'
  | 'kokoa'
  | 'stats'
  | 'hangame'
  | 'shop'
  | 'resources'
  | 'review'
  | 'library'
  | 'arena'
  | 'profile';

const PATH_TO_KEY: Record<string, AppRouteKey> = {
  [EDITION_ROUTES.home]: 'learn',
  [EDITION_ROUTES.learn]: 'learn',
  [EDITION_ROUTES.hangul]: 'hangul',
  [EDITION_ROUTES.kokoa]: 'kokoa',
  [EDITION_ROUTES.stats]: 'stats',
  [EDITION_ROUTES.hangame]: 'hangame',
  [EDITION_ROUTES.shop]: 'shop',
  [EDITION_ROUTES.resources]: 'resources',
  [EDITION_ROUTES.review]: 'review',
  [EDITION_ROUTES.library]: 'library',
  [EDITION_ROUTES.arena]: 'arena',
  [EDITION_ROUTES.profile]: 'profile',
};

const KEY_TO_PATH: Record<AppRouteKey, EditionRoutePath> = {
  learn: EDITION_ROUTES.learn,
  hangul: EDITION_ROUTES.hangul,
  kokoa: EDITION_ROUTES.kokoa,
  stats: EDITION_ROUTES.stats,
  hangame: EDITION_ROUTES.hangame,
  shop: EDITION_ROUTES.shop,
  resources: EDITION_ROUTES.resources,
  review: EDITION_ROUTES.review,
  library: EDITION_ROUTES.library,
  arena: EDITION_ROUTES.arena,
  profile: EDITION_ROUTES.profile,
};

export function routeKeyFromPathname(pathname: string): AppRouteKey {
  const cleaned = pathname.replace(/\/+$/, '') || '/';
  return PATH_TO_KEY[cleaned] ?? 'learn';
}

export function pathFromRouteKey(key: AppRouteKey): EditionRoutePath {
  return KEY_TO_PATH[key];
}

export function useEditionRouter() {
  const [route, setRoute] = useState<AppRouteKey>(() => {
    if (typeof window === 'undefined') return 'learn';
    return routeKeyFromPathname(window.location.pathname);
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.location.pathname === '/') {
      window.history.replaceState({ route: 'learn' }, '', EDITION_ROUTES.learn);
    }

    const onPopState = () => {
      setRoute(routeKeyFromPathname(window.location.pathname));
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((next: AppRouteKey, replace = false) => {
    setRoute(next);
    if (typeof window === 'undefined') return;
    const targetPath = KEY_TO_PATH[next];
    if (window.location.pathname !== targetPath) {
      if (replace) {
        window.history.replaceState({ route: next }, '', targetPath);
      } else {
        window.history.pushState({ route: next }, '', targetPath);
      }
    }
  }, []);

  return { route, navigate };
}
