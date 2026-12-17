import { drawFurnaceRamp, type RampCopy } from './furnace-ramp';
import { parseRamp } from '../server/furnace-ramp.mjs';
import { encodeLabelUid } from './label-data-matrix';
import { readRecordLogo } from './record-print-logo';
import { calculateRecipeMass } from './recipe-scale.mjs';
import { scientificBlocks } from '../server/scientific-blocks.mjs';

import QRCode from 'qrcode';
import MarkdownIt from 'markdown-it';
import renderMath from 'katex/contrib/auto-render';
import 'katex/dist/katex.min.css';

const markdown = new MarkdownIt({ html: false, breaks: true, linkify: false });
// Never fetch external images or execute arbitrary MDX in an authenticated sheet.
markdown.disable('image');
markdown.validateLink = (href) => /^(https?:|mailto:|[/?#])/i.test(href);

function symbol(bits: { size: number; data: ArrayLike<number> }, quiet: number) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const side = bits.size + quiet * 2;
  svg.setAttribute('viewBox', '0 0 ' + side + ' ' + side);
  svg.setAttribute('shape-rendering', 'crispEdges');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  let commands = '';
  for (let i = 0; i < bits.data.length; i++) {
    if (bits.data[i])
      commands += 'M' + (quiet + (i % bits.size)) + ' ' + (quiet + Math.floor(i / bits.size)) + 'h1v1h-1z';
  }
  path.setAttribute('d', commands);
  path.setAttribute('fill', '#000');
  svg.append(path);
  return svg;
}

function matrix(id: string) {
  const rows = encodeLabelUid(id);
  return symbol({ size: rows.length, data: rows.flat().map(Number) }, 1);
}
type PrintableBlock = {
  tag?: string;
  lin?: string;
  label_date?: string;
  portionUid?: string;
  type: string;
  title?: string;
  name?: string;
  downloadName?: string;
  value?: string;
  batchScale?: number;
  rows?: Record<string, unknown>[];
};

export function sampleAttachmentLink(name: string, base64: string) {
  const link = document.createElement('a');
  link.download = name;
  link.href = `data:application/octet-stream;base64,${base64}`;
  link.textContent = name;
  return link;
}

const headingTags = new Map(
  Object.entries(scientificBlocks)
    .filter(([, definition]) => definition.level)
    .map(([type, definition]) => [type, `h${definition.level + 1}`]),
);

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
  const renderBlocks = (sheet: HTMLElement, parts: PrintableBlock[], startPortion: (part: PrintableBlock) => HTMLElement) => {
    const rampUnits = form.querySelectorAll<HTMLButtonElement>('.furnace-ramp-unit');
    let rampIndex = 0;
    for (const block of parts) {
      if (block.type === 'portion') {
        if (block.portionUid) sheet = startPortion(block);
      } else if (block.type === 'image' && block.value) {
        const image = new Image();
        image.src = block.value;
        image.alt = copy.image;
        sheet.append(image);
      } else if (block.type === 'furnaceRamp') {
        addText(sheet, 'h2', block.title || copy.furnaceRamp);
        sheet.append(
          drawFurnaceRamp(
            parseRamp(block.value ?? '[]') ?? [],
            copy as RampCopy,
            Number(rampUnits[rampIndex++]?.value),
          ),
        );
      } else if (block.type === 'calculation') {
        const source = calculator.content.querySelector<HTMLElement>('[data-grid-table]');
        const headings: Record<string, string> = JSON.parse(source?.dataset.headings ?? '{}');
        const fields = Object.keys(headings);
        addText(sheet, 'h2', calculator.content.querySelector('h2')?.textContent ?? '');
        const scale = calculator.content.querySelector<HTMLInputElement>('[data-batch-scale]');
        addText(sheet, 'p', `${scale?.closest('label')?.textContent?.trim() ?? ''} ${block.batchScale ?? 1}`);
        const table = document.createElement('table');
        const header = table.createTHead().insertRow();
        for (const key of fields) addText(header, 'th', headings[key]);
        const body = table.createTBody();
        for (const values of block.rows ?? []) {
          const row = body.insertRow();
          for (const key of fields) {
            const value =
              key === 'calculatedMass' ? calculateRecipeMass(values, block.batchScale ?? 1) : values[key];
            row.insertCell().textContent =
              typeof value === 'number'
                ? value.toLocaleString(document.documentElement.lang, {
                    useGrouping: false,
                    maximumSignificantDigits: 16,
                  })
                : String(value ?? (key === 'calculatedMass' ? '—' : ''));
          }
        }
        sheet.append(table);
      } else if (block.type === 'attachment' && block.name && block.value !== undefined) {
        sheet.append(sampleAttachmentLink(block.downloadName ?? block.name, block.value));
      } else if (block.type === 'code' && block.value) {
        addText(addText(sheet, 'pre', ''), 'code', block.value);
      } else if ((block.type === 'text' || block.type === 'opaqueMdx') && block.value) {
        const body = document.createElement('div');
        body.innerHTML = markdown.render(block.value);
        renderMath(body, {
          trust: false,
          throwOnError: false,
          maxExpand: 500,
          maxSize: 20,
          delimiters: [
            { left: '$$', right: '$$', display: true },
            { left: '$', right: '$', display: false },
          ],
        });
        sheet.append(...body.childNodes);
      } else if (block.value) {
        if (block.type === 'characterization') addText(sheet, 'h3', copy.characterization);
        addText(sheet, headingTags.get(block.type) ?? 'p', block.value);
      }
    }
  };
  const buildReadView = () => {
    const root = document.createElement('article');
    const parts = blocks();
    const hasPortions = parts.some(block => block.type === 'portion' && block.portionUid);
    if (hasPortions) root.className = 'portion-panels stack';
    const panel = () => {
      const container = document.createElement('section');
      container.className = 'panel panel-body';
      root.append(container);
      return container;
    };
    const main = hasPortions ? panel() : root;
    renderBlocks(main, parts, block => {
      const container = panel();
      const section = document.createElement('section');
      section.className = 'sample-portion';
      section.id = block.portionUid!;
      addText(section, 'h3', copy.portionTitle + ' · ' + block.value);
      const anchor = document.createElement('a');
      anchor.href = '?id=' + encodeURIComponent(section.id);
      anchor.title = copy.portionLink;
      anchor.setAttribute('aria-label', copy.portionLink + ' ' + section.id);
      addText(anchor, 'code', section.id);
      section.append(anchor);
      const details = addText(section, 'dl', '');
      details.className = 'sample-record-meta';
      for (const key of ['tag', 'lin', 'label_date'] as const) {
        const value = block[key] ?? field(key).value;
        if (!value) continue;
        const pair = addText(details, 'div', '');
        addText(pair, 'dt', field(key).labels![0].firstChild!.textContent ?? key);
        addText(pair, 'dd', value);
      }
      container.append(section);
      return container;
    });
    if (hasPortions && !main.childElementCount) main.remove();
    return root;
  };
  const buildSheet = () => {
    const root = document.createElement('article');
    root.className = 'scientific-sheet';
    const name = field('title').value;
    const mainId = uid();
    const url = new URL(location.href);
    url.search = '';
    url.hash = '';
    url.searchParams.set('id', mainId);
    const header = document.createElement('header');
    header.className = 'sheet-header';
    const logo = readRecordLogo();
    if (logo) {
      const image = new Image();
      image.src = logo;
      image.alt = '';
      header.append(image);
    }
    const address = addText(header, 'a', '') as HTMLAnchorElement;
    address.href = url.href;
    addText(address, 'strong', copy.sheetTitle);
    addText(address, 'span', url.origin);
    const qr = addText(header, 'a', '') as HTMLAnchorElement;
    qr.href = url.href;
    qr.setAttribute('aria-label', copy.openRecord);
    qr.append(symbol(QRCode.create(url.href).modules, 4));
    root.append(header);

    const parts = blocks();
    const portions = parts.filter((b) => b.type === 'portion' && b.portionUid);
    const link = (parent: HTMLElement, id: string, value: string) => {
      const anchor = addText(parent, 'a', value) as HTMLAnchorElement;
      anchor.href = '?id=' + encodeURIComponent(id);
      return anchor;
    };
    const identity = (part?: PrintableBlock) => {
      const section = document.createElement('section');
      root.append(section);
      section.id = part?.portionUid ?? mainId;
      section.className = part ? 'sample-portion' : 'sheet-main';
      const head = addText(section, 'div', '');
      head.className = 'sheet-identity';
      addText(head, part ? 'h2' : 'h1', part ? name + ' · ' + part.value : name);
      link(head, section.id, section.id);
      head.append(matrix(section.id));
      const meta = addText(section, 'dl', '');
      for (const key of part ? ['tag', 'lin', 'label_date'] : ['tag', 'lin', 'label_date', 'author']) {
        const value = part ? part[key as 'tag' | 'lin' | 'label_date'] : field(key).value;
        if (!value) continue;
        const pair = addText(meta, 'div', '');
        addText(pair, 'dt', field(key).labels![0].firstChild!.textContent!.trim());
        addText(pair, 'dd', value).className = 'sheet-' + key;
      }
      const notes = addText(section, 'div', '');
      notes.className = 'sheet-notes';
      return notes;
    };
    const main = identity();
    renderBlocks(main, parts, identity);
    for (const notes of root.querySelectorAll('.sheet-notes')) {
      if (!notes.childElementCount) continue;
      const heading = document.createElement('h3');
      heading.textContent = notes === main ? copy.sampleNotes : copy.notes;
      notes.prepend(heading);
    }
    if (portions.length) {
      const list = addText(main.parentElement!, 'nav', '');
      list.className = 'sheet-links';
      addText(list, 'h3', copy.linkedRecords);
      for (const part of portions) {
        const row = link(list, part.portionUid!, '');
        addText(row, 'strong', part.value!);
        addText(row, 'code', part.portionUid!);
        const tag = part.tag;
        if (tag) addText(row, 'span', 'TAG  ' + tag);
      }
      const origin = document.createElement('aside');
      origin.className = 'sheet-origin';
      addText(origin, 'strong', copy.origin);
      link(origin, mainId, name);
      addText(origin, 'code', mainId);
      main.parentElement!.after(origin);
    }
    return root;
  };
  button.addEventListener(
    'click',
    async () => {
      if (!form.hidden || !uid()) return;
      button.disabled = true;
      try {
        const snapshot = buildSheet();
        const { exportSheet } = await import('./sheet-pdf');
        await exportSheet(snapshot);
      } catch {
        form.parentElement!.querySelector('[data-note-status]')!.textContent = copy.exportError;
      } finally {
        button.disabled = !form.hidden;
      }
    },
    { signal },
  );
  return buildReadView;
}
