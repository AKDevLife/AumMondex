import type { NewEntry } from '../domain/types.js';
import type { FetchFn, ImportSource } from './types.js';

const ENDPOINT = 'https://query.wikidata.org/sparql';
const UA = 'aummondex-import/1.0 (data import job; CC0 Wikidata)';

type Binding = Record<string, { value: string } | undefined>;

export async function sparql(fetchFn: FetchFn, query: string): Promise<Binding[]> {
  const res = await fetchFn(`${ENDPOINT}?format=json&query=${encodeURIComponent(query)}`, {
    headers: { Accept: 'application/sparql-results+json', 'User-Agent': UA },
  });
  if (!res.ok) throw new Error(`Wikidata query failed: HTTP ${res.status}`);
  return ((await res.json()) as { results: { bindings: Binding[] } }).results.bindings;
}

const qid = (uri: string) => uri.slice(uri.lastIndexOf('/') + 1).toLowerCase();
const clip = (s: string, max: number) => s.trim().slice(0, max);

// ───────── Thai films → category "movie" ─────────
/** Wikidata genre QIDs → our movie `genre` options (others are dropped). */
export const FILM_GENRES: Record<string, string[]> = {
  Q188473: ['action'], Q157443: ['comedy'], Q130232: ['drama'], Q200092: ['horror'], Q471839: ['sci-fi'],
  Q202866: ['animation'], Q1054574: ['romance'], Q860626: ['comedy', 'romance'], Q93204: ['documentary'],
};

export const FILMS_QUERY = `SELECT ?f ?th ?year ?dur (GROUP_CONCAT(DISTINCT ?g; separator=",") AS ?genres) WHERE {
  ?f wdt:P31 wd:Q11424; wdt:P495 wd:Q869; rdfs:label ?th FILTER(LANG(?th) = "th")
  OPTIONAL { ?f wdt:P577 ?d BIND(YEAR(?d) AS ?year) }
  OPTIONAL { ?f wdt:P2047 ?dur }
  OPTIONAL { ?f wdt:P136 ?g }
} GROUP BY ?f ?th ?year ?dur ORDER BY DESC(?year) LIMIT 400`;

/** Rows may repeat per film (several dates/durations) → merge: earliest year, longest duration, union genres. */
export function mapFilmRows(rows: Binding[], limit = 120): NewEntry[] {
  const byId = new Map<string, { name: string; year?: number; dur?: number; genres: Set<string> }>();
  for (const r of rows) {
    if (!r.f || !r.th) continue;
    const id = `wd-${qid(r.f.value)}`;
    const cur = byId.get(id) ?? { name: clip(r.th.value, 160), genres: new Set<string>() };
    const year = r.year ? Number(r.year.value) : NaN;
    if (Number.isInteger(year) && year >= 1900 && year <= 2100) cur.year = cur.year ? Math.min(cur.year, year) : year;
    const dur = r.dur ? Math.round(Number(r.dur.value)) : NaN;
    if (dur >= 1 && dur <= 600) cur.dur = Math.max(cur.dur ?? 0, dur);
    for (const g of (r.genres?.value ?? '').split(',').filter(Boolean)) for (const x of FILM_GENRES[g.slice(g.lastIndexOf('/') + 1)] ?? []) cur.genres.add(x);
    byId.set(id, cur);
  }
  return [...byId.entries()].filter(([, v]) => v.name).slice(0, limit).map(([id, v]) => ({
    id, categoryId: 'movie',
    fields: {
      name: v.name, language: 'th',
      ...(v.year ? { year: v.year } : {}), ...(v.dur ? { duration: v.dur } : {}),
      ...(v.genres.size ? { genre: [...v.genres] } : {}),
    },
  }));
}

export const wikidataThaiFilms: ImportSource = {
  id: 'wikidata-thai-films', label: 'Wikidata: ภาพยนตร์ไทย', categoryId: 'movie', license: 'CC0 1.0',
  fetchEntries: async (f) => mapFilmRows(await sparql(f, FILMS_QUERY)),
};

// ───────── Thai dishes → category "food" ─────────
/** Thai cuisine (Q841984) items, excluding condiments/sauces/ingredients. */
export const DISHES_QUERY = `SELECT DISTINCT ?x ?th WHERE {
  ?x wdt:P2012 wd:Q841984; rdfs:label ?th FILTER(LANG(?th) = "th")
  FILTER NOT EXISTS { VALUES ?bad { wd:Q2596997 wd:Q178359 wd:Q25403900 wd:Q10675206 } ?x wdt:P31/wdt:P279* ?bad }
}`;

export function mapDishRows(rows: Binding[]): NewEntry[] {
  const seen = new Set<string>();
  return rows.flatMap((r) => {
    if (!r.x || !r.th) return [];
    const id = `wd-${qid(r.x.value)}`;
    if (seen.has(id)) return [];
    seen.add(id);
    return [{ id, categoryId: 'food', fields: { name: clip(r.th.value, 120), cuisine: 'thai' } }];
  });
}

export const wikidataThaiDishes: ImportSource = {
  id: 'wikidata-thai-dishes', label: 'Wikidata: อาหารไทย', categoryId: 'food', license: 'CC0 1.0',
  fetchEntries: async (f) => mapDishRows(await sparql(f, DISHES_QUERY)),
};
