import assert from 'node:assert/strict';
import { test } from 'node:test';
import { identifyChemical, PubChemError, resolvePubChemReagent, searchPubChemReagents } from '../server/pubchem.mjs';
import { verifiedReagents } from '../server/reagent-catalog.mjs';

test('PubChem autocomplete validates the query and returns compound terms', async () => {
  const originalFetch = globalThis.fetch;
  let requestedUrl;
  globalThis.fetch = async url => {
    requestedUrl = String(url);
    return Response.json({ dictionary_terms: { compound: ['Titanium isopropoxide', 'Titanium isopropoxide'] } });
  };
  try {
    assert.deepEqual(await searchPubChemReagents('Titanium isopropoxide'), ['Titanium isopropoxide']);
    assert.match(requestedUrl, /autocomplete\/compound\/Titanium%20isopropoxide\/json\?limit=8$/);
    await assert.rejects(searchPubChemReagents('Ti'), error => error instanceof PubChemError && error.status === 400);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('PubChem name resolution returns the title, formula, molecular weight, and CID', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({
    PropertyTable: { Properties: [{ CID: 11026, Title: 'Titanium isopropoxide', MolecularFormula: 'C12H28O4Ti', MolecularWeight: '284.22' }] },
  });
  try {
    assert.deepEqual(await resolvePubChemReagent('Titanium isopropoxide'), [{
      cid: 11026, title: 'Titanium isopropoxide', formula: 'C12H28O4Ti', molarMass: 284.22,
    }]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('PubChem name resolution preserves ambiguous matches for user selection', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => Response.json({ PropertyTable: { Properties: [
    { CID: 1, Title: 'Compound A', MolecularFormula: 'H2O', MolecularWeight: '18.015' },
    { CID: 2, Title: 'Compound B', MolecularFormula: 'H2O2', MolecularWeight: '34.014' },
  ] } });
  try {
    assert.equal((await resolvePubChemReagent('water')).length, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('verified catalog resolves formulas and names in both directions without provider calls', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('unexpected remote request'); };
  try {
    for (const [query, direction, expectedTitle, expectedFormula] of [
      ['Sr(NO3)2', 'formula', 'Nitrato de estrôncio', 'Sr(NO3)2'],
      ['Nitrato de estrôncio', 'name', 'Nitrato de estrôncio', 'Sr(NO3)2'],
      ['Fe(NO3)3*9H2O', 'formula', 'Nitrato de ferro(III) nonahidratado', 'Fe(NO3)3*9H2O'],
      ['Iron(III) nitrate nonahydrate', 'name', 'Iron(III) nitrate nonahydrate', 'Fe(NO3)3*9H2O'],
      ['7782-61-8', 'name', 'Nitrato de ferro(III) nonahidratado', 'Fe(NO3)3*9H2O'],
      ['Ti(OC3H7)4', 'formula', 'Isopropóxido de titânio(IV)', 'Ti(OC3H7)4'],
      ['Titanium(IV) isopropoxide', 'name', 'Titanium(IV) isopropoxide', 'Ti(OC3H7)4'],
    ]) {
      const result = await identifyChemical(query, direction, verifiedReagents);
      assert.equal(result.candidates[0].title, expectedTitle, `${direction}: ${query}`);
      assert.equal(result.candidates[0].formula, expectedFormula, `${direction}: ${query}`);
      assert.equal(result.candidates[0].evidence, 'verified-identifier');
    }
  } finally { globalThis.fetch = originalFetch; }
});

test('matching elemental composition without an explicit hydrate remains composition-only', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('unexpected remote request'); };
  try {
    const result = await identifyChemical('FeH18N3O18', 'formula', verifiedReagents);
    assert.equal(result.candidates[0].title, 'Nitrato de ferro(III) nonahidratado');
    assert.equal(result.candidates[0].evidence, 'composition-only');
    assert.equal(result.candidates[0].formula, 'Fe(NO3)3*9H2O');
  } finally { globalThis.fetch = originalFetch; }
});

test('formula lookup uses PubChem and CADD fallback candidates and labels formula-only evidence', async () => {
  const originalFetch = globalThis.fetch;
  const urls = [];
  globalThis.fetch = async url => {
    const value = String(url);
    urls.push(value);
    if (value.includes('/fastformula/NaClO3/')) return Response.json({ PropertyTable: { Properties: [
      { CID: 516892, Title: 'Sodium chlorate', MolecularFormula: 'ClNaO3', MolecularWeight: '106.44' },
    ] } });
    if (value.endsWith('/NaClO3/names')) return new Response('Sodium chlorate\nSodium chlorate (1:1)', { status: 200 });
    if (value.includes('/name/Sodium%20chlorate/property/')) return Response.json({ PropertyTable: { Properties: [
      { CID: 516892, Title: 'Sodium chlorate', MolecularFormula: 'ClNaO3', MolecularWeight: '106.44' },
    ] } });
    if (value.includes('/synonyms/JSON')) return Response.json({ InformationList: { Information: [{ Synonym: ['Sodium chlorate', '7775-09-9'] }] } });
    return new Response('', { status: 404 });
  };
  try {
    const result = await identifyChemical('NaClO3', 'formula', []);
    assert.equal(result.candidates.length, 1);
    assert.equal(result.candidates[0].title, 'Sodium chlorate');
    assert.equal(result.candidates[0].evidence, 'composition-only');
    assert.ok(urls.some(url => url.includes('pubchem.ncbi.nlm.nih.gov')));
    assert.ok(urls.some(url => url.includes('cactus.nci.nih.gov')));
  } finally { globalThis.fetch = originalFetch; }
});

test('all providers unavailable is reported without fabricating candidates', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('offline'); };
  try {
    const result = await identifyChemical('NaClO3', 'formula', []);
    assert.deepEqual(result.candidates, []);
    assert.equal(result.status, 'unavailable');
  } finally { globalThis.fetch = originalFetch; }
});

test('NCI/CADD produces a sourced fallback candidate when PubChem is unavailable', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async url => {
    const value = String(url);
    if (value.includes('cactus.nci.nih.gov') && value.endsWith('/NaClO3/names')) return new Response('Sodium chlorate', { status: 200 });
    if (value.includes('cactus.nci.nih.gov') && value.endsWith('/Sodium%20chlorate/formula')) return new Response('NaClO3', { status: 200 });
    return new Response('', { status: 503 });
  };
  try {
    const byFormula = await identifyChemical('NaClO3', 'formula', []);
    assert.equal(byFormula.candidates[0].title, 'Sodium chlorate');
    assert.equal(byFormula.candidates[0].source, 'NCI/CADD');
    assert.equal(byFormula.candidates[0].evidence, 'composition-only');
    const byName = await identifyChemical('Sodium chlorate', 'name', []);
    assert.equal(byName.candidates[0].formula, 'NaClO3');
    assert.equal(byName.candidates[0].source, 'NCI/CADD');
  } finally { globalThis.fetch = originalFetch; }
});
