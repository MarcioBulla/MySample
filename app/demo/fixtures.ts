export function batches(t: Record<string, string>) {
  return [
    ['V0E8TZK05MDHJYSY', 'QVFD3T8K19E6JTXG', 'J8D00D26S2620YJ6'],
    ['V1GY4B65MYK2J4HP', '6D24BAA7KMR95VPZ', 'RYCV5F44WYQCBZ6Q'],
  ].map(([uid, inspection, archive], index) => {
    const date = '2026-12-' + (17 - index);
    const scale = index ? 0.5 : 1;
    const rows = [
      ['Silica', 'SiO2', 60.083, 0.1, 99.9, 6.015],
      ['Alumina', 'Al2O3', 101.960077, 0.02, 99.5, 2.05],
      ['Zinc oxide', 'ZnO', 81.379, 0.01, 99, 0.822],
    ].map(([reagent, formula, molarMass, stoichiometricRatio, purity, mass]) =>
      ({ reagent, formula, molarMass, stoichiometricRatio, purity, measuredMass: Number(mass) * scale }));
    const peak = index ? 800 : 900;
    const points = [[0,25],[1,500],[2,500],[3,peak],[4,peak],[6,25]]
      .map(([h, temperature]) => ({ time: '0' + h + ':00:00', temperature }));
    const note = (value: string) => ({ type: 'text', value });
    const heading = (value: string) => ({ type: 'heading', value });
    const portion = (value: string, portionUid: string, n: number) =>
      ({ type: 'portion', value, portionUid, tag: 'TAG0' + n, lin: 'LIN0' + n, label_date: date });
    return {
      uid, title: 'TEST-DEMO-00' + (index + 1), group_key: 'test', author: 'M. Bulla',
      label_date: date, tag: 'TAG01', lin: 'LIN01',
      blocks: [
        note(t.material), { type: 'calculation', batchScale: scale, rows },
        heading(t.preparation), note(t.prepared),
        { type: 'furnaceRamp', title: t.cycle, value: JSON.stringify(points) },
        heading(t.cooling), note(t.cooled),
        portion(t.inspection, inspection, 2), note(t.observation), heading(t.followup), note(t.comparison),
        portion(t.archive, archive, 3), note(t.storage),
      ].map((block, i) => ({ ...block, id: 'demo-' + i })),
    };
  });
}
