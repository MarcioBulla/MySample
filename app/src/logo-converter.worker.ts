import load from '@okathira/ghostpdl-wasm';
import wasm from '@okathira/ghostpdl-wasm/gs.wasm?url';

// Each conversion runs in a disposable memory-only filesystem.
self.onmessage = async ({ data }: MessageEvent<File>) => {
  try {
    const source = new Uint8Array(await data.arrayBuffer());
    const signature = new TextDecoder().decode(source.subarray(0, 1024));
    const pdf = signature.includes('%PDF-');
    if (!pdf && !/^%!PS-Adobe-.*EPSF-/m.test(signature)) throw new Error('Invalid document');
    async function convert(input: Uint8Array, device: string, options: string[]) {
      const gs = await load({ locateFile: () => wasm, print: () => {}, printErr: () => {} });
      gs.FS.writeFile('source', input);
      const status = gs.callMain([
        '-dSAFER',
        '-dBATCH',
        '-dNOPAUSE',
        '-dFirstPage=1',
        '-dLastPage=1',
        '-sDEVICE=' + device,
        '-sOutputFile=output',
        ...options,
        '-f',
        'source',
      ]);
      if (status) throw new Error('Conversion failed');
      return gs.FS.readFile('output', { encoding: 'binary' });
    }
    const vector = await convert(source, 'pdfwrite', [
      pdf ? '-dUseCropBox' : '-dEPSCrop',
      '-dAutoRotatePages=/None',
    ]);
    const preview = await convert(vector, 'pngalpha', ['-dFIXEDMEDIA', '-dPDFFitPage', '-g640x288']);
    self.postMessage({ vector, preview });
  } catch {
    self.postMessage(null);
  }
};
