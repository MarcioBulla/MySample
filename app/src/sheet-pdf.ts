import { readRecordLogo, prepareRecordLogo } from './record-print-logo';
// Loaded only on export. The reader DOM is the shared, inert representation of saved MDX.
import pdfMake from 'pdfmake/build/pdfmake';
import fonts from 'pdfmake/build/vfs_fonts';
import { toPng } from 'html-to-image';

const teal = '#00645f',
  muted = '#526c7e',
  ink = '#182e3c';
const width = 511;
const rule = (color = '#b3c6cd') => ({
  canvas: [{ type: 'line', x1: 0, x2: width, y1: 0, y2: 0, lineWidth: 0.65, lineColor: color }],
});
const mono = { font: 'Mono', fontSize: 9, color: muted };
const title = { bold: true, fontSize: 14, margin: [0, 10, 0, 6] };
const text = (node: Element) => node.textContent ?? '';
const wrap = (value: string) => value.replace(/\S{22}(?=\S)/gu, '$&\u200b');
const symbol = (svg: Element, size = 34) => ({ svg: svg.outerHTML, width: size, height: size });
const link = (a: Element) => (a as HTMLAnchorElement).href;
const metadata = (dl: Element) => ({
  columns: Array.from(dl.children, (pair) => ({
    stack: [
      { text: text(pair.firstElementChild!), color: muted, fontSize: 8 },
      {
        text: wrap(text(pair.lastElementChild!)),
        margin: [0, 3, 0, 0],
        ...(pair.querySelector('.sheet-author') ? { bold: true } : { ...mono, color: ink }),
      },
    ],
  })),
  columnGap: 8,
  margin: [0, 6, 0, 8],
});

async function picture(image: HTMLImageElement) {
  await image.decode();
  if (/^data:image\/(png|jpeg);/.test(image.src)) return image.src;
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  canvas.getContext('2d')!.drawImage(image, 0, 0);
  return canvas.toDataURL();
}

async function equation(node: Element) {
  const box = document.createElement('div');
  box.style.cssText =
    'display:inline-block;background:white;color:black;padding:4px;font-size:16px;position:absolute;left:-10000px;top:0';
  box.append(node.cloneNode(true));
  document.body.append(box);
  try {
    await document.fonts.ready;
    return {
      image: await toPng(box, { pixelRatio: 3, style: { position: 'static', left: 'auto', top: 'auto' } }),
      fit: [Math.min(width, box.offsetWidth * 0.75), 500],
      margin: [0, 3, 0, 5],
    };
  } finally {
    box.remove();
  }
}

function inline(node: Node) {
  const runs: Array<Record<string, unknown>> = [];
  function visit(child: Node, inherited: Record<string, unknown>) {
    if (child.nodeType === Node.TEXT_NODE) {
      runs.push({ ...inherited, text: wrap(child.textContent || '') });
      return;
    }
    if (!(child instanceof HTMLElement)) return;
    const style = { ...inherited };
    if (child.matches('br')) {
      runs.push({ text: '\n' });
      return;
    }
    if (child.matches('.katex')) {
      runs.push({ text: child.querySelector('annotation')?.textContent ?? '', italics: true });
      return;
    }
    if (child.matches('a')) Object.assign(style, { link: link(child), color: teal, decoration: 'underline' });
    if (child.matches('strong')) style.bold = true;
    if (child.matches('em')) style.italics = true;
    if (child.matches('code')) Object.assign(style, mono);
    child.childNodes.forEach((n) => visit(n, style));
  }
  visit(node, {});
  return { text: runs };
}

async function content(el: Element): Promise<any> {
  if (el.matches('img'))
    return { image: await picture(el as HTMLImageElement), fit: [width, 550], margin: [0, 6, 0, 6] };
  if (el.matches('table')) {
    const rows = Array.from((el as HTMLTableElement).rows, (r) =>
      Array.from(r.cells, (c) => ({ ...inline(c), bold: c.tagName === 'TH' })),
    );
    if (!rows.length) return [];
    return {
      table: { headerRows: 1, widths: rows[0].map(() => '*'), body: rows },
      layout: 'lightHorizontalLines',
      fontSize: 8,
      margin: [0, 6, 0, 8],
    };
  }
  if (el.matches('.furnace-ramp-chart')) {
    const svg = el.querySelector('svg');
    if (!svg) return { text: text(el) };
    return { svg: svg.outerHTML.replaceAll('currentColor', ink), width, margin: [0, 4, 0, 8] };
  }
  if (el.matches('a[download]')) return { text: text(el), color: muted, margin: [0, 5, 0, 5] };
  if (el.matches('ul,ol')) return { [el.localName]: Array.from(el.children, inline), margin: [0, 4, 0, 6] };
  if (el.matches('pre')) return { ...mono, text: wrap(text(el)), margin: [0, 4, 0, 6] };
  if (el.querySelector('.katex-display')) {
    const stack = [];
    for (const child of el.childNodes)
      stack.push(
        child instanceof Element && (child.matches('.katex-display') || child.querySelector('.katex-display'))
          ? await equation(child)
          : inline(child),
      );
    return stack;
  }
  return { ...inline(el), ...(el.matches('h1,h2,h3,h4,h5,h6') ? title : { margin: [0, 3, 0, 5] }) };
}

// Measure actual ink, including for logos already saved with a large blank artboard.
async function logoBounds(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  const canvas = document.createElement('canvas');
  const w = (canvas.width = image.naturalWidth),
    h = (canvas.height = image.naturalHeight);
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, w, h).data;
  let x = w,
    y = h,
    right = 0,
    bottom = 0;
  for (let i = 0; i < w * h; i++) {
    const j = i * 4;
    if (pixels[j + 3] < 5 || Math.min(pixels[j], pixels[j + 1], pixels[j + 2]) > 250) continue;
    const col = i % w,
      row = Math.floor(i / w);
    x = Math.min(x, col);
    y = Math.min(y, row);
    right = Math.max(right, col + 1);
    bottom = Math.max(bottom, row + 1);
  }
  if (right === 0) return { canvas, x: 0, y: 0, width: w, height: h };
  x = Math.max(0, x - 1);
  y = Math.max(0, y - 1);
  return { canvas, x, y, width: Math.min(w, right + 1) - x, height: Math.min(h, bottom + 1) - y };
}

function headerLogo(
  logo: NonNullable<Awaited<ReturnType<typeof readRecordLogo>>>,
  bounds: Awaited<ReturnType<typeof logoBounds>>,
) {
  const { canvas, x, y, width: w, height: h } = bounds;
  const scale = Math.min(100 / w, 48 / h);
  const layout = { width: w * scale, height: h * scale, margin: [0, (48 - h * scale) / 2, 0, 0] };
  if (logo.svg) {
    const svg = new DOMParser().parseFromString(logo.svg, 'image/svg+xml').documentElement;
    const box = (svg as unknown as SVGSVGElement).viewBox.baseVal;
    if (box.width && Math.abs(box.width / box.height - canvas.width / canvas.height) < 0.01) {
      const dx = box.width / canvas.width,
        dy = box.height / canvas.height;
      svg.setAttribute('viewBox', [box.x + x * dx, box.y + y * dy, w * dx, h * dy].join(' '));
      svg.setAttribute('width', String(w));
      svg.setAttribute('height', String(h));
      return { ...layout, svg: svg.outerHTML };
    }
  }
  const crop = document.createElement('canvas');
  crop.width = w;
  crop.height = h;
  crop.getContext('2d')!.drawImage(canvas, -x, -y);
  return { ...layout, image: crop.toDataURL() };
}

export async function exportSheet(root: HTMLElement) {
  const main = root.querySelector<HTMLElement>('.sheet-main')!;
  const name = text(main.querySelector('h1')!);
  const address = root.querySelector<HTMLAnchorElement>('.sheet-header a')!;
  const demo = import.meta.env.PUBLIC_MYSAMPLE_DEMO === 'true';
  const logo = demo
    ? await prepareRecordLogo(new File([await (await fetch('/MySample/logo.svg')).blob()], 'logo.svg'))
    : await readRecordLogo();
  const bounds = logo && (await logoBounds(logo.preview));
  const brand = logo && bounds && !logo.vector ? headerLogo(logo, bounds) : null;
  const qr = symbol(root.querySelector('.sheet-header svg')!, 48);
  const dm = symbol(main.querySelector('.sheet-identity svg')!);
  const response = await fetch(demo ? '/MySample/fonts/jetbrains-mono.ttf' : '/fonts/jetbrains-mono.ttf');
  if (!response.ok) throw new Error('Sheet font unavailable');
  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  const vfs = { ...fonts, 'Mono.ttf': btoa(binary) };
  const family = {
    Roboto: {
      normal: 'Roboto-Regular.ttf',
      bold: 'Roboto-Medium.ttf',
      italics: 'Roboto-Italic.ttf',
      bolditalics: 'Roboto-MediumItalic.ttf',
    },
    Mono: { normal: 'Mono.ttf', bold: 'Mono.ttf', italics: 'Mono.ttf', bolditalics: 'Mono.ttf' },
  };
  const body: any[] = [];
  for (const section of root.querySelectorAll<HTMLElement>('section.sheet-main,section.sample-portion')) {
    const primary = section === main;
    const origin = section.previousElementSibling;
    const head = section.querySelector('.sheet-identity')!;
    const dl = section.querySelector('dl')!;
    const heading: any[] = [];
    if (origin?.matches('.sheet-origin')) {
      heading.push(
        { text: text(origin.children[0]).toUpperCase(), color: teal, bold: true, fontSize: 9 },
        {
          text: [
            { text: wrap(name), bold: true, link: address.href },
            { text: '   ' + main.id, ...mono },
          ],
          margin: [0, 3, 0, 10],
        },
        rule(teal),
      );
    }
    heading.push({
      columns: [
        ...(primary ? [{ width: 34, text: '' }] : []),
        {
          width: '*',
          alignment: primary ? 'center' : 'left',
          stack: [
            {
              text: wrap(text(head.children[0])),
              fontSize: primary ? (name.length > 80 ? 18 : 24) : 16,
              bold: true,
            },
            { text: section.id, ...mono, link: link(head.children[1]), margin: [0, 3, 0, 0] },
          ],
        },
        symbol(head.querySelector('svg')!),
      ],
      margin: [0, 10, 0, 10],
    });
    if (dl.children.length) heading.push(rule(), metadata(dl), rule());
    body.push({
      stack: heading,
      unbreakable: true,
      ...(origin?.matches('.sheet-origin') ? { pageBreak: 'before' } : {}),
    });
    const notes = Array.from(section.querySelector('.sheet-notes')!.children);
    for (let i = 0; i < notes.length; i++) {
      const item = await content(notes[i]);
      if (notes[i + 1]?.matches('.furnace-ramp-chart'))
        body.push({ unbreakable: true, stack: [item, await content(notes[++i])] });
      else body.push(item);
    }
    const list = section.querySelector('.sheet-links');
    if (list) {
      body.push({ text: text(list.children[0]), ...title }, rule());
      for (const row of list.querySelectorAll('a'))
        body.push({
          unbreakable: true,
          stack: [
            { text: wrap(text(row.children[0])), link: row.href, bold: true, margin: [0, 6, 0, 2] },
            {
              text: Array.from(row.children).slice(1).map(text).join('   ·   '),
              ...mono,
              link: row.href,
              margin: [0, 0, 0, 6],
            },
            rule(),
          ],
        });
    }
    if (!primary) body.push(rule(teal));
  }
  const doc = {
    pageSize: 'A4',
    pageMargins: [42, 88, 42, 78],
    defaultStyle: { fontSize: 10.5, color: ink, lineHeight: 1.15 },
    info: { title: name },
    header: () => ({
      margin: [42, 20, 42, 0],
      stack: [
        {
          columns: [
            ...(brand ? [{ ...brand }] : []),
            {
              width: '*',
              alignment: 'right',
              margin: [0, 10, 10, 0],
              stack: [
                { text: text(address.children[0]).toUpperCase(), bold: true, color: teal },
                { text: address.origin, link: address.href, color: muted, fontSize: 9 },
              ],
            },
            { ...qr, link: address.href },
          ],
          margin: [0, 0, 0, 9],
        },
        rule(teal),
      ],
    }),
    footer: (current: number, total: number) => ({
      margin: [42, 5, 42, 0],
      stack: [
        rule(),
        {
          columns: [
            { ...dm },
            {
              text: wrap(name) + '   ·   ' + main.id,
              ...mono,
              fontSize: name.length > 80 ? 6 : 8,
              margin: [8, 7, 4, 0],
            },
            {
              text: current + '/' + total,
              width: 58,
              alignment: 'right',
              fontSize: 9,
              color: muted,
              margin: [0, 8, 0, 0],
            },
          ],
          margin: [0, 7, 0, 0],
        },
      ],
    }),
    content: body,
  };
  const generated = pdfMake.createPdf(doc, undefined, family, vfs);
  if (!logo?.vector || !bounds) {
    await new Promise<void>((resolve) => generated.download(main.id + '.pdf', resolve));
    return;
  }
  const { PDFDocument } = await import('pdf-lib');
  const documentBytes = await new Promise<Uint8Array>((resolve) => generated.getBuffer(resolve));
  const pdf = await PDFDocument.load(documentBytes);
  const source = (await PDFDocument.load(logo.vector)).getPage(0);
  const { width: w, height: h } = source.getSize();
  // Ghostscript centers the page in the fixed preview. Undo that padding before clipping.
  const { canvas, x, y, width: inkWidth, height: inkHeight } = bounds;
  // PDFFitPage rotates portrait pages clockwise to fit the landscape preview.
  const rotated = h > w && canvas.width > canvas.height;
  const pw = rotated ? canvas.height : canvas.width;
  const ph = rotated ? canvas.width : canvas.height;
  const ratio = Math.min(pw / w, ph / h);
  const left = ((rotated ? y : x) - (pw - w * ratio) / 2) / ratio;
  const top = h - ((rotated ? ph - x - inkWidth : y) - (ph - h * ratio) / 2) / ratio;
  const stamp = await pdf.embedPage(source, {
    left: Math.max(0, left),
    right: Math.min(w, left + (rotated ? inkHeight : inkWidth) / ratio),
    top: Math.min(h, top),
    bottom: Math.max(0, top - (rotated ? inkWidth : inkHeight) / ratio),
  });
  const size = stamp.scale(Math.min(100 / stamp.width, 48 / stamp.height));
  for (const page of pdf.getPages()) {
    page.drawPage(stamp, { ...size, x: 42, y: page.getHeight() - 44 - size.height / 2 });
  }
  const url = URL.createObjectURL(
    new Blob([await pdf.save({ useObjectStreams: false })], { type: 'application/pdf' }),
  );
  const download = document.createElement('a');
  download.href = url;
  download.download = main.id + '.pdf';
  download.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
