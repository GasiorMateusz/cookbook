import { useEffect, useState, useCallback, useRef } from 'react';

export function useWakeLock() {
  const isSupported = typeof navigator !== 'undefined' && 'wakeLock' in navigator;
  const [isActive, setIsActive] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const sentinelRef = useRef<WakeLockSentinel | null>(null);

  const requestWakeLock = useCallback(async () => {
    if (!isSupported) return;
    try {
      const sentinel = await navigator.wakeLock.request('screen');
      sentinelRef.current = sentinel;
      setIsLocked(true);
      sentinel.addEventListener('release', () => {
        sentinelRef.current = null;
        setIsLocked(false);
      });
    } catch {
      setIsLocked(false);
    }
  }, [isSupported]);

  const releaseWakeLock = useCallback(async () => {
    if (sentinelRef.current) {
      try {
        await sentinelRef.current.release();
      } catch {
        // Ignore release errors
      }
      sentinelRef.current = null;
    }
    setIsLocked(false);
  }, []);

  useEffect(() => {
    if (isActive) {
      void requestWakeLock();
    } else {
      void releaseWakeLock();
    }
    return () => {
      void releaseWakeLock();
    };
  }, [isActive, requestWakeLock, releaseWakeLock]);

  useEffect(() => {
    if (typeof document === 'undefined' || !isActive) return;
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && isActive) {
        void requestWakeLock();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [isActive, requestWakeLock]);

  const toggle = useCallback(() => {
    setIsActive((prev) => !prev);
  }, []);

  return { isSupported, isActive, isLocked, toggle };
}
