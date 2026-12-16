const decimalSource = String.raw`(?:\d+(?:[.,]\d*)?|[.,]\d+)`;
const decimal = new RegExp(`^${decimalSource}$`);
const fraction = new RegExp(`^(${decimalSource})\\s*/\\s*(${decimalSource})$`);
const number = text => Number(text.replace(',', '.'));

export function parseRecipeScale(input) {
  const text = input.trim();
  const parts = fraction.exec(text);
  let scale;
  if (parts) {
    const divisor = number(parts[2]);
    if (!Number.isFinite(divisor) || divisor <= 0) return null;
    scale = number(parts[1]) / divisor;
  } else {
    const percent = text.endsWith('%');
    const digits = percent ? text.slice(0, -1).trimEnd() : text;
    if (!decimal.test(digits)) return null;
    scale = number(digits) / (percent ? 100 : 1);
  }
  return Number.isFinite(scale) && scale >= 0 && scale <= 1 ? scale : null;
}

export function syncRecipeScale(input, message) {
  const value = parseRecipeScale(input.value);
  input.setAttribute('aria-invalid', String(value === null));
  message.hidden = value !== null;
  return value;
}

export function calculateRecipeMass({ molarMass, stoichiometricRatio, purity }, scale) {
  if (![molarMass, stoichiometricRatio, purity, scale].every(Number.isFinite) ||
      molarMass <= 0 || stoichiometricRatio < 0 || purity <= 0 || scale < 0) return null;
  const mass = molarMass * stoichiometricRatio * scale / (purity / 100);
  return Number.isFinite(mass) ? Number(mass.toFixed(8)) : null;
}
