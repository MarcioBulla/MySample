import {
  EditModule, FormatModule, FrozenColumnsModule, KeybindingsModule, MutatorModule,
  ResizeTableModule, Tabulator, ValidateModule,
} from 'tabulator-tables';
import { calculateRecipeMass, parseRecipeScale, syncRecipeScale } from './recipe-scale.mjs';
import type { ColumnDefinition } from 'tabulator-tables';
Tabulator.registerModule([
  EditModule, FormatModule, FrozenColumnsModule, KeybindingsModule, MutatorModule,
  ResizeTableModule, ValidateModule,
]);
export function mountReagentGrid(grid: HTMLElement, rows: Record<string, unknown>[] = [{}, {}, {}]) {
  const host = grid?.querySelector<HTMLElement>('[data-grid-table]');
  const addButton = grid?.querySelector<HTMLButtonElement>('[data-grid-add]');
  const status = grid?.querySelector<HTMLElement>('[data-grid-status]');

  if (host && addButton && status) {
    const headings: Record<string, string> = JSON.parse(host.dataset.headings ?? '{}');
    const removeLabel = host.dataset.removeLabel ?? '';
    const scaleInput = grid.querySelector<HTMLInputElement>('[data-recipe-scale]');
    const scaleError = grid.querySelector<HTMLElement>('[data-recipe-scale-error]');
    const batchScale = grid.querySelector<HTMLInputElement>('[data-batch-scale]');
    const scale = () => {
      if (scaleInput) return parseRecipeScale(scaleInput.value);
      const value = batchScale?.valueAsNumber;
      return value !== undefined && Number.isFinite(value) && value >= 0 ? value : null;
    };
    let nextRowId = rows.length + 1;

    const textColumn = (field: string): ColumnDefinition => ({
      field, title: headings[field], editor: 'input',
    });
    const decimals = new Intl.NumberFormat(document.documentElement.lang, {
      useGrouping: false, maximumSignificantDigits: 16,
    });
    const parseDecimal = (value: unknown) => {
      const raw = String(value ?? '').trim();
      if (!raw) return null;
      if (!/^\+?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:e[+-]?\d+)?$/i.test(raw)) return NaN;
      return Number(raw.replace(',', '.'));
    };
    const numberColumn = (field: string, max = Infinity): ColumnDefinition => ({
      field,
      title: headings[field],
      editor: 'input',
      editorParams: { elementAttributes: { inputmode: 'decimal' } },
      validator: (_cell, input) => {
        const value = parseDecimal(input);
        return value === null || (Number.isFinite(value) && value >= 0 && value <= max);
      },
      mutatorEdit: parseDecimal,
      formatter: cell => {
        const value = cell.getValue();
        return typeof value === 'number' ? decimals.format(value) : '';
      },
      hozAlign: 'right',
    });

    const table = new Tabulator(host, {
      index: 'id',
      layout: 'fitColumns',
      maxHeight: '23rem',
      rowHeight: 42,
      placeholder: host.dataset.emptyLabel,
      data: rows.map((row, index) => ({ ...row, id: index + 1, calculatedMass: calculateRecipeMass(row, scale()) })),
      columnDefaults: { headerSort: false, minWidth: 98, resizable: false, headerWordWrap: true, formatter: 'plaintext' },
      columns: [
        {
          ...textColumn('reagent'),
          formatter(cell) {
            const row = cell.getRow();
            const name = document.createElement('span');
            name.textContent = String(cell.getValue() ?? '');
            const remove = document.createElement('button');
            remove.type = 'button';
            remove.className = 'grid-remove-row';
            remove.setAttribute('aria-label', `${removeLabel} ${row.getIndex()}`);
            remove.title = removeLabel;
            remove.addEventListener('click', async event => {
              event.stopPropagation();
              await row.delete();
              addButton.focus();
            });
            const controls = document.createElement('div');
            controls.className = 'grid-row-controls';
            controls.append(name, remove);
            return controls;
          },
        },
        textColumn('formula'),
        numberColumn('molarMass'),
        numberColumn('stoichiometricRatio'),
        numberColumn('purity', 100),
        {
          title: headings.calculatedMass, field: 'calculatedMass',
          hozAlign: 'right', cssClass: 'grid-calculated-cell', formatter: cell => {
            const mass = cell.getValue();
            return typeof mass === 'number' ? decimals.format(mass) : '—';
          },
        },
        numberColumn('measuredMass'),
      ],
    });

    const refreshMasses = () => {
      const value = scale();
      for (const row of table.getRows()) void row.update({ calculatedMass: calculateRecipeMass(row.getData(), value) });
    };
    if (scaleInput && scaleError) {
      scaleInput.addEventListener('input', () => {
        syncRecipeScale(scaleInput, scaleError);
        refreshMasses();
      });
    }
    batchScale?.addEventListener('input', refreshMasses);
    const lookupResults = document.createElement('div');
    lookupResults.className = 'panel-body actions';
    lookupResults.hidden = true;
    lookupResults.setAttribute('aria-live', 'polite');
    host.after(lookupResults);
    const lang = document.documentElement.lang;
    const messages = lang.startsWith('pt') ? ['Usar sugestão', 'Sem sugestões de reagentes.', 'Consulta indisponível.']
      : lang.startsWith('es') ? ['Usar sugerencia', 'No hay sugerencias de reactivos.', 'Consulta no disponible.']
      : ['Use suggestion', 'No reagent suggestions.', 'Lookup unavailable.'];
    let lookup: AbortController | undefined;
    table.on('cellEdited', async cell => {
      const field = cell.getField();
      if (field !== 'reagent' && field !== 'formula') return;
      lookup?.abort();
      lookupResults.replaceChildren();
      lookupResults.hidden = true;
      const query = String(cell.getValue() ?? '').trim();
      if (import.meta.env.PUBLIC_MYSAMPLE_DEMO === 'true' || query.length < (field === 'formula' ? 1 : 3)) return;
      const row = cell.getRow();
      const original = { ...row.getData() };
      const request = new AbortController();
      lookup = request;
      const direction = field === 'formula' ? 'formula' : 'name';
      try {
        const params = new URLSearchParams({ q: query, direction });
        const response = await fetch('/api/reagents/identify?' + params, { signal: request.signal });
        if (!response.ok) throw new Error('Lookup failed');
        const result = await response.json();
        if (request.signal.aborted || !grid.isConnected) return;
        for (const candidate of result.candidates ?? []) {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'button';
          button.textContent = [messages[0], candidate.title, candidate.formula, candidate.source].filter(Boolean).join(' · ');
          button.addEventListener('click', async () => {
            const current = row.getData();
            if (!table.getRows().includes(row) || current.reagent !== original.reagent ||
                current.formula !== original.formula || current.molarMass !== original.molarMass) return;
            const change = field === 'formula' ? { reagent: candidate.title } : { formula: candidate.formula };
            const molarMass = current.molarMass ?? candidate.molarMass;
            await row.update({ ...change, molarMass, calculatedMass: calculateRecipeMass({ ...current, ...change, molarMass }, scale()) });
            lookupResults.hidden = true;
          });
          lookupResults.append(button);
        }
        if (!lookupResults.childElementCount) lookupResults.textContent = result.status === 'unavailable' ? messages[2] : messages[1];
      } catch {
        if (request.signal.aborted || !grid.isConnected) return;
        lookupResults.textContent = messages[2];
      }
      lookupResults.hidden = false;
    });

    table.on('cellEdited', cell => {
      if (!['molarMass', 'stoichiometricRatio', 'purity'].includes(cell.getField())) return;
      const row = cell.getRow();
      void row.update({ calculatedMass: calculateRecipeMass(row.getData(), scale()) });
    });

    table.on('tableBuilt', () => {
      const holder = host.querySelector('.tabulator-tableholder');
      holder?.setAttribute('role', 'rowgroup');
      holder?.querySelector('.tabulator-table')?.setAttribute('role', 'presentation');
      status.hidden = true;
      addButton.disabled = false;
    });
    addButton.addEventListener('click', async () => {
      const row = await table.addRow({ id: nextRowId++ });
      await row.scrollTo();
      row.getCell('reagent').edit();
    });
    return table;
  }
}
