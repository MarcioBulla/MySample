export const reagentCatalogVersion = 2;

// Curated records are versioned with the source tree and outrank formula-only matches.
export const verifiedReagents = [
  {
    cid: 311, cas: '77-92-9', title: 'Ácido cítrico anidro',
    aliases: ['Ácido cítrico anhidro', 'Citric acid', 'Citric acid, anhydrous', 'Anhydrous citric acid'],
    formula: 'C6H8O7', molarMass: 192.123,
    source: 'catalog', evidence: 'verified-identifier',
    provenance: ['https://pubchem.ncbi.nlm.nih.gov/compound/311'],
  },
  {
    cid: 24848, cas: '10042-76-9', title: 'Nitrato de estrôncio',
    aliases: ['Strontium nitrate', 'Nitrato de estroncio', 'Nitrato de estroncio'],
    formula: 'Sr(NO3)2', molarMass: 211.628,
    source: 'catalog', evidence: 'verified-identifier',
    provenance: ['https://pubchem.ncbi.nlm.nih.gov/compound/24848'],
  },
  {
    cid: 16211566, cas: '7782-61-8', title: 'Nitrato de ferro(III) nonahidratado',
    aliases: ['Iron(III) nitrate nonahydrate', 'Nitrato de hierro(III) nonahidrato'],
    formula: 'Fe(NO3)3*9H2O', molecularFormula: 'FeH18N3O18', molarMass: 403.992,
    hydrationWater: 9, source: 'catalog', evidence: 'verified-identifier',
    provenance: ['https://pubchem.ncbi.nlm.nih.gov/compound/16211566'],
  },
  {
    cid: 11026, cas: '546-68-9', title: 'Isopropóxido de titânio(IV)',
    aliases: ['Titanium(IV) isopropoxide', 'Titanium isopropoxide', 'Isopropoxido de titanio(IV)'],
    formula: 'Ti(OC3H7)4', molarMass: 284.219,
    source: 'catalog', evidence: 'verified-identifier',
    provenance: ['https://pubchem.ncbi.nlm.nih.gov/compound/11026'],
  },
];
