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
    "400 g pomidorów krojonych",
    "2 ząbki czosnku",
    "1 łyżka oliwy z oliwek"
  ],
  "steps": [
    "Krótka, konkretna instrukcja pierwszego kroku bez numeru na początku.",
    "Instrukcja drugiego kroku."
  ],
  "notes": [
    "Opcjonalne wskazówki lub zamienniki."
  ]
}

Zasady:
- Używaj języka polskiego i jednostek metrycznych (g, ml, łyżki, łyżeczki, szt.).
- Każdy składnik ma być osobnym elementem tablicy "ingredients" (ilość + nazwa).
- Każdy krok przygotowania ma być osobnym elementem tablicy "steps" (bez numeracji "1.", "2.").
- W polu "source" wstaw wyłącznie czysty, prosty URL jako zwykły tekst (np. "https://aniagotuje.pl/przepis/..."), BEZ formatowania Markdown typu [url](url) ani nawiasów.
- Jeśli brakuje czasu, porcji lub uwag, pomiń te pola.

Link do przepisu: `;
