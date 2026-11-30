// Names for common laboratory reagents whose written formulas identify the catalog entry.
const names = {
  H2O: ['Água', 'Water', 'Agua'],
  NaCl: ['Cloreto de sódio', 'Sodium chloride', 'Cloruro de sodio'],
  CaCO3: ['Carbonato de cálcio', 'Calcium carbonate', 'Carbonato de calcio'],
  'Ca(OH)2': ['Hidróxido de cálcio', 'Calcium hydroxide', 'Hidróxido de calcio'],
  'Sr(NO3)2': ['Nitrato de estrôncio', 'Strontium nitrate', 'Nitrato de estroncio'],
  'Fe(NO3)3': ['Nitrato de ferro(III)', 'Iron(III) nitrate', 'Nitrato de hierro(III)'],
  'Fe(NO3)3·9H2O': ['Nitrato de ferro(III) nonahidratado', 'Iron(III) nitrate nonahydrate', 'Nitrato de hierro(III) nonahidratado'],
  'CuSO4·5H2O': ['Sulfato de cobre(II) pentahidratado', 'Copper(II) sulfate pentahydrate', 'Sulfato de cobre(II) pentahidratado'],
  'MgSO4·7H2O': ['Sulfato de magnésio heptahidratado', 'Magnesium sulfate heptahydrate', 'Sulfato de magnesio heptahidratado'],
  'Al2(SO4)3': ['Sulfato de alumínio', 'Aluminium sulfate', 'Sulfato de aluminio'],
};

const languageIndex = language => language.startsWith('es') ? 2 : language.startsWith('en') ? 1 : 0;
const normalizeName = name => name.trim().normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function reagentOptions(language) {
  const index = languageIndex(language);
  return Object.entries(names).map(([formula, labels]) => ({ formula, name: labels[index] }));
}

export function findReagentFormula(name, language) {
  const key = normalizeName(name);
  const matches = reagentOptions(language).filter(option => normalizeName(option.name) === key);
  return matches.length === 1 ? matches[0].formula : null;
}

export function findReagentName(formula, language) {
  const key = formula.replace(/\s/g, '')
    .replace(/[⋅*]/g, '·')
    .replace(/[₀-₉]/g, digit => String('₀₁₂₃₄₅₆₇₈₉'.indexOf(digit)));
  if (!Object.hasOwn(names, key)) return null;
  return names[key][languageIndex(language)];
}
