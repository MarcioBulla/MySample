import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateMolarMass, parseFormulaComposition } from '../src/chemical-formula.mjs';

test('calculates molar mass for element counts and nested groups', () => {
  assert.ok(Math.abs(calculateMolarMass('H2O') - 18.015) < 1e-9);
  assert.ok(Math.abs(calculateMolarMass('Ca(OH)2') - 74.092) < 1e-9);
  assert.ok(Math.abs(calculateMolarMass('K4[Fe(CN)6]') - 368.3462) < 1e-9);
});

test('supports hydrate coefficients, unicode subscripts and charges', () => {
  assert.ok(Math.abs(calculateMolarMass('CuSO4·5H2O') - 249.677) < 1e-9);
  assert.ok(Math.abs(calculateMolarMass('H₂O') - 18.015) < 1e-9);
  assert.ok(Math.abs(calculateMolarMass('Fe³⁺') - 55.845) < 1e-9);
  assert.ok(Math.abs(calculateMolarMass('NH4+') - 18.039) < 1e-9);
});

test('returns null for blank, unknown or malformed formulas', () => {
  for (const formula of ['', 'Xx2', 'Ca(OH', 'H0', 'H2O!']) {
    assert.equal(calculateMolarMass(formula), null, formula);
  }
});

test('uses the project atomic masses for synthesis reagents', () => {
  for (const [formula, expected] of [
    ['H2O', 18.015], ['Fe(NO3)3', 241.857], ['Fe(NO3)3·9H2O', 403.992],
    ['Sr(NO3)2', 211.628], ['Ti(OC3H7)4', 284.219], ['CuSO4·5H2O', 249.677],
    ['MgSO4·7H2O', 246.466], ['Ca(OH)2', 74.092], ['Al2(SO4)3', 342.131077],
    [' K4 [ Fe (CN)6 ] · 12 H2O · 2 NaCl ', 701.40573856],
    ['C12H22O11', 342.297],
  ]) {
    assert.ok(Math.abs(calculateMolarMass(formula) - expected) < 0.0005, formula);
  }
});

test('rejects decimal counts, broken tokens and invalid trailing components', () => {
  for (const formula of ['H2.5O', 'H2,5O', 'CuSO4.5H2O', 'N aCl', 'H1 2O',
    'Fe(NO3)3·9Xx', 'H2O·', 'H2O··NaCl', 'K4[Fe(CN]6)', 'Na[]', 'Na·0H2O']) {
    assert.equal(calculateMolarMass(formula), null, formula);
  }
});

test('accepts interchangeable hydrate separators and component-local coefficients', () => {
  for (const [salt, water, expected] of [
    ['Fe(NO3)3', 9, 403.992], ['CuSO4', 5, 249.677], ['MgSO4', 7, 246.466],
    ['Ca(OH)2', 12, 290.272],
  ]) {
    for (const separator of ['·', '*']) {
      assert.ok(Math.abs(calculateMolarMass(`${salt}${separator}${water}H2O`) - expected) < 0.0005);
    }
  }
  assert.equal(calculateMolarMass('NaCl * 12 H2O · 2 H2O'), calculateMolarMass('NaCl·14H2O'));
  for (const formula of ['*H2O', 'H2O*', 'H2O**NaCl', 'H2O*2', 'H2O*9Xx', '2*3', '(Na*Cl)']) {
    assert.equal(calculateMolarMass(formula), null, formula);
  }
});

test('expands elemental composition while preserving explicit hydrate count', () => {
  const hydrated = parseFormulaComposition('Fe(NO3)3*9H2O');
  assert.deepEqual(hydrated, {
    elements: { Fe: 1, N: 3, O: 18, H: 18 },
    hydrationWater: 9,
    molecularFormula: 'FeH18N3O18',
  });
  assert.equal(parseFormulaComposition('Fe(NO3)3·9H2O').molecularFormula, hydrated.molecularFormula);
  assert.equal(parseFormulaComposition('FeH18N3O18').hydrationWater, 0);
  assert.equal(parseFormulaComposition('K4[Fe(CN)6]').molecularFormula, 'C6FeK4N6');
  assert.equal(parseFormulaComposition('Fe(NO3)3·9Xx'), null);
});
