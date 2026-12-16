const atomicMass = {
  H: 1.008, He: 4.002602, Li: 6.94, Be: 9.0121831, B: 10.81, C: 12.011,
  N: 14.007, O: 15.999, F: 18.998403163, Ne: 20.1797, Na: 22.98976928,
  Mg: 24.305, Al: 26.9815385, Si: 28.085, P: 30.973761998, S: 32.06,
  Cl: 35.45, Ar: 39.948, K: 39.0983, Ca: 40.078, Sc: 44.955908,
  Ti: 47.867, V: 50.9415, Cr: 51.9961, Mn: 54.938044, Fe: 55.845,
  Co: 58.933194, Ni: 58.6934, Cu: 63.546, Zn: 65.38, Ga: 69.723,
  Ge: 72.630, As: 74.921595, Se: 78.971, Br: 79.904, Kr: 83.798,
  Rb: 85.4678, Sr: 87.62, Y: 88.90584, Zr: 91.224, Nb: 92.90637,
  Mo: 95.95, Tc: 98, Ru: 101.07, Rh: 102.90550, Pd: 106.42, Ag: 107.8682,
  Cd: 112.414, In: 114.818, Sn: 118.710, Sb: 121.760, Te: 127.60,
  I: 126.90447, Xe: 131.293, Cs: 132.90545196, Ba: 137.327,
  La: 138.90547, Ce: 140.116, Pr: 140.90766, Nd: 144.242, Pm: 145, Sm: 150.36,
  Eu: 151.964, Gd: 157.25, Tb: 158.92535, Dy: 162.500, Ho: 164.93033,
  Er: 167.259, Tm: 168.93422, Yb: 173.045, Lu: 174.9668, Hf: 178.49,
  Ta: 180.94788, W: 183.84, Re: 186.207, Os: 190.23, Ir: 192.217,
  Pt: 195.084, Au: 196.966569, Hg: 200.592, Tl: 204.38, Pb: 207.2,
  Bi: 208.98040, Po: 209, At: 210, Rn: 222, Fr: 223, Ra: 226, Ac: 227,
  Th: 232.0377, Pa: 231.03588, U: 238.02891, Np: 237, Pu: 244, Am: 243,
  Cm: 247, Bk: 247, Cf: 251, Es: 252, Fm: 257, Md: 258, No: 259, Lr: 266,
  Rf: 267, Db: 268, Sg: 269, Bh: 270, Hs: 277, Mt: 278, Ds: 281, Rg: 282,
  Cn: 285, Nh: 286, Fl: 289, Mc: 290, Lv: 293, Ts: 294, Og: 294,
};

const normalizeFormula = formula => formula
  .replace(/[₀-₉]/g, digit => String('₀₁₂₃₄₅₆₇₈₉'.indexOf(digit)))
  .replace(/([⁰¹²³⁴⁵⁶⁷⁸⁹]+)([⁺⁻])/g, (_, digits, sign) => `^${digits.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, digit => String('⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(digit)))}${sign === '⁺' ? '+' : '-'}`)
  .replace(/[₊⁺]/g, '+')
  .replace(/[₋⁻]/g, '-')
  .replace(/[⋅·]/g, '·');

/** Parse the element counts without discarding explicit hydrate components. */
export function parseFormulaComposition(value) {
  if (typeof value !== 'string' || value.length > 160) return null;
  let formula = normalizeFormula(value.trim()).replace(/\((?:aq|s|l|g)\)$/i, '');
  formula = formula.replace(/(?:\^\d*[+-]|[+-])$/, '');
  if (!formula) return null;
  const elements = {};
  let hydrationWater = 0;
  const segments = formula.split(/[·*]/);
  if (segments.some(segment => !segment.trim())) return null;
  for (let index = 0; index < segments.length; index++) {
    const segment = segments[index];
    let cursor = 0;
    const skipSpace = () => { while (/\s/.test(segment[cursor] ?? '') && cursor < segment.length) cursor++; };
    const number = () => {
      skipSpace();
      const start = cursor;
      while (/\d/.test(segment[cursor] ?? '') && cursor < segment.length) cursor++;
      const count = start === cursor ? 1 : Number(segment.slice(start, cursor));
      return Number.isSafeInteger(count) && count > 0 ? count : null;
    };
    const multiplier = number();
    if (multiplier === null) return null;
    const parseGroup = (close = null, depth = 0) => {
      if (depth > 32) return null;
      const counts = {};
      let terms = 0;
      while (cursor < segment.length) {
        skipSpace();
        if (cursor >= segment.length) break;
        const char = segment[cursor];
        if (char === ')' || char === ']') {
          if (char !== close) return null;
          cursor++;
          return terms ? counts : null;
        }
        if (char === '(' || char === '[') {
          const nestedClose = char === '(' ? ')' : ']';
          cursor++;
          const nested = parseGroup(nestedClose, depth + 1);
          const factor = number();
          if (!nested || factor === null) return null;
          for (const [symbol, count] of Object.entries(nested)) counts[symbol] = (counts[symbol] ?? 0) + count * factor;
          terms++;
        } else if (/[A-Z]/.test(char)) {
          const start = cursor++;
          if (/[a-z]/.test(segment[cursor] ?? '')) cursor++;
          const symbol = segment.slice(start, cursor);
          if (!Object.hasOwn(atomicMass, symbol)) return null;
          const count = number();
          if (count === null) return null;
          counts[symbol] = (counts[symbol] ?? 0) + count;
          terms++;
        } else return null;
      }
      return close === null && terms ? counts : null;
    };
    const part = parseGroup();
    if (!part || cursor !== segment.length) return null;
    for (const [symbol, count] of Object.entries(part)) elements[symbol] = (elements[symbol] ?? 0) + count * multiplier;
    if (index > 0 && part.H === 2 && part.O === 1 && Object.keys(part).length === 2) hydrationWater += multiplier;
  }
  return { elements, hydrationWater, molecularFormula: hillFormula(elements) };
}

function hillFormula(elements) {
  const symbols = Object.keys(elements);
  const order = symbols.includes('C')
    ? ['C', 'H', ...symbols.filter(symbol => symbol !== 'C' && symbol !== 'H').sort()]
    : [symbols[0], ...(symbols.includes('H') && symbols[0] !== 'H' ? ['H'] : []), ...symbols.filter(symbol => symbol !== symbols[0] && symbol !== 'H').sort()];
  return order.filter(symbol => elements[symbol] > 0).map(symbol => `${symbol}${elements[symbol] === 1 ? '' : elements[symbol]}`).join('');
}

// formula   := component (("·" | "*") component)*
/* component := integer? term+
   term      := (element | "(" term+ ")" | "[" term+ "]") integer?
   Spaces may separate tokens, but cannot join digits or element symbols.
   Decimal counts and ASCII dots are not part of the formula grammar. */
/** Return the formula mass in g/mol, or null for invalid or unsupported input. */
export function calculateMolarMass(value) {
  if (typeof value !== 'string') return null;
  let formula = normalizeFormula(value.trim());
  if (!formula) return null;

  formula = formula.replace(/\((?:aq|s|l|g)\)$/i, '');
  formula = formula.replace(/(?:\^\d*[+-]|[+-])$/, '');
  if (!formula) return null;

  const segments = formula.split(/[·*]/);
  if (segments.some(segment => !segment)) return null;

  const parseSegment = segment => {
    let cursor = 0;
    const skipSpace = () => {
      while (cursor < segment.length && /\s/.test(segment[cursor])) cursor++;
    };
    const readNumber = () => {
      skipSpace();
      const start = cursor;
      while (cursor < segment.length && /\d/.test(segment[cursor])) cursor++;
      return start === cursor ? 1 : Number(segment.slice(start, cursor));
    };
    const parseGroup = (expectedClose, depth = 0) => {
      if (depth > 64) return null;
      let mass = 0;
      let terms = 0;
      while (cursor < segment.length) {
        skipSpace();
        if (cursor === segment.length) break;
        const char = segment[cursor];
        if (char === ')' || char === ']') {
          if (char !== expectedClose) return null;
          cursor++;
          return terms ? mass : null;
        }
        if (char === '(' || char === '[') {
          const close = char === '(' ? ')' : ']';
          cursor++;
          const nestedMass = parseGroup(close, depth + 1);
          if (nestedMass === null) return null;
          const count = readNumber();
          if (!Number.isSafeInteger(count) || count < 1) return null;
          mass += nestedMass * count;
          terms++;
          continue;
        }
        if (/[A-Z]/.test(char)) {
          const start = cursor++;
          if (cursor < segment.length && /[a-z]/.test(segment[cursor])) cursor++;
          const symbol = segment.slice(start, cursor);
          if (!Object.hasOwn(atomicMass, symbol)) return null;
          const count = readNumber();
          if (!Number.isSafeInteger(count) || count < 1) return null;
          mass += atomicMass[symbol] * count;
          terms++;
          continue;
        }
        return null;
      }
      return expectedClose === null && terms ? mass : null;
    };

    const coefficient = readNumber();
    if (!Number.isSafeInteger(coefficient) || coefficient < 1) return null;
    const groupMass = parseGroup(null);
    return groupMass !== null && cursor === segment.length ? groupMass * coefficient : null;
  };

  let total = 0;
  for (const segment of segments) {
    const mass = parseSegment(segment);
    if (mass === null) return null;
    total += mass;
  }
  return Number.isFinite(total) && total > 0 ? Number(total.toFixed(8)) : null;
}
