import { useEffect, useState } from 'react';
import type { TimerSettings } from '../types';
import { DEFAULT_TIMER_SETTINGS, playTimerBeep } from '../lib/cookingTimer';
import { DownloadIcon, MoonIcon, SettingsIcon, SunIcon, TimerIcon } from './Icons';

interface NumericSettingInputProps {
  value: number;
  min: number;
  max: number;
  fallback: number;
  disabled?: boolean;
  onChangeValue: (next: number) => void;
  className: string;
}

function NumericSettingInput({
  value,
  min,
  max,
  fallback,
  disabled = false,
  onChangeValue,
  className,
}: NumericSettingInputProps) {
  const [draft, setDraft] = useState(() => String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const commitDraft = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) {
      setDraft(String(value));
      return;
    }
    const parsed = Number.parseInt(trimmed, 10);
    if (!Number.isFinite(parsed)) {
      setDraft(String(fallback));
      onChangeValue(fallback);
      return;
    }
    const clamped = Math.max(min, Math.min(max, parsed));
    setDraft(String(clamped));
    onChangeValue(clamped);
  };

  return (
    <input
      type="number"
      inputMode="numeric"
      min={min}
      max={max}
      value={draft}
      disabled={disabled}
      onChange={(e) => {
        const nextRaw = e.target.value;
        setDraft(nextRaw);
        const parsed = Number.parseInt(nextRaw, 10);
        if (Number.isFinite(parsed) && parsed >= min && parsed <= max) {
          onChangeValue(parsed);
        }
      }}
      onBlur={() => commitDraft(draft)}
      className={className}
    />
  );
}

interface SettingsViewProps {
  timerSettings: TimerSettings;
  onChangeTimerSettings: (next: TimerSettings) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  customRecipesCount: number;
  customFructoseCount: number;
  onOpenExport: () => void;
}

export function SettingsView({
  timerSettings,
  onChangeTimerSettings,
  isDark,
  onToggleTheme,
  customRecipesCount,
  customFructoseCount,
  onOpenExport,
}: SettingsViewProps) {
  const exportCount = customRecipesCount + customFructoseCount;
  const updateField = <K extends keyof TimerSettings>(key: K, value: TimerSettings[K]) => {
    onChangeTimerSettings({
      ...timerSettings,
      [key]: value,
    });
  };

  const isDefaultTimer = (Object.keys(DEFAULT_TIMER_SETTINGS) as (keyof TimerSettings)[]).every(
    (k) => timerSettings[k] === DEFAULT_TIMER_SETTINGS[k]
  );

  return (
    <section aria-label="Ustawienia" className="space-y-6 pb-16">
      <header className="space-y-1">
        <div className="flex items-center gap-2.5">
          <SettingsIcon className="w-6 h-6 text-amber-500" />
          <h1 className="text-2xl font-extrabold tracking-tight">Ustawienia</h1>
        </div>
        <p className={`text-sm ${isDark ? 'text-neutral-400' : 'text-neutral-600'}`}>
          Konfiguracja minutnika i wyglądu aplikacji.
        </p>
      </header>

      {/* Timer Settings */}
      <div
        className={`rounded-2xl border p-4 sm:p-5 space-y-5 ${
          isDark
            ? 'bg-neutral-900/60 border-neutral-800'
            : 'bg-white border-neutral-200 shadow-sm'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TimerIcon className="w-5 h-5 text-amber-500" />
            <h2 className="text-lg font-bold">Minutnik</h2>
          </div>
          {!isDefaultTimer && (
            <button
              type="button"
              onClick={() => onChangeTimerSettings({ ...DEFAULT_TIMER_SETTINGS })}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                isDark
                  ? 'text-neutral-400 hover:text-white hover:bg-neutral-800'
                  : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100'
              }`}
            >
              Przywróć domyślne
            </button>
          )}
        </div>

        {/* Auto-start toggle */}
        <label className="flex items-center justify-between gap-4 cursor-pointer">
          <div>
            <div className="text-sm font-semibold">Uruchamiaj automatycznie</div>
            <div className={`text-xs ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
              Rozpoczyna odliczanie od razu po kliknięciu 1 min, 5 min lub 10 min.
            </div>
          </div>
          <input
            type="checkbox"
            checked={timerSettings.autoStart}
            onChange={(e) => updateField('autoStart', e.target.checked)}
            className="w-5 h-5 accent-amber-500 rounded cursor-pointer shrink-0"
          />
        </label>

        {/* Auto-hide popup toggle + delay */}
        <div className="space-y-3">
          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <div className="text-sm font-semibold">Ukrywaj okno minutnika automatycznie</div>
              <div className={`text-xs ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
                Zamyka okienko minutnika po określonym czasie bezczynności podczas odliczania.
              </div>
            </div>
            <input
              type="checkbox"
              checked={timerSettings.autoHidePopup}
              onChange={(e) => updateField('autoHidePopup', e.target.checked)}
              className="w-5 h-5 accent-amber-500 rounded cursor-pointer shrink-0"
            />
          </label>

          <label
            className={`space-y-1.5 block transition-opacity ${
              timerSettings.autoHidePopup ? '' : 'opacity-50 pointer-events-none'
            }`}
          >
            <span className="text-xs font-semibold block">
              Czas do automatycznego ukrycia (sekundy)
            </span>
            <NumericSettingInput
              min={1}
              max={60}
              fallback={DEFAULT_TIMER_SETTINGS.autoHideDelaySec}
              value={timerSettings.autoHideDelaySec}
              disabled={!timerSettings.autoHidePopup}
              onChangeValue={(next) => updateField('autoHideDelaySec', next)}
              className={`w-full sm:w-56 px-3 py-2 rounded-xl border text-sm font-medium tabular-nums focus:outline-none focus:ring-2 focus:ring-amber-500/40 ${
                isDark
                  ? 'bg-neutral-950 border-neutral-800 text-neutral-100'
                  : 'bg-neutral-50 border-neutral-200 text-neutral-900'
              }`}
            />
            <span className={`text-[11px] block ${isDark ? 'text-neutral-500' : 'text-neutral-500'}`}>
              Domyślnie: 3 s (zakres 1–60 s)
            </span>
          </label>
        </div>

        {/* Close on blur / scroll toggle */}
        <label className="flex items-center justify-between gap-4 cursor-pointer">
          <div>
            <div className="text-sm font-semibold">Zamykaj po dotknięciu poza minutnikiem</div>
            <div className={`text-xs ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
              Ukrywa okienko minutnika, gdy dotkniesz ekranu obok lub zaczniesz przewijać stronę.
            </div>
          </div>
          <input
            type="checkbox"
            checked={timerSettings.closeOnBlur}
            onChange={(e) => updateField('closeOnBlur', e.target.checked)}
            className="w-5 h-5 accent-amber-500 rounded cursor-pointer shrink-0"
          />
        </label>

        {/* Repeat toggle */}
        <label className="flex items-center justify-between gap-4 cursor-pointer">
          <div>
            <div className="text-sm font-semibold">Powtarzaj sygnał po zakończeniu</div>
            <div className={`text-xs ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
              Powtarza dźwięk, dopóki minutnik nie zostanie wyłączony lub nie minie czas powtarzania.
            </div>
          </div>
          <input
            type="checkbox"
            checked={timerSettings.repeatBeep}
            onChange={(e) => updateField('repeatBeep', e.target.checked)}
            className="w-5 h-5 accent-amber-500 rounded cursor-pointer shrink-0"
          />
        </label>

        {/* Interval & Duration */}
        <div
          className={`grid grid-cols-1 sm:grid-cols-2 gap-4 transition-opacity ${
            timerSettings.repeatBeep ? '' : 'opacity-50 pointer-events-none'
          }`}
        >
          <label className="space-y-1.5 block">
            <span className="text-xs font-semibold block">
              Odstęp powtarzania (sekundy)
            </span>
            <NumericSettingInput
              min={1}
              max={60}
              fallback={DEFAULT_TIMER_SETTINGS.repeatIntervalSec}
              value={timerSettings.repeatIntervalSec}
              disabled={!timerSettings.repeatBeep}
              onChangeValue={(next) => updateField('repeatIntervalSec', next)}
              className={`w-full px-3 py-2 rounded-xl border text-sm font-medium tabular-nums focus:outline-none focus:ring-2 focus:ring-amber-500/40 ${
                isDark
                  ? 'bg-neutral-950 border-neutral-800 text-neutral-100'
                  : 'bg-neutral-50 border-neutral-200 text-neutral-900'
              }`}
            />
            <span className={`text-[11px] block ${isDark ? 'text-neutral-500' : 'text-neutral-500'}`}>
              Domyślnie: 3 s (zakres 1–60 s)
            </span>
          </label>

          <label className="space-y-1.5 block">
            <span className="text-xs font-semibold block">
              Maksymalny czas powtarzania (sekundy)
            </span>
            <NumericSettingInput
              min={0}
              max={300}
              fallback={DEFAULT_TIMER_SETTINGS.repeatDurationSec}
              value={timerSettings.repeatDurationSec}
              disabled={!timerSettings.repeatBeep}
              onChangeValue={(next) => updateField('repeatDurationSec', next)}
              className={`w-full px-3 py-2 rounded-xl border text-sm font-medium tabular-nums focus:outline-none focus:ring-2 focus:ring-amber-500/40 ${
                isDark
                  ? 'bg-neutral-950 border-neutral-800 text-neutral-100'
                  : 'bg-neutral-50 border-neutral-200 text-neutral-900'
              }`}
            />
            <span className={`text-[11px] block ${isDark ? 'text-neutral-500' : 'text-neutral-500'}`}>
              Domyślnie: 10 s (zakres 0–300 s)
            </span>
          </label>
        </div>

        <div className="pt-1">
          <button
            type="button"
            onClick={playTimerBeep}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
              isDark
                ? 'bg-neutral-950 border-neutral-800 text-neutral-200 hover:border-amber-500/60'
                : 'bg-neutral-50 border-neutral-200 text-neutral-800 hover:border-amber-500'
            }`}
          >
            Testuj dźwięk
          </button>
        </div>
      </div>

      {/* Appearance */}
      <div
        className={`rounded-2xl border p-4 sm:p-5 flex items-center justify-between gap-4 ${
          isDark
            ? 'bg-neutral-900/60 border-neutral-800'
            : 'bg-white border-neutral-200 shadow-sm'
        }`}
      >
        <div>
          <h2 className="text-sm font-semibold">Motyw aplikacji</h2>
          <p className={`text-xs ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
            Aktualnie: {isDark ? 'Ciemny' : 'Jasny'}
          </p>
        </div>
        <button
          type="button"
          onClick={onToggleTheme}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
            isDark
              ? 'bg-neutral-950 border-neutral-800 text-neutral-200 hover:border-amber-500/60'
              : 'bg-neutral-50 border-neutral-200 text-neutral-800 hover:border-amber-500'
          }`}
        >
          {isDark ? <SunIcon className="w-4 h-4 text-amber-400" /> : <MoonIcon className="w-4 h-4 text-amber-500" />}
          <span>{isDark ? 'Przełącz na jasny' : 'Przełącz na ciemny'}</span>
        </button>
      </div>

      {/* Export Recipes */}
      <div
        className={`rounded-2xl border p-4 sm:p-5 flex items-center justify-between gap-4 ${
          isDark
            ? 'bg-neutral-900/60 border-neutral-800'
            : 'bg-white border-neutral-200 shadow-sm'
        }`}
      >
        <div>
          <h2 className="text-sm font-semibold">Eksport danych</h2>
          <p className={`text-xs ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
            Pobierz własne i edytowane przepisy oraz składniki jako pliki .json lub archiwum .zip
            {exportCount > 0 ? ` (${exportCount} zmienionych)` : ''}.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenExport}
          className={`relative inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer shrink-0 ${
            isDark
              ? 'bg-neutral-950 border-neutral-800 text-neutral-200 hover:border-amber-500/60'
              : 'bg-neutral-50 border-neutral-200 text-neutral-800 hover:border-amber-500'
          }`}
        >
          <DownloadIcon className="w-4 h-4 text-amber-500" />
          <span>Eksportuj</span>
          {exportCount > 0 && (
            <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-amber-500 text-neutral-950 text-[10px] font-bold flex items-center justify-center">
              {exportCount}
            </span>
          )}
        </button>
      </div>
    </section>
  );
}
