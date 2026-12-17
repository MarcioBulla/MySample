import readerUrl from 'zxing-wasm/reader/zxing_reader.wasm?url';

function sampleId(value: string) {
  let code = value.trim();
  try {
    const url = new URL(code, location.origin);
    if (/^https?:$/.test(url.protocol) && /^\/(?:en\/|es\/)?samples\/record\/?$/.test(url.pathname)) {
      code = url.searchParams.get('id') ?? '';
    }
  } catch {
    return '';
  }
  return /^[0-9A-HJKMNP-TV-Z]{16}$/i.test(code) ? code.toUpperCase() : '';
}

// Keep the reader on this origin and reuse the module across scans.
const readerOverrides = { locateFile: () => readerUrl };

async function decoder() {
  const { prepareZXingModule, readBarcodes } = await import('zxing-wasm/reader');
  prepareZXingModule({ overrides: readerOverrides });
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  return async (source: HTMLImageElement | HTMLVideoElement) => {
    const w = source instanceof HTMLImageElement ? source.naturalWidth : source.videoWidth;
    const h = source instanceof HTMLImageElement ? source.naturalHeight : source.videoHeight;
    if (!w || !h) return '';
    const scale = Math.min(1, 1920 / Math.max(w, h));
    const width = (canvas.width = Math.max(1, Math.round(w * scale)));
    const height = (canvas.height = Math.max(1, Math.round(h * scale)));
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(source, 0, 0, width, height);
    const results = await readBarcodes(ctx.getImageData(0, 0, width, height), {
      formats: ['DataMatrix', 'QRCode'],
      tryHarder: true,
      tryRotate: true,
      tryDownscale: true,
    });
    const ids = new Set(results.map((result) => sampleId(result.text)).filter(Boolean));
    return ids.size === 1 ? [...ids][0] : '';
  };
}

type Match = { uid: string; name: string };
type Sample = { uid: string; title: string; portions?: Match[] };

async function sampleIndex(): Promise<Match[]> {
  const response = await fetch('/api/samples', { cache: 'no-store' });
  if (!response.ok) throw new Error('Sample lookup unavailable');
  const { samples }: { samples: Sample[] } = await response.json();
  return samples.flatMap(({ uid, title, portions }) => [
    { uid, name: title },
    ...(portions ?? []).map((part) => ({ uid: part.uid, name: title + ' · ' + part.name })),
  ]);
}

export function setupScanner() {
  const dialog = document.querySelector<HTMLDialogElement>('#scan');
  const form = dialog?.querySelector<HTMLFormElement>('[data-scanner]');
  if (!dialog || !form || form.dataset.ready) return;
  form.dataset.ready = 'true';
  const input = form.querySelector<HTMLInputElement>('[name=id]')!;
  const file = form.querySelector<HTMLInputElement>('[type=file]')!;
  const status = form.querySelector<HTMLElement>('[role=status]')!;
  const camera = form.querySelector<HTMLButtonElement>('[data-camera]')!;
  const video = form.querySelector('video')!;
  const image = form.querySelector('img')!;
  const copy = form.dataset;
  let generation = 0,
    timer = 0,
    url = '';
  let stream: MediaStream | undefined;
  const list = form.querySelector<HTMLElement>('#scan-options')!;
  let index: Promise<Match[]> | undefined;
  let selected = -1;
  function dismiss() {
    clearTimeout(timer);
    selected = -1;
    list.replaceChildren();
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
  }
  function stop() {
    dismiss();
    generation++;
    stream?.getTracks().forEach((track) => track.stop());
    stream = undefined;
    video.srcObject = null;
    video.hidden = true;
    camera.textContent = camera.dataset.start!;
    if (url) URL.revokeObjectURL(url);
    url = '';
    image.removeAttribute('src');
    image.hidden = true;
    file.value = '';
    status.textContent = '';
  }
  function accept(id: string) {
    input.value = id;
    status.textContent = id ? copy.success! : copy.invalid!;
  }
  async function scanFile(blob: File) {
    stop();
    const run = generation;
    input.value = '';
    status.textContent = copy.reading!;
    image.src = url = URL.createObjectURL(blob);
    try {
      const [read] = await Promise.all([decoder(), image.decode()]);
      if (run !== generation) return;
      image.hidden = false;
      const id = await read(image);
      if (run === generation) accept(id);
    } catch {
      if (run === generation) accept('');
    }
  }
  file.onchange = () => {
    if (file.files?.[0]) void scanFile(file.files[0]);
  };
  dialog.addEventListener('paste', (event) => {
    const blob = Array.from(event.clipboardData?.files ?? []).find((f) => f.type.startsWith('image/'));
    if (blob) {
      event.preventDefault();
      void scanFile(blob);
    }
  });
  camera.onclick = async () => {
    const active = !video.hidden;
    stop();
    if (active) return;
    input.value = '';
    const run = generation;
    camera.textContent = camera.dataset.stop!;
    video.hidden = false;
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } },
        audio: false,
      });
      if (run !== generation) {
        media.getTracks().forEach((track) => track.stop());
        return;
      }
      stream = media;
      video.srcObject = media;
      const [read] = await Promise.all([decoder(), video.play()]);
      const frame = async () => {
        if (run !== generation) return;
        const id = await read(video);
        if (run !== generation) return;
        if (id) {
          stop();
          accept(id);
        } else timer = window.setTimeout(() => frame().catch(failed), 240);
      };
      const failed = () => {
        if (run !== generation) return;
        stop();
        status.textContent = copy.invalid!;
      };
      await frame().catch(failed);
    } catch {
      if (run === generation) {
        stop();
        status.textContent = copy.denied!;
      }
    }
  };
  function choose(option: Element) {
    const id = option.getAttribute('data-id')!;
    stop();
    accept(id);
    input.focus();
  }
  input.oninput = () => {
    stop();
    const query = input.value.trim().toLowerCase();
    if (!query || sampleId(query)) return;
    const run = generation;
    timer = window.setTimeout(async () => {
      try {
        const records = await (index ??= sampleIndex());
        if (run !== generation || !dialog.open) return;
        const matches = records.filter(
          (record) => record.uid.toLowerCase().startsWith(query) || record.name.toLowerCase().includes(query),
        );
        matches.sort(
          (a, b) => Number(b.uid.toLowerCase().startsWith(query)) - Number(a.uid.toLowerCase().startsWith(query)),
        );
        for (const record of matches.slice(0, 8)) {
          const option = document.createElement('div');
          option.id = 'scan-option-' + record.uid;
          option.dataset.id = record.uid;
          option.setAttribute('role', 'option');
          option.setAttribute('aria-selected', 'false');
          const code = document.createElement('code');
          code.textContent = record.uid;
          option.append(record.name, code);
          option.onclick = () => choose(option);
          list.append(option);
        }
        list.hidden = matches.length === 0;
        input.setAttribute('aria-expanded', String(!list.hidden));
        if (list.hidden) status.textContent = copy.empty!;
      } catch {
        if (run === generation) index = undefined;
      }
    }, 150);
  };
  input.onkeydown = (event) => {
    if (list.hidden) return;
    const options = Array.from(list.children);
    if (event.key === 'Escape') {
      event.preventDefault();
      dismiss();
    } else if (event.key === 'Enter' && selected >= 0) {
      event.preventDefault();
      choose(options[selected]);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      selected =
        selected < 0 ? (step === 1 ? 0 : options.length - 1) : (selected + step + options.length) % options.length;
      options.forEach((option, i) => option.setAttribute('aria-selected', String(i === selected)));
      input.setAttribute('aria-activedescendant', options[selected].id);
      options[selected].scrollIntoView({ block: 'nearest' });
    }
  };
  form.onsubmit = (event) => {
    event.preventDefault();
    const id = sampleId(input.value);
    if (!id) {
      status.textContent = copy.invalid!;
      input.focus();
      return;
    }
    stop();
    const target = new URL(form.action);
    target.searchParams.set('id', id);
    location.assign(target.href);
  };
  dialog.addEventListener('close', () => {
    stop();
    index = undefined;
    form.reset();
  });
  const lifecycle = new AbortController();
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden && !video.hidden) stop();
    },
    { signal: lifecycle.signal },
  );
  window.addEventListener('pagehide', stop, { signal: lifecycle.signal });
  document.addEventListener(
    'astro:before-swap',
    () => {
      stop();
      lifecycle.abort();
    },
    { once: true },
  );
}
