import { useSyncExternalStore } from 'react';
import type { Route } from '../types';

export function parseHashRoute(hash: string): Route {
  if (!hash) {
    return { type: 'catalog' };
  }

  const clean = hash.replace(/^[#!]+/, '');
  const pathWithoutQuery = clean.split('?')[0].split('#')[0];
  const segments = pathWithoutQuery.split('/').filter(Boolean);

  if (segments.length === 0) {
    return { type: 'catalog' };
  }

  const keyword = segments[0].toLowerCase();

  if (keyword === 'shopping' && segments.length === 1) {
    return { type: 'shopping' };
  }

  if (keyword === 'history' && segments.length === 1) {
    return { type: 'history' };
  }

  if (keyword === 'measurements' && segments.length === 1) {
    return { type: 'measurements' };
  }

  if (keyword === 'fructose' && segments.length === 1) {
    return { type: 'fructose' };
  }

  if (keyword === 'settings' && segments.length === 1) {
    return { type: 'settings' };
  }

  if ((keyword === 'recipe' || keyword === 'cuisine') && segments.length === 2 && segments[1]) {
    let slug = segments[1];
    try {
      slug = decodeURIComponent(slug);
    } catch {
      // Fallback to raw string if malformed percent-encoding
    }
    return { type: keyword, slug };
  }

  return { type: 'not-found', path: '/' + segments.join('/') };
}

export function areRoutesEqual(a: Route, b: Route): boolean {
  if (a === b) return true;
  if (a.type !== b.type) return false;
  if (
    a.type === 'catalog' ||
    a.type === 'shopping' ||
    a.type === 'history' ||
    a.type === 'measurements' ||
    a.type === 'fructose' ||
    a.type === 'settings'
  ) {
    return true;
  }
  if (a.type === 'not-found') return a.path === (b as typeof a).path;
  return a.slug === (b as typeof a).slug;
}

let cachedRawHash: string | null = null;
let cachedRoute: Route = { type: 'catalog' };

export function getSnapshot(): Route {
  if (typeof window === 'undefined') {
    return SERVER_SNAPSHOT;
  }

  const currentHash = window.location.hash || '#/';
  if (currentHash !== cachedRawHash) {
    cachedRawHash = currentHash;
    const nextRoute = parseHashRoute(currentHash);
    if (!areRoutesEqual(cachedRoute, nextRoute)) {
      cachedRoute = nextRoute;
    }
  }
  return cachedRoute;
}

const SERVER_SNAPSHOT: Route = Object.freeze({ type: 'catalog' });

export function getServerSnapshot(): Route {
  return SERVER_SNAPSHOT;
}

export function subscribe(callback: () => void): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  window.addEventListener('hashchange', callback);
  window.addEventListener('popstate', callback);
  return () => {
    window.removeEventListener('hashchange', callback);
    window.removeEventListener('popstate', callback);
  };
}

export function useHashRoute(): Route {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function navigate(targetHash: string): void {
  if (typeof window === 'undefined') return;
  const trimmed = targetHash.trim();
  let normalized = trimmed;
  if (!normalized || normalized === '#' || normalized === '#/') {
    normalized = '#/';
  } else if (!normalized.startsWith('#')) {
    normalized = `#${normalized.startsWith('/') ? normalized : `/${normalized}`}`;
  }

  if (window.location.hash !== normalized) {
    window.location.hash = normalized;
  }
}
