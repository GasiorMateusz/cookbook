import { useMemo, useState } from 'react';
import { normalizeSearchText } from '../lib/search';
import { ScaleIcon, SearchIcon, XIcon } from './Icons';

interface MeasurementEntry {
  name: string;
  teaspoon?: string;
  tablespoon?: string;
  per100ml?: string;
  cup?: string;
  note?: string;
}

interface MeasurementCategory {
  title: string;
  entries: MeasurementEntry[];
}

const BASIC_EQUIVALENTS = [
  { label: '1 łyżeczka', value: '5 ml' },
  { label: '1 łyżka', value: '15 ml (3 łyżeczki)' },
  { label: '1 szklanka', value: '250 ml (~16 łyżek)' },
  { label: '1 dag / 1 kg', value: '10 g / 1000 g' },
  { label: '1 kostka masła', value: '200 g' },
];

const MEASUREMENT_CATEGORIES: MeasurementCategory[] = [
  {
    title: 'Płyny, tłuszcze i nabiał',
    entries: [
      { name: 'Woda / bulion / ocet', teaspoon: '5 g', tablespoon: '15 g', per100ml: '100 g', cup: '250 g' },
      { name: 'Mleko / kefir / maślanka', teaspoon: '5 g', tablespoon: '15 g', per100ml: '103 g', cup: '258 g' },
      { name: 'Śmietanka 30% / śmietana 12%', teaspoon: '5 g', tablespoon: '15 g', per100ml: '100–102 g', cup: '250 g', note: '30% ≈ 100 g/100 ml · 12% ≈ 102 g/100 ml' },
      { name: 'Olej roślinny / oliwa z oliwek', teaspoon: '4,5 g', tablespoon: '14 g', per100ml: '92 g', cup: '230 g' },
      { name: 'Masło (miękkie / stopione)', teaspoon: '5 g', tablespoon: '14 g', per100ml: '90–96 g', cup: '225 g', note: '1 kostka = 200 g' },
      { name: 'Sos sojowy / teriyaki', teaspoon: '6 g', tablespoon: '18 g', per100ml: '112–118 g', cup: '295 g' },
      { name: 'Miód / syrop klonowy', teaspoon: '7 g', tablespoon: '20 g', per100ml: '135–142 g', cup: '340 g' },
    ],
  },
  {
    title: 'Produkty sypkie i piekarnicze',
    entries: [
      { name: 'Mąka pszenna', teaspoon: '3 g', tablespoon: '10 g', per100ml: '55–60 g', cup: '150 g' },
      { name: 'Mąka ziemniaczana / skrobia', teaspoon: '4 g', tablespoon: '12 g', per100ml: '65–80 g', cup: '160 g' },
      { name: 'Cukier biały / trzcinowy', teaspoon: '4 g', tablespoon: '12 g', per100ml: '80–85 g', cup: '200 g' },
      { name: 'Cukier puder', teaspoon: '3 g', tablespoon: '10 g', per100ml: '50–64 g', cup: '160 g' },
      { name: 'Sól', teaspoon: '5 g', tablespoon: '18 g', per100ml: '120 g', note: 'płaska łyżeczka' },
      { name: 'Proszek do pieczenia / soda', teaspoon: '5 g', tablespoon: '15 g', per100ml: '90–95 g', note: 'płaska łyżeczka' },
      { name: 'Drożdże suche', teaspoon: '3 g', tablespoon: '9 g', per100ml: '60–65 g', note: '1 op. zwykle 7 g' },
      { name: 'Kakao', teaspoon: '3 g', tablespoon: '8 g', per100ml: '40–45 g', cup: '110 g' },
      { name: 'Bułka tarta', teaspoon: '4 g', tablespoon: '12 g', per100ml: '46–60 g', cup: '150 g' },
      { name: 'Płatki owsiane', teaspoon: '3 g', tablespoon: '9 g', per100ml: '35 g', cup: '90 g' },
      { name: 'Ryż / kasza (suche)', tablespoon: '15 g', per100ml: '75–80 g', cup: '180–200 g' },
      { name: 'Soczewica ugotowana', tablespoon: '12 g', per100ml: '80–84 g', cup: '200 g' },
    ],
  },
  {
    title: 'Przyprawy, zioła i dodatki',
    entries: [
      { name: 'Pieprz mielony / zioła suszone', teaspoon: '1–2 g', tablespoon: '4–5 g', per100ml: '20–55 g' },
      { name: 'Papryka słodka / wędzona / czosnek gran.', teaspoon: '3 g', tablespoon: '9 g', per100ml: '46–60 g' },
      { name: 'Zioła świeże posiekane (koperek, kolendra, szczypiorek)', teaspoon: '1,5 g', tablespoon: '4 g', per100ml: '25–30 g' },
      { name: 'Imbir tarty / czosnek posiekany', teaspoon: '2 g', tablespoon: '6 g', per100ml: '45–70 g', note: '1 ząbek czosnku ≈ 4–5 g' },
      { name: 'Koncentrat pomidorowy / sriracha', teaspoon: '6 g', tablespoon: '18 g', per100ml: '112–132 g' },
      { name: 'Majonez / musztarda', teaspoon: '5 g', tablespoon: '15 g', per100ml: '92–105 g' },
      { name: 'Ziarna sezamu', teaspoon: '3 g', tablespoon: '9 g', per100ml: '56–61 g', cup: '140 g' },
      { name: 'Orzechy / orzeszki ziemne', tablespoon: '9 g', per100ml: '55–60 g', cup: '140 g' },
      { name: 'Płatki drożdżowe', teaspoon: '2 g', tablespoon: '5 g', per100ml: '25–36 g', cup: '60 g' },
    ],
  },
];

interface KitchenMeasurementsViewProps {
  isDark: boolean;
}

export function KitchenMeasurementsView({ isDark }: KitchenMeasurementsViewProps) {
  const [query, setQuery] = useState('');

  const filteredCategories = useMemo(() => {
    const normQuery = normalizeSearchText(query);
    if (!normQuery) return MEASUREMENT_CATEGORIES;

    return MEASUREMENT_CATEGORIES.map((cat) => ({
      ...cat,
      entries: cat.entries.filter((entry) => {
        const hay = normalizeSearchText(`${entry.name} ${entry.note ?? ''}`);
        return hay.includes(normQuery);
      }),
    })).filter((cat) => cat.entries.length > 0);
  }, [query]);

  return (
    <div className="space-y-5">
      {/* Intro & basic equivalents */}
      <section
        className={`rounded-2xl border p-4 space-y-3 ${
          isDark
            ? 'bg-neutral-900/50 border-neutral-800'
            : 'bg-white border-neutral-200 shadow-sm'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0">
            <ScaleIcon className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-bold leading-tight">Przelicznik miar kuchennych</h1>
            <p className={`text-xs ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}></p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {BASIC_EQUIVALENTS.map((item) => (
            <div
              key={item.label}
              className={`rounded-xl border px-3 py-2 ${
                isDark
                  ? 'bg-neutral-950/60 border-neutral-800'
                  : 'bg-neutral-50 border-neutral-200'
              }`}
            >
              <div className={`text-[11px] font-medium ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
                {item.label}
              </div>
              <div className="text-xs font-bold text-amber-500 mt-0.5">{item.value}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Search */}
      <div className="relative">
        <SearchIcon
          className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none ${
            isDark ? 'text-neutral-500' : 'text-neutral-400'
          }`}
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Szukaj składnika (np. mąka, olej, mleko, sól)..."
          aria-label="Szukaj składnika w przeliczniku miar"
          className={`w-full pl-10 pr-10 py-2.5 rounded-xl border text-sm outline-none transition-colors ${
            isDark
              ? 'bg-neutral-900/70 border-neutral-800 text-neutral-100 placeholder:text-neutral-500 focus:border-amber-500/60'
              : 'bg-white border-neutral-200 text-neutral-900 placeholder:text-neutral-400 focus:border-amber-500 shadow-sm'
          }`}
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Wyczyść wyszukiwanie"
            className={`absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg cursor-pointer ${
              isDark ? 'text-neutral-400 hover:text-neutral-200' : 'text-neutral-500 hover:text-neutral-800'
            }`}
          >
            <XIcon className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Tables */}
      {filteredCategories.length === 0 ? (
        <div
          className={`rounded-2xl border p-8 text-center text-sm ${
            isDark
              ? 'bg-neutral-900/40 border-neutral-800 text-neutral-400'
              : 'bg-white border-neutral-200 text-neutral-500'
          }`}
        >
          Brak pasujących składników dla „{query}”.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredCategories.map((category) => (
            <section
              key={category.title}
              className={`rounded-2xl border overflow-hidden ${
                isDark
                  ? 'bg-neutral-900/50 border-neutral-800'
                  : 'bg-white border-neutral-200 shadow-sm'
              }`}
            >
              <header
                className={`px-4 py-2.5 border-b text-xs font-bold uppercase tracking-wider text-amber-500 ${
                  isDark ? 'bg-neutral-900/80 border-neutral-800' : 'bg-neutral-50 border-neutral-200'
                }`}
              >
                {category.title}
              </header>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead>
                    <tr
                      className={`border-b text-[11px] font-semibold uppercase tracking-wide ${
                        isDark
                          ? 'border-neutral-800 text-neutral-400'
                          : 'border-neutral-200 text-neutral-500'
                      }`}
                    >
                      <th className="py-2 px-4">Składnik</th>
                      <th className="py-2 px-3 text-right whitespace-nowrap">1 łyżeczka</th>
                      <th className="py-2 px-3 text-right whitespace-nowrap">1 łyżka</th>
                      <th className="py-2 px-3 text-right whitespace-nowrap">100 ml</th>
                      <th className="py-2 px-4 text-right whitespace-nowrap">1 szklanka</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${isDark ? 'divide-neutral-800/70' : 'divide-neutral-100'}`}>
                    {category.entries.map((entry) => (
                      <tr
                        key={entry.name}
                        className={isDark ? 'hover:bg-neutral-800/30' : 'hover:bg-neutral-50/80'}
                      >
                        <td className="py-2.5 px-4">
                          <div className="font-medium">{entry.name}</div>
                          {entry.note && (
                            <div className={`text-xs ${isDark ? 'text-neutral-400' : 'text-neutral-500'}`}>
                              {entry.note}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold tabular-nums whitespace-nowrap">
                          {entry.teaspoon ?? '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold tabular-nums whitespace-nowrap">
                          {entry.tablespoon ?? '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold tabular-nums whitespace-nowrap">
                          {entry.per100ml ?? '—'}
                        </td>
                        <td className="py-2.5 px-4 text-right font-semibold tabular-nums whitespace-nowrap">
                          {entry.cup ?? '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
