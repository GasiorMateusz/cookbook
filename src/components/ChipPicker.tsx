import { useState, type ReactNode } from 'react';
import { XIcon } from './Icons';

export interface ChipItem {
  key: string;
  label: ReactNode;
  onSelect?: () => void;
  onRemove?: () => void;
  removeAriaLabel?: string;
  title?: string;
  highlighted?: boolean;
  active?: boolean;
}

interface ExpandableChipStripProps {
  label?: string;
  items: ChipItem[];
  isDark: boolean;
  defaultExpanded?: boolean;
  expandThreshold?: number;
}

export function ExpandableChipStrip({
  label,
  items,
  isDark,
  defaultExpanded = false,
  expandThreshold = 2,
}: ExpandableChipStripProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);

  if (items.length === 0) return null;

  const canExpand = items.length > expandThreshold;

  return (
    <div className="flex items-start gap-1.5">
      <div
        className={
          isExpanded
            ? 'flex-1 min-w-0 flex flex-wrap items-center gap-1.5'
            : 'flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5'
        }
      >
        {label && (
          <span
            className={`text-[11px] shrink-0 ${
              isDark ? 'text-neutral-500' : 'text-neutral-400'
            }`}
          >
            {label}
          </span>
        )}

        {items.map((item) => (
          <span
            key={item.key}
            className={`inline-flex items-center gap-1 rounded-full text-xs border transition-colors shrink-0 ${
              item.onRemove ? 'pl-2.5 pr-1.5 py-1' : ''
            } ${
              item.active
                ? 'bg-amber-500 text-neutral-950 border-amber-500 font-semibold'
                : item.highlighted
                  ? isDark
                    ? 'bg-amber-500/15 border-amber-500/50 text-amber-300'
                    : 'bg-amber-50 border-amber-400 text-amber-900'
                  : isDark
                    ? 'bg-neutral-950 border-neutral-800 text-neutral-300 hover:border-amber-500/60 hover:text-amber-400'
                    : 'bg-neutral-50 border-neutral-200 text-neutral-700 hover:border-amber-500 hover:text-amber-700'
            }`}
          >
            <button
              type="button"
              onClick={item.onSelect}
              title={item.title}
              className={`cursor-pointer inline-flex items-center gap-1 ${
                item.onRemove ? '' : 'px-2.5 py-1'
              }`}
            >
              {item.label}
            </button>
            {item.onRemove && (
              <button
                type="button"
                onClick={item.onRemove}
                aria-label={item.removeAriaLabel ?? 'Usuń'}
                className={`p-0.5 rounded-full transition-colors cursor-pointer ${
                  item.active
                    ? 'hover:bg-black/15 text-neutral-950'
                    : isDark
                      ? 'text-neutral-400 hover:text-rose-400 hover:bg-neutral-800'
                      : 'text-neutral-400 hover:text-rose-600 hover:bg-neutral-200'
                }`}
              >
                <XIcon className="w-3.5 h-3.5" />
              </button>
            )}
          </span>
        ))}
      </div>

      {canExpand && (
        <button
          type="button"
          onClick={() => setIsExpanded((v) => !v)}
          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors shrink-0 cursor-pointer ${
            isDark
              ? 'bg-neutral-900 border-neutral-700 text-amber-400 hover:border-amber-500/60'
              : 'bg-neutral-100 border-neutral-300 text-amber-700 hover:border-amber-500'
          }`}
        >
          {isExpanded ? 'Zwiń' : `Rozwiń (${items.length})`}
        </button>
      )}
    </div>
  );
}
