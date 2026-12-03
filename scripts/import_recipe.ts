import fs from 'node:fs';
import path from 'node:path';
import { parseJsonLdRecipe } from '../src/lib/jsonLdParser.ts';

async function main() {
  const arg = process.argv[2];
  if (!arg) {
    console.error('Użycie: npm run import:recipe <URL_lub_plik_HTML>');
    process.exit(1);
  }

  let html = '';
  let sourceUrl: string | undefined;

  if (/^https?:\/\//i.test(arg)) {
    sourceUrl = arg;
    const res = await fetch(arg, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; CookbookImporter/1.0)',
        Accept: 'text/html,application/xhtml+xml',
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} podczas pobierania ${arg}`);
    }
    html = await res.text();
  } else {
    html = fs.readFileSync(path.resolve(arg), 'utf8');
  }

  const parsed = parseJsonLdRecipe(html, sourceUrl);
  if (!parsed) {
    console.error('Nie znaleziono danych Schema.org Recipe (JSON-LD) w podanym źródle.');
    process.exit(1);
  }

  const outDir = path.resolve(process.cwd(), 'recipes');
  if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });

  const outPath = path.join(outDir, `${parsed.slug}.json`);
  fs.writeFileSync(outPath, parsed.rawText, 'utf8');
  console.log(`Zapisano przepis "${parsed.title}" -> ${outPath}`);
}

main().catch((err) => {
  console.error('Błąd importu:', err);
  process.exit(1);
});
