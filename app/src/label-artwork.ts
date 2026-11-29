export type LabelLines = [string, string, string];

export interface LabelContent {
  lines: LabelLines;
  matrix: boolean[][];
  date: string;
  author: string;
}

export function drawLabelArtwork(canvas: HTMLCanvasElement, blankDots: number, content: LabelContent) {
  const context = canvas.getContext('2d');
  if (!context) return 0;

  const { width, height } = canvas;
  const { lines, matrix, date, author } = content;
  const padding = 8;
  const left = blankDots + padding;
  const right = width - padding;
  const useful = right - left;
  const quiet = 1;
  const modules = matrix.length + 2 * quiet;
  const dots = Math.floor(Math.min(height * .67, useful * .42) / modules);
  const symbolWidth = dots * modules;

  context.fillStyle = '#fff';
  context.fillRect(0, 0, width, height);
  if (dots < 1) return 0;

  const rightX = right - symbolWidth;
  const symbolY = Math.floor((height - symbolWidth) / 2);
  const center = rightX + symbolWidth / 2;
  const textWidth = Math.max(0, rightX - left - padding);

  context.fillStyle = '#000';
  context.textBaseline = 'middle';
  const fitText = (text: string, x: number, y: number, maxWidth: number, maxSize: number, weight: number) => {
    if (!text || maxWidth <= 0) return;
    let size = Math.max(1, Math.floor(maxSize));
    context.font = `${weight} ${size}px sans-serif`;
    while (size > 1 && context.measureText(text).width > maxWidth) {
      context.font = `${weight} ${--size}px sans-serif`;
    }
    context.fillText(text, x, y, maxWidth);
  };

  context.textAlign = 'left';
  lines.forEach((text, index) => {
    const size = (index === 1 ? .25 : .22) * height;
    fitText(text, left, (index + .5) * height / 3, textWidth, size, index === 0 ? 700 : 400);
  });

  matrix.forEach((row, y) => row.forEach((dark, x) => {
    if (dark) context.fillRect(rightX + (x + quiet) * dots, symbolY + (y + quiet) * dots, dots, dots);
  }));

  context.textAlign = 'center';
  fitText(date, center, symbolY / 2, symbolWidth, Math.min(17, symbolY - 4), 400);
  fitText(author, center, (symbolY + symbolWidth + height) / 2, symbolWidth, Math.min(17, symbolY - 4), 400);

  return (rightX - padding / 2) / width * 100;
}

export function printLabelArtwork(canvas: HTMLCanvasElement, length: number) {
  document.querySelector('[data-label-print-frame]')?.remove();
  const frame = document.createElement('iframe');
  frame.dataset.labelPrintFrame = '';
  frame.title = 'Label';
  frame.setAttribute('aria-hidden', 'true');
  Object.assign(frame.style, { position: 'fixed', left: '-10000px', width: '1px', height: '1px', border: '0' });
  document.body.append(frame);

  const printWindow = frame.contentWindow;
  const printDocument = frame.contentDocument;
  if (!printWindow || !printDocument) {
    frame.remove();
    return;
  }

  const style = printDocument.createElement('style');
  style.textContent = `@page { size: ${length}mm 12mm; margin: 0; }
    html, body { margin: 0; padding: 0; }
    img { display: block; width: ${length}mm; height: 12mm; image-rendering: pixelated; }`;
  printDocument.head.append(style);

  const image = printDocument.createElement('img');
  image.alt = '';
  image.addEventListener('load', () => {
    printWindow.addEventListener('afterprint', () => frame.remove(), { once: true });
    printWindow.focus();
    printWindow.print();
  }, { once: true });
  image.addEventListener('error', () => frame.remove(), { once: true });
  image.src = canvas.toDataURL('image/png');
  printDocument.body.append(image);
}
