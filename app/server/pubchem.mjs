import { calculateMolarMass, parseFormulaComposition } from '../src/chemical-formula.mjs';

const pubchemUrl = 'https://pubchem.ncbi.nlm.nih.gov/rest';
const resolverUrl = 'https://cactus.nci.nih.gov/chemical/structure';
const timeoutMs = 7000;
const maxCandidates = 8;

export class PubChemError extends Error {
  constructor(code, status = 503) { super(code); this.code = code; this.status = status; }
}

function cleanQuery(value, minLength = 3) {
  if (typeof value !== 'string') throw new PubChemError('invalid-query', 400);
  const query = value.trim();
  if (query.length < minLength || query.length > 120 || /[\u0000-\u001f\u007f]/u.test(query)) throw new PubChemError('invalid-query', 400);
  return query;
}

async function get(url, format = 'json') {
  let response;
  try {
    response = await fetch(url, { headers: { accept: format === 'json' ? 'application/json' : 'text/plain' }, signal: AbortSignal.timeout(timeoutMs) });
  } catch { return { unavailable: true, value: null }; }
  if (response.status === 404 || response.status === 400) return { unavailable: false, value: null };
  if (!response.ok) return { unavailable: true, value: null };
  try { return { unavailable: false, value: format === 'json' ? await response.json() : await response.text() }; }
  catch { return { unavailable: true, value: null }; }
}

const normalizeName = value => String(value ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
const uniq = rows => [...new Map(rows.map(item => [`${item.cid ?? ''}|${normalizeName(item.title)}|${item.formula}`, item])).values()].slice(0, maxCandidates);

function parseProperties(data, source, evidence = 'probable') {
  const properties = data?.PropertyTable?.Properties;
  if (!Array.isArray(properties)) return [];
  return properties.flatMap(item => {
    const formula = typeof item.MolecularFormula === 'string' ? item.MolecularFormula : '';
    const molarMass = Number(item.MolecularWeight);
    const cid = Number(item.CID);
    const title = typeof item.Title === 'string' ? item.Title : '';
    if (!formula || !Number.isSafeInteger(cid) || !title) return [];
    return [{ cid, title, formula, molecularFormula: formula, molarMass: Number.isFinite(molarMass) ? molarMass : null,
      cas: null, source, evidence, aliases: [] }];
  });
}

async function pubchemProperties(kind, query, max = 8) {
  const path = kind === 'formula' ? 'fastformula' : 'name';
  const url = `${pubchemUrl}/pug/compound/${path}/${encodeURIComponent(query)}/property/Title,MolecularFormula,MolecularWeight/JSON?MaxRecords=${max}`;
  return get(url);
}

async function enrichSynonyms(candidates) {
  return Promise.all(candidates.map(async candidate => {
    if (!candidate.cid) return candidate;
    const response = await get(`${pubchemUrl}/pug/compound/cid/${candidate.cid}/synonyms/JSON`);
    const synonyms = response.value?.InformationList?.Information?.[0]?.Synonym;
    const aliases = Array.isArray(synonyms) ? synonyms.filter(x => typeof x === 'string').slice(0, 80) : [];
    const cas = aliases.find(x => /^\d{2,7}-\d{2}-\d$/.test(x)) ?? null;
    return { ...candidate, aliases, cas, source: 'PubChem', evidence: candidate.evidence ?? 'probable' };
  }));
}

async function resolver(query, representation) {
  const response = await get(`${resolverUrl}/${encodeURIComponent(query)}/${representation}`, 'text');
  if (response.unavailable || typeof response.value !== 'string') return { value: null, unavailable: response.unavailable };
  return { value: response.value.trim(), unavailable: false };
}

export async function searchPubChemReagents(value) {
  const query = cleanQuery(value);
  const response = await get(`${pubchemUrl}/autocomplete/compound/${encodeURIComponent(query)}/json?limit=8`);
  const terms = response.value?.dictionary_terms?.compound;
  if (!Array.isArray(terms)) return [];
  return [...new Set(terms.filter(term => typeof term === 'string' && term.trim()))].slice(0, maxCandidates);
}

export async function resolvePubChemReagent(value) {
  const query = cleanQuery(value);
  const response = await pubchemProperties('name', query);
  return (await enrichSynonyms(parseProperties(response.value, 'PubChem'))).map(({ cid, title, formula, molarMass }) => ({ cid, title, formula, molarMass }));
}

/** Resolve either a chemical name or formula; exact curated identifiers always rank first. */
export async function identifyChemical(value, direction, catalog = []) {
  if (!['formula', 'name'].includes(direction)) throw new PubChemError('invalid-query', 400);
  const query = cleanQuery(value, direction === 'formula' ? 1 : 3);
  const composition = direction === 'formula' ? parseFormulaComposition(query) : null;
  if (direction === 'formula' && !composition) throw new PubChemError('invalid-formula', 400);
  const compositionKey = formula => {
    const elements = parseFormulaComposition(formula)?.elements;
    return elements ? Object.entries(elements).sort(([a], [b]) => a.localeCompare(b)).map(([symbol, count]) => `${symbol}:${count}`).join('|') : '';
  };
  const exactName = reagent => [reagent.title, reagent.cas, reagent.cid, ...(reagent.aliases ?? [])].some(name => normalizeName(name) === normalizeName(query));
  const exactComposition = reagent => compositionKey(reagent.molecularFormula ?? reagent.formula) === compositionKey(query);
  const formulaKey = formula => String(formula ?? '').normalize('NFC').replace(/[₀-₉]/g, digit => String('₀₁₂₃₄₅₆₇₈₉'.indexOf(digit))).replace(/[·*⋅]/g, '·').replace(/\s+/g, '');
  const local = catalog.filter(reagent => direction === 'name' ? exactName(reagent) : exactComposition(reagent))
    .map(reagent => {
      if (direction === 'name') {
        const matchedName = [reagent.title, ...(reagent.aliases ?? [])].find(name => normalizeName(name) === normalizeName(query));
        return { ...reagent, title: matchedName ?? reagent.title, canonicalTitle: reagent.title, source: 'Verified catalog', evidence: 'verified-identifier' };
      }
      const exactFormula = formulaKey(reagent.formula) === formulaKey(query);
      const exactHydration = Number(reagent.hydrationWater ?? parseFormulaComposition(reagent.formula)?.hydrationWater ?? 0) === composition?.hydrationWater;
      return { ...reagent, source: 'Verified catalog', evidence: exactFormula && exactHydration ? 'verified-identifier' : 'composition-only' };
    });
  if (local.length) return { candidates: local, status: 'local', providersUnavailable: false };

  let candidates = [];
  let providersUnavailable = false;
  if (direction === 'name') {
    const [byName, resolverNames, resolverFormula] = await Promise.all([
      pubchemProperties('name', query),
      resolver(query, 'names'),
      resolver(query, 'formula'),
    ]);
    providersUnavailable = byName.unavailable && resolverNames.unavailable && resolverFormula.unavailable;
    candidates.push(...parseProperties(byName.value, 'PubChem', 'name-match'));
    if (resolverNames.value) {
      const resolvedNames = await Promise.all(resolverNames.value.split(/\r?\n/).filter(Boolean).slice(0, 4)
        .map(name => pubchemProperties('name', name)));
      for (const resolved of resolvedNames) candidates.push(...parseProperties(resolved.value, 'NCI/CADD + PubChem', 'name-match'));
    }
    if (resolverFormula.value) {
      const formula = parseFormulaComposition(resolverFormula.value);
      if (formula) {
        const matched = candidates.map(item => compositionKey(item.molecularFormula) === compositionKey(resolverFormula.value) ? { ...item, source: 'PubChem + NCI/CADD', evidence: 'cross-source' } : item);
        candidates = matched.length ? matched : [{ cid: null, title: query, formula: resolverFormula.value,
          molecularFormula: formula.molecularFormula, molarMass: calculateMolarMass(resolverFormula.value),
          cas: null, source: 'NCI/CADD', evidence: 'name-match', aliases: [] }];
      }
    }
    candidates = await enrichSynonyms(uniq(candidates));
    candidates = candidates.map(item => ({ ...item, evidence: item.aliases?.some(alias => normalizeName(alias) === normalizeName(query)) ? 'synonym-match' : item.evidence }));
  } else {
    const [byFormula, resolverNames] = await Promise.all([
      pubchemProperties('formula', composition.molecularFormula, maxCandidates),
      resolver(query, 'names'),
    ]);
    providersUnavailable = byFormula.unavailable && resolverNames.unavailable;
    candidates = parseProperties(byFormula.value, 'PubChem', 'composition-only')
      .filter(item => compositionKey(item.molecularFormula) === compositionKey(query));
    if (resolverNames.value) {
      const resolvedNames = await Promise.all(resolverNames.value.split(/\r?\n/).filter(Boolean).slice(0, 4)
        .map(name => pubchemProperties('name', name)));
      for (const resolved of resolvedNames) {
        candidates.push(...parseProperties(resolved.value, 'NCI/CADD + PubChem', 'formula-name-candidate')
          .filter(item => compositionKey(item.molecularFormula) === compositionKey(query)));
      }
    }
    candidates = await enrichSynonyms(uniq(candidates));
    if (!candidates.length && resolverNames.value) {
      candidates = resolverNames.value.split(/\r?\n/).filter(Boolean).slice(0, maxCandidates).map(title => ({
        cid: null, title, formula: query, molecularFormula: composition.molecularFormula,
        molarMass: calculateMolarMass(query), cas: null, source: 'NCI/CADD', evidence: 'composition-only', aliases: [],
      }));
    }
    candidates = candidates.map(item => ({ ...item, evidence: 'composition-only' }));
  }

  const enriched = candidates.map(item => ({ ...item, formula: item.synthesisFormula ?? item.formula }));
  const status = enriched.length ? 'remote' : providersUnavailable ? 'unavailable' : 'not-found';
  return { candidates: enriched, status, providersUnavailable };
}
