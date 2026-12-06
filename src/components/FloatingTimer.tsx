import { useEffect, useRef, useState } from 'react';
import type { TimerSettings } from '../types';
import {
  DEFAULT_TIMER_SETTINGS,
  computeRemainingSeconds,
  formatCountdown,
  playTimerBeep,
} from '../lib/cookingTimer';
import { ClockIcon, PauseIcon, PlayIcon, TimerIcon, XIcon } from './Icons';

interface FloatingTimerProps {
  isDark: boolean;
  settings?: TimerSettings;
}

const QUICK_MINUTES = [1, 5, 10] as const;

export function FloatingTimer({
  isDark,
  settings = DEFAULT_TIMER_SETTINGS,
}: FloatingTimerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [endsAtMs, setEndsAtMs] = useState<number | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [isFinished, setIsFinished] = useState(false);
  const [lastInteractionAt, setLastInteractionAt] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const {
    autoHidePopup,
    autoHideDelaySec,
    closeOnBlur,
    repeatBeep,
    repeatIntervalSec,
    repeatDurationSec,
    autoStart,
  } = settings;

  useEffect(() => {
    if (!isRunning || endsAtMs === null) return;

    const tick = () => {
      const next = computeRemainingSeconds(endsAtMs);
      setRemainingSeconds(next);
      if (next <= 0) {
        setIsRunning(false);
        setEndsAtMs(null);
        setIsFinished(true);
        playTimerBeep();
      }
    };

    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [isRunning, endsAtMs]);

  useEffect(() => {
    if (!isFinished || !repeatBeep || repeatDurationSec <= 0) {
      return;
    }

    const intervalMs = Math.max(1, repeatIntervalSec) * 1000;
    const durationMs = repeatDurationSec * 1000;
    const startedAt = Date.now();

    const intervalId = window.setInterval(() => {
      if (Date.now() - startedAt >= durationMs) {
        window.clearInterval(intervalId);
        return;
      }
      playTimerBeep();
    }, intervalMs);

    return () => window.clearInterval(intervalId);
  }, [isFinished, repeatBeep, repeatIntervalSec, repeatDurationSec]);

  useEffect(() => {
    if (!isOpen || !autoHidePopup || !isRunning) return;
    const timeoutId = window.setTimeout(() => {
      setIsOpen(false);
    }, Math.max(1, autoHideDelaySec) * 1000);
    return () => window.clearTimeout(timeoutId);
  }, [isOpen, autoHidePopup, autoHideDelaySec, isRunning, lastInteractionAt]);

  useEffect(() => {
    if (!isOpen || !closeOnBlur) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleScroll = (event: Event) => {
      if (
        containerRef.current &&
        event.target instanceof Node &&
        containerRef.current.contains(event.target)
      ) {
        return;
      }
      setIsOpen(false);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('scroll', handleScroll, { capture: true, passive: true });
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('scroll', handleScroll, { capture: true });
    };
  }, [isOpen, closeOnBlur]);

  const handleAddMinutes = (minutes: number) => {
    setLastInteractionAt(Date.now());
    const addedSeconds = minutes * 60;
    const baseSeconds = isFinished ? 0 : remainingSeconds;
    const nextTotal = baseSeconds + addedSeconds;
    setIsFinished(false);
    setRemainingSeconds(nextTotal);
    if (isRunning && endsAtMs !== null) {
      setEndsAtMs(endsAtMs + addedSeconds * 1000);
    } else if (autoStart) {
      setEndsAtMs(Date.now() + nextTotal * 1000);
      setIsRunning(true);
    }
  };

  const handleTogglePause = () => {
    if (remainingSeconds <= 0) return;
    setLastInteractionAt(Date.now());
    if (isRunning) {
      if (endsAtMs !== null) {
        setRemainingSeconds(computeRemainingSeconds(endsAtMs));
      }
      setIsRunning(false);
      setEndsAtMs(null);
    } else {
      setIsFinished(false);
      setEndsAtMs(Date.now() + remainingSeconds * 1000);
      setIsRunning(true);
    }
  };

  const handleReset = () => {
    setLastInteractionAt(Date.now());
    setIsRunning(false);
    setEndsAtMs(null);
    setRemainingSeconds(0);
    setIsFinished(false);
  };

  const hasTime = remainingSeconds > 0;

  return (
    <div ref={containerRef} className="fixed bottom-15 right-5 z-40 flex flex-col items-end gap-2.5">
      {isOpen && (
        <div
          role="dialog"
          aria-label="Minutnik kuchenny"
          className={`w-64 rounded-2xl border p-4 shadow-2xl backdrop-blur-md space-y-3.5 ${
            isDark
              ? 'bg-neutral-900/95 border-neutral-700 text-neutral-100'
              : 'bg-white/95 border-neutral-200 text-neutral-900 shadow-neutral-300/60'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-500">
              <TimerIcon className="w-4 h-4" />
              Minutnik
            </span>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Zamknij minutnik"
              className={`p-1 rounded-lg transition-colors cursor-pointer ${
                isDark
                  ? 'text-neutral-400 hover:text-white hover:bg-neutral-800'
                  : 'text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100'
              }`}
            >
              <XIcon className="w-4 h-4" />
            </button>
          </div>

          <div className="text-center py-1">
            <div
              className={`text-4xl font-extrabold tracking-tight tabular-nums ${
                isFinished
                  ? 'text-emerald-400'
                  : isRunning
                    ? 'text-amber-400'
                    : isDark
                      ? 'text-neutral-200'
                      : 'text-neutral-800'
              }`}
            >
              {formatCountdown(remainingSeconds)}
            </div>
            {isFinished && (
              <p className="text-xs font-semibold text-emerald-400 mt-1">
                Koniec czasu!
              </p>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2">
            {QUICK_MINUTES.map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => handleAddMinutes(mins)}
                className={`py-2 px-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                  isDark
                    ? 'bg-neutral-950 border-neutral-800 text-neutral-200 hover:border-amber-500/60 hover:text-amber-300'
                    : 'bg-neutral-50 border-neutral-200 text-neutral-800 hover:border-amber-500 hover:text-amber-700'
                }`}
              >
                {hasTime && !isFinished ? `+${mins} min` : `${mins} min`}
              </button>
            ))}
          </div>

          {(hasTime || isFinished) && (
            <div className="flex items-center gap-2 pt-0.5">
              {hasTime && (
                <button
                  type="button"
                  onClick={handleTogglePause}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-amber-500 text-neutral-950 text-xs font-bold hover:bg-amber-400 transition-colors cursor-pointer"
                >
                  {isRunning ? (
                    <>
                      <PauseIcon className="w-3.5 h-3.5" />
                      <span>Pauza</span>
                    </>
                  ) : (
                    <>
                      <PlayIcon className="w-3.5 h-3.5" />
                      <span>Start</span>
                    </>
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={handleReset}
                className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                  hasTime ? '' : 'flex-1'
                } ${
                  isDark
                    ? 'bg-neutral-950 border-neutral-800 text-neutral-300 hover:border-neutral-700'
                    : 'bg-neutral-50 border-neutral-200 text-neutral-700 hover:border-neutral-300'
                }`}
              >
                {isFinished ? 'Wyczyść' : 'Resetuj'}
              </button>
            </div>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={() => {
          setLastInteractionAt(Date.now());
          setIsOpen((prev) => !prev);
        }}
        aria-expanded={isOpen}
        aria-label="Otwórz minutnik"
        title="Minutnik"
        className={`inline-flex items-center justify-center gap-2 rounded-full border-2 shadow-xl text-sm font-bold transition-all cursor-pointer active:scale-95 ${
          hasTime || isFinished ? 'px-4 py-3' : 'p-3.5'
        } ${
          isFinished
            ? 'bg-emerald-500 hover:bg-emerald-400 border-emerald-300 text-neutral-950 shadow-emerald-500/30 animate-pulse'
            : 'bg-amber-500 hover:bg-amber-400 border-amber-300 text-neutral-950 shadow-amber-500/30'
        }`}
      >
        <ClockIcon className="w-6 h-6 shrink-0" />
        {(hasTime || isFinished) && (
          <span className="tabular-nums">
            {hasTime ? formatCountdown(remainingSeconds) : '00:00'}
          </span>
        )}
      </button>
    </div>
  );
}
