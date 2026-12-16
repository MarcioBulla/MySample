import './styles/furnace-ramp.css';
import { maxRampPoints, parseRamp, parseRampDuration, parseRampTime } from '../server/furnace-ramp.mjs';

type Point = { time: string; temperature: number };
export type RampCopy = { hideVertices: string; showVertices: string; rampTimeHint: string; rampRelativeHint: string; rampRate: string; rampRateHint: string; rampRateInvalid: string; rampUnit: string; furnaceRamp: string; rampTime: string; rampTimeAxis: string; rampRelativeTime: string; rampAmbient: string; rampTemperature: string; rampAdd: string; rampRemove: string; rampInvalid: string; rampEmpty: string };

// Preserve Celsius in the record. Only absolute temperatures take an offset.
const units = [
  { symbol: '°C', scale: 1, offset: 0 },
  { symbol: '°F', scale: 1.8, offset: 32 },
  { symbol: 'K', scale: 1, offset: 273.15 },
  { symbol: '°R', scale: 1.8, offset: 491.67 },
];

function ratePerMinute(delta: number, seconds: number, scale: number) {
  return delta * scale * 60 / seconds;
}

function formatRate(rate: number) {
  return new Intl.NumberFormat(document.documentElement.lang, {
    useGrouping: false,
    ...(Math.abs(rate) < 0.1 ? { maximumSignificantDigits: 2 } : { maximumFractionDigits: 2 }),
  }).format(rate);
}

function rateLabel(perMinute: number, symbol: string) {
  const magnitude = Math.abs(perMinute);
  if (magnitude >= 60) return formatRate(perMinute / 60) + ' ' + symbol + '/s';
  if (magnitude >= 1) return formatRate(perMinute) + ' ' + symbol + '/min';
  return formatRate(perMinute * 60) + ' ' + symbol + '/h';
}

export function drawFurnaceRamp(points: Point[], copy: RampCopy, unitIndex = 0) {
  const unit = units[unitIndex] ?? units[0];
  const figure = document.createElement('figure');
  figure.className = 'furnace-ramp-chart';
  if (points.length < 2) {
    figure.textContent = copy.rampEmpty;
    return figure;
  }
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  const width = Math.max(660, points.length * 86);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', copy.furnaceRamp);
  const add = (tag: string, attributes: Record<string, string | number>, content?: string) => {
    const element = document.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
    if (content) element.textContent = content;
    svg.append(element);
  };
  const seconds = points.map(point => parseRampTime(point.time)!);
  const temperatures = points.map(point => point.temperature);
  const tMin = Math.min(...temperatures), tMax = Math.max(...temperatures);
  const span = Math.max(1, tMax - tMin);
  const x = (time: number) => 108 + (time - seconds[0]) / (seconds.at(-1)! - seconds[0]) * (width - 174);
  const levels = [...new Set(temperatures)].sort((a, b) => b - a);
  const bottom = Math.max(276, 118 + levels.length * 19);
  const y = (temperature: number) => bottom - 34 - (temperature - tMin) / span * (bottom - 118);
  const format = new Intl.NumberFormat(document.documentElement.lang, { maximumFractionDigits: 2 });
  const label = (x: number, y: number, value: string, anchor = 'middle') =>
    add('text', { x, y, fill: 'currentColor', 'text-anchor': anchor, 'font-size': 13 }, value);
  const line = (d: string, dotted = false) => add('path', {
    d, stroke: 'currentColor', fill: 'none', 'stroke-linecap': 'round',
    ...(dotted ? { 'stroke-dasharray': '1 4', opacity: 0.5 } : {}),
  });
  const axisTitle = (x: number, y: number, title: string, angle = 0) =>
    add('text', { x, y, transform: `rotate(${angle} ${x} ${y})`, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 600, fill: 'currentColor' }, title);
  const right = width - 20;
  add('path', {
    d: `M84 42V${bottom}H${right} M79 51L84 42L89 51 M${right - 9} ${bottom - 5}l9 5l-9 5`,
    stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', fill: 'none',
  });
  axisTitle(-18, (42 + bottom) / 2, copy.rampTemperature.replace('°C', unit.symbol), -90);
  // Shared temperatures need only one guide, extending to the last matching point.
  let lastY = 40;
  levels.forEach((temperature, i) => {
    const py = y(temperature);
    const ty = Math.min(Math.max(py, lastY + 18), bottom - (levels.length - i - 1) * 18);
    line(`M84 ${py}H${x(seconds[temperatures.lastIndexOf(temperature)])}`, true);
    line(`M84 ${py}h-5L70 ${ty}`);
    label(65, ty + 4, format.format(temperature * unit.scale + unit.offset), 'end');
    lastY = ty;
  });
  const lanes: number[] = [];
  points.forEach((point, i) => {
    const px = x(seconds[i]);
    line(`M${px} ${y(point.temperature)}V${bottom}`, true);
    let lane = 0;
    while (px - lanes[lane] < 72) lane++;
    lanes[lane] = px;
    line(`M${px} ${bottom}v6`);
    label(px, bottom + 22 + lane * 17, point.time);
  });
  const height = bottom + 46 + lanes.length * 17;
  svg.setAttribute('viewBox', `-40 0 ${width + 40} ${height}`);
  axisTitle((84 + right) / 2, height - 9, copy.rampTimeAxis);
  add('polyline', { points: points.map((p, i) => `${x(seconds[i])},${y(p.temperature)}`).join(' '), fill: 'none', stroke: 'currentColor', 'stroke-width': 2.5 });
  points.forEach((point, i) => {
    const px = x(seconds[i]), py = y(point.temperature);
    add('circle', { cx: px, cy: py, r: 4.5, fill: 'currentColor' });
    if (!i || point.temperature === temperatures[i - 1]) return;
    const rate = ratePerMinute(point.temperature - temperatures[i - 1], seconds[i] - seconds[i - 1], unit.scale);
    const text = rateLabel(rate, unit.symbol);
    const w = text.length * 7.5 + 16;
    const dx = px - x(seconds[i - 1]);
    const dy = py - y(temperatures[i - 1]);
    const cx = px - dx / 2;
    const cy = Math.max(52, py - dy / 2 - 20 - Math.min(dx, w) * Math.abs(dy) / (2 * dx));
    add('rect', { x: cx - w / 2, y: cy - 12, width: w, height: 24, rx: 7, fill: '#e0f2fe', stroke: '#7dd3fc' });
    add('text', { x: cx, y: cy + 4, fill: '#0c4a6e', 'font-size': 14, 'font-weight': 600, 'text-anchor': 'middle' }, text);
  });
  figure.append(svg);
  return figure;
}

export function mountFurnaceRamp(host: HTMLElement, copy: RampCopy, value = '[]', onChange = () => {}, headerToggle?: HTMLButtonElement) {
  const rows = document.createElement('div');
  rows.className = 'stack';
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  const chart = document.createElement('div');
  const add = document.createElement('button');
  add.type = 'button';
  add.className = 'button';
  add.textContent = copy.rampAdd;
  let unitIndex = 0;
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'button furnace-ramp-unit';
  const displayTemperature = (celsius: number) => {
    const { scale, offset } = units[unitIndex];
    return String(Number((celsius * scale + offset).toFixed(10)));
  };
  const fields: { rate: HTMLInputElement; celsius: number | null; container: HTMLElement; time: HTMLInputElement; relative: HTMLInputElement; temperature: HTMLInputElement }[] = [];
  const formatTime = (seconds: number) => [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(part => String(part).padStart(2, '0')).join(':');
  const previousTime = (index: number) => index === 0 ? 0 : parseRampTime(fields[index - 1].time.value.trim());
  const syncRelativeTimes = () => {
    fields.forEach((row, index) => {
      if (row.time.value === '—') return;
      const previous = previousTime(index);
      const absolute = parseRampTime(row.time.value.trim());
      row.relative.value = previous !== null && absolute !== null && absolute >= previous
        ? formatTime(absolute - previous) : '';
    });
  };
  const read = () => {
    const points = fields.filter(({ time, temperature }) => time.value.trim() || temperature.value.trim()).map(({ time, celsius }) => ({
      time: time.value.trim(),
      temperature: celsius,
    }));
    return JSON.stringify(points);
  };
  const update = () => {
    fields.forEach((row, index) => {
      if (!index || row.rate === document.activeElement) return;
      const start = previousTime(index);
      const end = parseRampTime(row.time.value.trim());
      const from = fields[index - 1].celsius;
      const to = row.celsius;
      const rate = start !== null && end !== null && end > start && from !== null && to !== null
        ? ratePerMinute(to - from, end - start, units[unitIndex].scale) : NaN;
      row.rate.value = Number.isFinite(rate) ? formatRate(rate) : '';
    });
    const points = parseRamp(read());
    status.textContent = points ? '' : copy.rampInvalid;
    chart.replaceChildren(...(points ? [drawFurnaceRamp(points, copy, unitIndex)] : []));
    add.disabled = fields.length >= maxRampPoints;
  };
  const sortRows = () => {
    const first = fields[0];
    const rest = fields.slice(1).sort((a, b) =>
      (parseRampTime(a.time.value.trim()) ?? Infinity) - (parseRampTime(b.time.value.trim()) ?? Infinity));
    if (rest.some((row, index) => row !== fields[index + 1])) {
      fields.splice(0, fields.length, first, ...rest);
      for (const row of rest) rows.append(row.container);
    }
    syncRelativeTimes();
    update();
    onChange();
  };
  const insert = (point?: Point, fixed = false) => {
    const container = document.createElement('div');
    container.className = 'furnace-ramp-row';
    const input = (title: string, value: string, placeholder: string, mode: 'numeric' | 'decimal' | 'text', onInput = () => {}) => {
      const label = document.createElement('label');
      const field = document.createElement('input');
      field.value = value;
      field.placeholder = placeholder;
      field.inputMode = mode;
      field.addEventListener('input', () => { if (field !== rate) { onInput(); update(); onChange(); } });
      label.append(title, field);
      container.append(label);
      return field;
    };
    const time = input(copy.rampTime, point?.time ?? '', 'HH:MM:SS', 'numeric', () => syncRelativeTimes());
    const relative = input(copy.rampRelativeTime, '', '20m + 2s', 'text', () => {
      const index = fields.findIndex(item => item.relative === relative);
      const previous = previousTime(index);
      const duration = parseRampDuration(relative.value);
      // Later intervals stay fixed, even while the user types a partial duration.
      if (previous === null || !duration) {
        time.value = relative.value.trim() ? '—' : '';
        return;
      }
      let absolute = previous + duration;
      const times = [absolute];
      for (const next of fields.slice(index + 1)) {
        if (!next.time.value.trim() && !next.relative.value.trim()) break;
        const interval = parseRampDuration(next.relative.value);
        if (!interval) {
          time.value = '—';
          return;
        }
        absolute += interval;
        times.push(absolute);
      }
      if (absolute >= 360000) {
        time.value = '—';
        return;
      }
      times.forEach((seconds, offset) => {
        fields[index + offset].time.value = formatTime(seconds);
      });
    });
    time.title = copy.rampTimeHint;
    relative.title = copy.rampRelativeHint;
    const title = fixed ? copy.rampAmbient : copy.rampTemperature;
    const symbol = units[unitIndex].symbol;
    const temperature = input(title.replace('°C', symbol), point ? displayTemperature(point.temperature) : '', symbol, 'decimal', () => {
      const raw = temperature.value.trim().replace(',', '.');
      const { scale, offset } = units[unitIndex];
      row.celsius = raw ? Number(((Number(raw) - offset) / scale).toFixed(12)) : null;
    });
    const rate = input(copy.rampRate.replace('°C', symbol), '', '—', 'decimal');
    rate.title = copy.rampRateHint;
    rate.readOnly = fixed;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'button';
    remove.title = copy.rampRemove;
    remove.setAttribute('aria-label', copy.rampRemove);
    remove.innerHTML = '<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v6m4-6v6"/></svg>';
    const row = { container, time, relative, temperature, rate, celsius: point?.temperature ?? null };
    rate.addEventListener('change', () => {
      const index = fields.indexOf(row);
      const start = previousTime(index);
      const from = fields[index - 1].celsius;
      const speed = Math.abs(Number(rate.value.trim().replace(',', '.')));
      const delta = from !== null && row.celsius !== null ? row.celsius - from : NaN;
      // The two endpoints determine direction, including cooling ramps.
      const duration = Math.round(Math.abs(delta) * units[unitIndex].scale * 60 / speed);
      if (start === null || !(duration >= 1 && start + duration < 360000)) {
        status.textContent = copy.rampRateInvalid;
        return;
      }
      time.value = formatTime(start + duration);
      sortRows();
    });
    rate.addEventListener('blur', () => {
      const invalid = status.textContent === copy.rampRateInvalid;
      update();
      if (invalid) status.textContent = copy.rampRateInvalid;
    });
    remove.addEventListener('click', () => {
      fields.splice(fields.indexOf(row), 1);
      container.remove();
      syncRelativeTimes();
      update();
      onChange();
    });
    fields.push(row);
    if (fixed) {
      container.append(toggle);
      time.readOnly = relative.readOnly = true;
    } else {
      time.addEventListener('change', sortRows);
      relative.addEventListener('change', () => {
        const duration = parseRampDuration(relative.value);
        if (duration && time.value !== '—') relative.value = formatTime(duration);
      });
      container.append(remove);
    }
    rows.append(container);
    return time;
  };
  const updateToggle = () => {
    toggle.value = String(unitIndex);
    toggle.textContent = units[unitIndex].symbol;
    toggle.title = copy.rampUnit + ' · ' + units.map(unit => unit.symbol).join(' → ');
    toggle.setAttribute('aria-label', copy.rampUnit + ' · ' + toggle.textContent);
  };
  updateToggle();
  toggle.addEventListener('click', () => {
    const invalid = fields.find(row => row.celsius !== null && !Number.isFinite(row.celsius));
    if (invalid) return invalid.temperature.focus();
    unitIndex = (unitIndex + 1) % units.length;
    updateToggle();
    fields.forEach(({ temperature, celsius, rate }, index) => {
      rate.parentElement!.firstChild!.textContent = copy.rampRate.replace('°C', units[unitIndex].symbol);
      const title = index === 0 ? copy.rampAmbient : copy.rampTemperature;
      temperature.placeholder = units[unitIndex].symbol;
      temperature.parentElement!.firstChild!.textContent = title.replace('°C', temperature.placeholder);
      if (celsius !== null) temperature.value = displayTemperature(celsius);
    });
    update();
  });
  add.addEventListener('click', () => { insert().focus(); update(); });
  const initial = parseRamp(value) ?? [];
  const ambient = initial[0]?.time === '00:00:00' ? initial.shift() : { time: '00:00:00', temperature: 25 };
  insert(ambient, true);
  initial.slice(0, maxRampPoints - 1).forEach(point => insert(point));
  while (fields.length < 2) insert();
  const controls = document.createElement('div');
  controls.className = 'stack';
  controls.id = 'vertices-' + crypto.randomUUID();
  controls.append(rows, add);
  const visibility = headerToggle ?? document.createElement('button');
  visibility.type = 'button';
  visibility.className = 'button';
  visibility.setAttribute('aria-controls', controls.id);
  const setExpanded = (expanded: boolean) => {
    controls.hidden = !expanded;
    visibility.setAttribute('aria-expanded', String(expanded));
    visibility.textContent = expanded ? copy.hideVertices : copy.showVertices;
  };
  setExpanded(true);
  visibility.addEventListener('click', () => setExpanded(controls.hidden));
  if (!headerToggle) {
    visibility.style.justifySelf = 'end';
    host.append(visibility);
  }
  host.append(controls, status, chart);
  syncRelativeTimes();
  update();
  return read;
}
