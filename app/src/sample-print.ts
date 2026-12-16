import { drawFurnaceRamp, type RampCopy } from './furnace-ramp';
import { parseRamp } from '../server/furnace-ramp.mjs';
import { encodeLabelUid } from './label-data-matrix';
import { readRecordLogo } from './record-print-logo';
import { calculateRecipeMass } from './recipe-scale.mjs';
import { scientificBlocks } from '../server/scientific-blocks.mjs';

type PrintableBlock = { tag?: string; lin?: string; label_date?: string; portionUid?: string; type: string; title?: string; name?: string; downloadName?: string; value?: string; batchScale?: number; rows?: Record<string, unknown>[] };

export function sampleAttachmentLink(name: string, base64: string) {
  const link = document.createElement('a');
  link.download = name;
  link.href = `data:application/octet-stream;base64,${base64}`;
  link.textContent = name;
  return link;
}

const headingTags = new Map(Object.entries(scientificBlocks)
  .filter(([, definition]) => definition.level)
  .map(([type, definition]) => [type, `h${definition.level + 1}`]));

export function mountRecordPrint(
  button: HTMLButtonElement,
  form: HTMLFormElement,
  field: (name: string) => HTMLInputElement,
  blocks: () => PrintableBlock[],
  calculator: HTMLTemplateElement,
  copy: Record<string, string>,
  signal: AbortSignal,
  uid: () => string,
) {
  const addText = (parent: HTMLElement, tag: string, value: string) => {
    const element = document.createElement(tag);
    element.textContent = value;
    parent.append(element);
    return element;
  };
  const removeSheet = () => document.getElementById('sample-print-sheet')?.remove();
  const buildSheet = (printing: boolean) => {
    const sheet = document.createElement('article');
    const header = printing ? document.createElement('header') : sheet;
    const content = printing ? document.createElement('div') : sheet;
    const code = form.querySelector<HTMLElement>('[data-note-code]:not([hidden])');
    const title = field('title').value || document.querySelector('main h1')?.textContent || '';
    const metadata = document.createElement('dl');
    if (printing) {
      header.className = 'record-print-header';
      const logoSlot = document.createElement('div');
      logoSlot.className = 'record-print-logo';
      const logo = readRecordLogo();
      if (logo) {
        const image = document.createElement('img');
        image.src = logo;
        image.alt = '';
        logoSlot.append(image);
      }
      header.append(logoSlot, content);
      addText(content, 'h1', title);
      addText(metadata, 'dt', 'NanoID (UID)');
      addText(metadata, 'dd', uid());
      const matrixSlot = document.createElement('div');
      matrixSlot.className = 'record-print-matrix';
      if (/^[0-9A-HJKMNP-TV-Z]{16}$/.test(uid())) {
        const modules = encodeLabelUid(uid());
        const ns = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(ns, 'svg');
        svg.setAttribute('viewBox', `-1 -1 ${modules.length + 2} ${modules.length + 2}`);
        svg.setAttribute('aria-label', 'Data Matrix');
        svg.setAttribute('role', 'img');
        svg.setAttribute('shape-rendering', 'crispEdges');
        const path = document.createElementNS(ns, 'path');
        path.setAttribute('fill', '#000');
        path.setAttribute('d', modules.flatMap((row, y) => row.flatMap((dark, x) => dark ? [`M${x} ${y}h1v1h-1z`] : [])).join(''));
        svg.append(path);
        matrixSlot.append(svg);
      }
      header.append(matrixSlot);
      sheet.append(header);
    }
    if (code && !printing) addText(content, 'p', code.textContent ?? '');
    if (printing) for (const name of ['tag', 'lin', 'label_date', 'author']) {
      const input = field(name);
      if (!input.value && (!printing || !['tag', 'lin'].includes(name))) continue;
      addText(metadata, 'dt', input.labels?.[0]?.textContent?.trim() ?? name);
      addText(metadata, 'dd', input.value);
    }
    if (printing) content.append(metadata);

    const rampUnits = form.querySelectorAll<HTMLButtonElement>('.furnace-ramp-unit');
    let rampIndex = 0;
    for (const block of blocks()) {
      if (block.type === 'image' && block.value) {
        const image = document.createElement('img');
        image.src = block.value;
        image.alt = copy.image;
        sheet.append(image);
      } else if (block.type === 'portion') {
        const section = document.createElement('section');
        section.className = 'sample-portion';
        addText(section, 'h3', copy.portionTitle + ' · ' + block.value);
        if (block.portionUid && !printing) {
          section.id = block.portionUid;
          const anchor = document.createElement('a');
          anchor.href = '?id=' + encodeURIComponent(block.portionUid);
          anchor.title = copy.portionLink;
          anchor.setAttribute('aria-label', copy.portionLink + ' ' + block.portionUid);
          addText(anchor, 'code', block.portionUid);
          section.append(anchor);
        } else if (block.portionUid) {
          addText(section, 'code', block.portionUid);
        }
        const details = document.createElement('dl');
        details.className = 'sample-record-meta';
        for (const key of ['tag', 'lin', 'label_date'] as const) {
          const value = block[key] ?? field(key).value;
          if (!value) continue;
          const pair = document.createElement('div');
          addText(pair, 'dt', field(key).labels![0].firstChild!.textContent ?? key);
          addText(pair, 'dd', value);
          details.append(pair);
        }
        section.append(details);
        sheet.append(section);
      } else if (block.type === 'furnaceRamp') {
        addText(sheet, 'h2', block.title || copy.furnaceRamp);
        sheet.append(drawFurnaceRamp(parseRamp(block.value ?? '[]') ?? [], copy as RampCopy, Number(rampUnits[rampIndex++]?.value)));
      } else if (block.type === 'calculation') {
        const source = calculator.content.querySelector<HTMLElement>('[data-grid-table]');
        const headings: Record<string, string> = JSON.parse(source?.dataset.headings ?? '{}');
        const fields = Object.keys(headings);
        addText(sheet, 'h2', calculator.content.querySelector('h2')?.textContent ?? '');
        const scale = calculator.content.querySelector<HTMLInputElement>('[data-batch-scale]');
        addText(sheet, 'p', `${scale?.labels?.[0]?.textContent?.trim() ?? ''} ${block.batchScale ?? 1}`);
        const table = document.createElement('table');
        const header = table.createTHead().insertRow();
        for (const key of fields) addText(header, 'th', headings[key]);
        const body = table.createTBody();
        for (const values of block.rows ?? []) {
          const row = body.insertRow();
          for (const key of fields) {
            const value = key === 'calculatedMass' ? calculateRecipeMass(values, block.batchScale ?? 1) : values[key];
            row.insertCell().textContent = typeof value === 'number'
              ? value.toLocaleString(document.documentElement.lang, { useGrouping: false, maximumSignificantDigits: 16 })
              : String(value ?? (key === 'calculatedMass' ? '—' : ''));
          }
        }
        sheet.append(table);
      } else if (block.type === 'attachment' && block.name && block.value !== undefined) {
        const fileName = block.downloadName ?? block.name;
        if (printing) addText(sheet, 'p', fileName);
        else sheet.append(sampleAttachmentLink(fileName, block.value));
      } else if ((block.type === 'code' || block.type === 'opaqueMdx') && block.value) {
        const pre = document.createElement('pre');
        addText(pre, 'code', block.value);
        sheet.append(pre);
      } else if (block.value) {
        if (block.type === 'characterization') addText(sheet, 'h3', copy.characterization);
        addText(sheet, headingTags.get(block.type) ?? 'p', block.value);
      }
    }
    if (!printing && sheet.querySelector('.sample-portion')) {
      sheet.className = 'portion-panels stack';
      let panel: HTMLElement | undefined;
      for (const element of Array.from(sheet.children)) {
        if (!panel || element.classList.contains('sample-portion')) {
          panel = document.createElement('section');
          panel.className = 'panel panel-body';
          sheet.append(panel);
        }
        panel.append(element);
      }
    }
    return sheet;
  };
  const makeSheet = () => {
    if (button.disabled) return;
    removeSheet();
    const sheet = buildSheet(true);
    sheet.id = 'sample-print-sheet';
    document.body.append(sheet);
  };
  button.addEventListener('click', async () => {
    const logo = readRecordLogo();
    if (logo) {
      const image = new Image();
      image.src = logo;
      await image.decode().catch(() => {});
    }
    window.print();
  }, { signal });
  window.addEventListener('beforeprint', makeSheet, { signal });
  window.addEventListener('afterprint', removeSheet, { signal });
  signal.addEventListener('abort', removeSheet, { once: true });
  return () => buildSheet(false);
}
