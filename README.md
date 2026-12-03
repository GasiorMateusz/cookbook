# Książka Kucharska (Cookbook PWA)

Offline-first aplikacja PWA z przepisami kulinarnymi, oparta na architekturze projektu **Śpiewnik**.

## Funkcje

- **100% Offline PWA** — działa bez dostępu do internetu dzięki Vite PWA + Workbox, gotowa na GitHub Pages (`base: './'`).
- **Co masz w kuchni? (Dopasowanie po składnikach)** — wpisz dostępne składniki (np. `pomidor, ziemniak, makaron, czosnek`), a aplikacja uszereguje przepisy według najlepszego pokrycia, z trybami **Najlepsze dopasowanie**, **Brakuje max 1** oraz **Mam wszystko**.
- **Lista zakupów i krok po kroku** — odhaczanie składników (z zapisem w `localStorage` oraz kopiowaniem brakujących) i oznaczanie ukończonych kroków przygotowania.
- **Ekran nie gaśnie podczas gotowania** — obsługa Screen Wake Lock API.
- **Tagi kuchni i wyszukiwanie** — filtrowanie po kuchni, tagach, ulubionych oraz wyszukiwanie bez uwzględniania polskich znaków.
- **Parsery i własne przepisy** — wbudowane przepisy w `recipes/*.json`, dodawanie i edycja przepisów w aplikacji (formularz na telefon, tekst, JSON-LD) oraz skrypt CLI `npm run import:recipe <URL_lub_HTML>`.

## Komendy

```bash
npm install
npm run dev        # Serwer deweloperski
npm run lint       # Sprawdzenie typów TypeScript (tsc --noEmit)
npm test           # Uruchomienie testów
npm run build      # Budowanie produkcyjne (dist/)
npm run import:recipe https://...  # Import przepisu Schema.org JSON-LD do recipes/
```
