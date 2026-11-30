export type LabelLines = [string, string, string];

export const LABEL_DPI = 300;
export const LABEL_HEIGHT_MM = 12;
export const LABEL_HEIGHT_DOTS = Math.round(LABEL_HEIGHT_MM * LABEL_DPI / 25.4);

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
export function downloadTestLabelPdf(canvas: HTMLCanvasElement, length: number) {
  const { width, height } = canvas;
  const context = canvas.getContext('2d');
  if (!context) return;
  const pixels = context.getImageData(0, 0, width, height).data;
  const shades = Array.from({ length: 256 }, (_, value) => value.toString(16).padStart(2, '0'));
  const image = Array.from({ length: width * height }, (_, index) => shades[pixels[index * 4]]).join('') + '>';
  const pageWidth = (length * 72 / 25.4).toFixed(4);
  const pageHeight = (12 * 72 / 25.4).toFixed(4);
  const contents = `q ${pageWidth} 0 0 ${pageHeight} 0 0 cm /Label Do Q
`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /XObject << /Label 5 0 R >> >> /Contents 4 0 R >>`,
    `<< /Length ${contents.length} >>
stream
${contents}endstream`,
    `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /ASCIIHexDecode /Length ${image.length} >>
stream
${image}
endstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = objects.map((object, index) => {
    const offset = pdf.length;
    pdf += `${index + 1} 0 obj
${object}
endobj
`;
    return offset;
  });
  const xref = pdf.length;
  pdf += `xref
0 6
0000000000 65535 f \n${offsets.map(offset => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')}trailer
<< /Size 6 /Root 1 0 R >>
startxref
${xref}
%%EOF
`;
  const url = URL.createObjectURL(new Blob([pdf], { type: 'application/pdf' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'mysample-test-label.pdf';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
