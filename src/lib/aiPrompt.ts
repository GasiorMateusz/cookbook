/**
 * Prompt for a browser AI agent (ChatGPT / Gemini / Claude) to convert a recipe URL
 * into a JSON object compatible with Cookbook's import/paste flow.
 */
export const AI_RECIPE_PROMPT = `Przeanalizuj przepis z podanego linku i wygeneruj WYŁĄCZNIE poprawny obiekt JSON (bez żadnego dodatkowego komentarza przed ani po JSON-ie) w dokładnie takim schemacie:

{
  "title": "Nazwa przepisu po polsku",
  "cuisine": "Kuchnia (np. Polska, Włoska, Azjatycka, Bliskowschodnia, Meksykańska, Francuska, Inna)",
  "prepTime": "czas przygotowania, np. 15 min (opcjonalnie)",
  "cookTime": "czas gotowania/pieczenia, np. 30 min (opcjonalnie)",
  "servings": "liczba porcji, np. 4 porcje (opcjonalnie)",
  "source": "dokładny URL do źródła przepisu",
  "tags": ["obiad", "wegetariańskie", "szybkie"],
  "ingredients": [
    { "name": "pomidor", "quantity": 400, "unit": "g", "note": "krojonych" },
    { "name": "mleko", "quantity": 258, "unit": "g", "note": "250 ml" },
    { "name": "oliwa z oliwek", "quantity": 14, "unit": "g", "note": "1 łyżka" },
    { "name": "czosnek", "quantity": 2, "unit": "ząbek" },
    { "name": "jajko", "quantity": 4 },
    { "name": "sól i pieprz", "note": "do smaku" }
  ],
  "steps": [
    "Wymieszaj **{400} g pomidorów** z **{2} ząbkami czosnku** i duś przez 10 minut (bez numeru na początku).",
    "Instrukcja drugiego kroku."
  ],
  "notes": [
    "Opcjonalne wskazówki lub zamienniki."
  ]
}

Zasady:
- Używaj języka polskiego.
- Każdy element tablicy "ingredients" to obiekt z polami:
  - "name" (wymagane): krótka, podstawowa nazwa składnika w mianowniku liczby pojedynczej (np. "pomidor", "ziemniak", "oliwa z oliwek", "makaron").
  - "quantity" (opcjonalne, liczba): pomijaj przy składnikach typu "do smaku".
  - "unit" (opcjonalne, tekst): używaj wyłącznie podstawowych jednostek: "g", "kg", "ząbek", "puszka", "opakowanie", "garść", "pęczek", "plaster", "kawałek", "liść", "gałązka", "szczypta", "szt.". Przy sztukach bez jednostki (np. jajka, cebula) możesz pominąć "unit".
  - "note" (opcjonalne, tekst): forma lub wskazówka (np. "krojonych", "świeża", "do smaku").
- Wszystkie składniki podane w przepisie źródłowym w jednostkach objętości ("ml", "l", "szklanka", "łyżka", "łyżeczka") przelicz na masę w gramach ("unit": "g") według typowej gęstości składnika (np. woda/bulion 1 ml = 1 g, mleko 1 ml ≈ 1,03 g, olej/oliwa 1 łyżka ≈ 14 g), a oryginalną ilość i jednostkę zachowaj w polu "note" (np. "250 ml", "1 łyżka", lub po przecinku, jeśli jest już inna uwaga, np. "30%, 100 ml"). Aplikacja automatycznie wyświetla pole "note" w nawiasie obok składnika.
- Każdy krok przygotowania ma być osobnym elementem tablicy "steps" (bez numeracji "1.", "2.").
- W treści kroków ("steps") oraz uwag ("notes") pogrubiaj nazwy składników wraz z ich ilością i jednostką za pomocą podwójnych gwiazdek **...**, np. "dodaj **{100} g wody**", "dopraw **solą i pieprzem**".
- Jeśli w treści kroków ("steps"), uwag ("notes") lub porcji ("servings", gdy liczba nie stoi na początku, np. "ok. {44} pierogi") pojawia się skalowalna ilość składnika lub liczba porcji, ujmij samą liczbę w nawiasy klamrowe {}, np. "dodaj **{100} g wody**", "podziel ciasto na {2} części". Nie ujmuj w {} czasu (minut, godzin) ani temperatury.
- W polu "source" wstaw wyłącznie czysty, prosty URL jako zwykły tekst (np. "https://aniagotuje.pl/przepis/..."), BEZ formatowania Markdown typu [url](url) ani nawiasów.
- Jeśli brakuje czasu, porcji lub uwag, pomiń te pola.

Link do przepisu: `;
