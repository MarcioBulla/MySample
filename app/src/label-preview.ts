export interface TubeProfile {
  diameter: number;
  height: number;
  bodyHeight: number;
}

const pixelsPerMillimetre = 300 / 25.4;
const labelHeight = 12;
const safetyMargin = 1;
const fullTurn = 2 * Math.PI;

// Geometry and cylinder projection adapted from the standalone Label.zip preview.
export function drawTubePreview(canvas: HTMLCanvasElement, tube: TubeProfile, length: number, angle: number, code: string) {
  const { diameter, height, bodyHeight } = tube;
  const circumference = Math.PI * diameter;
  const overlap = Math.max(0, length - circumference);
  const rasterWidth = Math.round(length * pixelsPerMillimetre);
  const blankDots = overlap
    ? Math.min(rasterWidth, Math.ceil((overlap + safetyMargin) * pixelsPerMillimetre))
    : 0;
  const whiteBand = blankDots / pixelsPerMillimetre;
  const context = canvas.getContext('2d');
  const artwork = document.createElement('canvas');
  const texture = artwork.getContext('2d');
  if (!context || !texture) return { overlap, whiteBand };

  artwork.width = rasterWidth;
  artwork.height = Math.round(labelHeight * pixelsPerMillimetre);
  texture.fillStyle = '#fff';
  texture.fillRect(0, 0, artwork.width, artwork.height);
  const padding = 8;
  const codeBox = 44;
  const codeWidth = artwork.width - blankDots - codeBox - padding * 3;
  if (codeWidth > 0) {
    texture.fillStyle = '#14283a';
    texture.font = '700 27px monospace';
    texture.textBaseline = 'middle';
    texture.fillText(code, blankDots + padding, artwork.height / 2, codeWidth);
    texture.setLineDash([4, 3]);
    texture.lineWidth = 2;
    texture.strokeStyle = '#526577';
    texture.strokeRect(artwork.width - codeBox - padding, (artwork.height - codeBox) / 2, codeBox, codeBox);
  }

  const scale = 7.5;
  const center = 150;
  const top = 30;
  const radius = diameter * scale / 2;
  const bodyBottom = top + bodyHeight * scale;
  const tip = top + height * scale;
  const taper = (bodyBottom + tip) / 2;
  const left = center - radius;
  const right = center + radius;
  const rotation = angle * Math.PI / 180;
  const midpoint = (whiteBand + length) / 2;

  context.clearRect(0, 0, canvas.width, canvas.height);
  const glass = context.createLinearGradient(left, 0, right, 0);
  glass.addColorStop(0, '#9ab4c5');
  glass.addColorStop(.3, '#f9fdff');
  glass.addColorStop(.65, '#e0ebef');
  glass.addColorStop(1, '#9ab4c5');

  context.beginPath();
  context.moveTo(left, top);
  context.lineTo(left, bodyBottom);
  context.quadraticCurveTo(left, taper, center, tip);
  context.quadraticCurveTo(right, taper, right, bodyBottom);
  context.lineTo(right, top);
  context.closePath();
  context.fillStyle = glass;
  context.fill();
  context.strokeStyle = '#829ba9';
  context.lineWidth = 1.2;
  context.stroke();

  context.fillStyle = '#b9cdd8';
  context.fillRect(left - 8, top - 12, 2 * radius + 16, 12);
  context.strokeRect(left - 8, top - 12, 2 * radius + 16, 12);

  context.imageSmoothingEnabled = false;
  const labelTop = top + 2 * scale;
  const labelPixels = labelHeight * scale;
  for (let column = 0; column < 2 * radius; column++) {
    const position = Math.max(-1, Math.min(1, (column + .5 - radius) / radius));
    const theta = Math.asin(position);
    const distance = (theta - rotation) * diameter / 2 + midpoint;
    let millimetres = ((distance % circumference) + circumference) % circumference;
    if (millimetres > length) continue;
    if (millimetres + circumference <= length) {
      millimetres += Math.floor((length - millimetres) / circumference) * circumference;
    }
    const pixel = Math.min(artwork.width - 1, Math.floor(millimetres / length * artwork.width));
    context.drawImage(artwork, pixel, 0, 1, artwork.height, left + column, labelTop, 1.1, labelPixels);
    context.fillStyle = `rgba(0,0,0,${.2 * Math.abs(position) ** 3})`;
    context.fillRect(left + column, labelTop, 1.1, labelPixels);
  }

  const ringRadius = Math.min(43, diameter * 3.6);
  const ringY = 392;
  const start = -Math.PI / 2 - midpoint / (diameter / 2) + rotation;
  const drawArc = (radius: number, fraction: number, color: string, width: number) => {
    if (!fraction) return;
    context.beginPath();
    context.arc(center, ringY, radius, start, start + fullTurn * Math.min(1, fraction));
    context.strokeStyle = color;
    context.lineWidth = width;
    context.stroke();
  };
  context.beginPath();
  context.arc(center, ringY, ringRadius, 0, fullTurn);
  context.fillStyle = '#dbe7ed';
  context.fill();
  context.strokeStyle = '#91a7b4';
  context.lineWidth = 1;
  context.stroke();
  drawArc(ringRadius + 5, length / circumference, '#16808a', 8);
  drawArc(ringRadius + 5, whiteBand / circumference, '#80b9f1', 8);
  drawArc(ringRadius + 15, overlap / circumference, '#d68b32', 6);
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = '700 18px system-ui';
  context.fillStyle = '#263c49';
  context.fillText(`${Math.round(length / circumference * 100)}%`, center, ringY);

  return { overlap, whiteBand };
}
