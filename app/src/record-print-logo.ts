const key = 'mysample-record-print-logo';
export type RecordLogo = { preview: string; vector?: Uint8Array; svg?: string };

function storage(mode: IDBTransactionMode, logo?: RecordLogo | null) {
  return new Promise<RecordLogo | undefined>((resolve, reject) => {
    const open = indexedDB.open(key, 1);
    open.onupgradeneeded = () => open.result.createObjectStore('logos');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('logos', mode);
      const store = tx.objectStore('logos');
      const request = mode === 'readonly' ? store.get(key) : logo ? store.put(logo, key) : store.delete(key);
      tx.oncomplete = () => resolve(mode === 'readonly' ? request.result : undefined);
      tx.onabort = () => reject(tx.error);
      db.close();
    };
  });
}

export async function readRecordLogo(): Promise<RecordLogo | undefined> {
  const saved = await storage('readonly').catch(() => undefined);
  if (saved) return saved;
  try {
    const preview = localStorage.getItem(key) ?? '';
    if (/^data:image\/(?:png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(preview)) return { preview };
  } catch {
    /* Browser storage disabled. */
  }
}

export async function saveRecordLogo(logo: RecordLogo | null) {
  await storage('readwrite', logo);
  localStorage.removeItem(key);
}

function documentLogo(file: File) {
  return new Promise<{ preview: Uint8Array; vector: Uint8Array }>((resolve, reject) => {
    const worker = new Worker(new URL('./logo-converter.worker.ts', import.meta.url), { type: 'module' });
    const stop = () => {
      clearTimeout(timer);
      worker.terminate();
    };
    const fail = () => {
      stop();
      reject(new Error('Invalid document'));
    };
    const timer = setTimeout(fail, 45000);
    worker.onerror = fail;
    worker.onmessage = ({ data }) => {
      stop();
      if (data) resolve(data);
      else fail();
    };
    worker.postMessage(file);
  });
}

export async function prepareRecordLogo(file: File): Promise<RecordLogo> {
  let source: Blob = file;
  let vector: Uint8Array | undefined;
  let svg: string | undefined;
  if (/\.(pdf|eps)$/i.test(file.name) || ['application/pdf', 'application/postscript'].includes(file.type)) {
    const converted = await documentLogo(file);
    source = new Blob([converted.preview], { type: 'image/png' });
    vector = converted.vector;
  } else if (/\.svg$/i.test(file.name) || file.type === 'image/svg+xml') {
    const { default: purify } = await import('dompurify');
    const clean = purify.sanitize(await file.text(), {
      USE_PROFILES: { svg: true, svgFilters: true },
      FORBID_TAGS: ['foreignObject', 'script'],
    });
    const root = new DOMParser().parseFromString(clean, 'image/svg+xml').documentElement;
    if (root.localName !== 'svg' || !root.children.length) throw new Error('Invalid SVG');
    root.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    // PDFMake cannot reproduce embedded images, CSS or filters reliably.
    // Keep complex drawings in an isolated browser image and export its rendered pixels.
    if (!root.querySelector('style,image,use,filter,mask,pattern,text')) svg = root.outerHTML;
    source = new Blob([root.outerHTML], { type: 'image/svg+xml' });
  } else if (!['image/png', 'image/jpeg'].includes(file.type)) throw new Error('Invalid image');
  const image = new Image();
  image.src = URL.createObjectURL(source);
  try {
    await image.decode();
    const canvas = document.createElement('canvas');
    const factor = Math.min(
      1200 / image.naturalWidth,
      540 / image.naturalHeight,
      source.type === 'image/svg+xml' ? Infinity : 1,
    );
    canvas.width = Math.max(1, Math.round(image.naturalWidth * factor));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * factor));
    canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
    return { preview: canvas.toDataURL(), vector, svg };
  } finally {
    URL.revokeObjectURL(image.src);
  }
}
