import {
  CanvasImageSource, ImageEncoder, LabelType, NiimbotBluetoothClient, PageColorType, PrinterModel,
} from '@mmote/niimbluelib';
import { LABEL_DPI, LABEL_HEIGHT_DOTS } from './label-artwork';

export function encodeD11HLabel(canvas: HTMLCanvasElement) {
  if (canvas.height !== LABEL_HEIGHT_DOTS || canvas.width === 0) throw new Error(`Expected a ${LABEL_HEIGHT_DOTS}-dot label at ${LABEL_DPI} DPI`);
  const source = CanvasImageSource.fromCanvas(canvas);
  // Threshold antialiased text while preserving complete white and the integer-sized code modules.
  return ImageEncoder.encode({
    width: source.width,
    height: source.height,
    getPixelColor(x, y, direction) {
      return source.getPixelColor(x, y, direction) < 0x808080 ? 0x000000 : 0xffffff;
    },
  }, PageColorType.SingleColor, 'left');
}

export function createLabelPrinter() {
  const client = new NiimbotBluetoothClient();
  const catalogKey = 'mysample-label-catalog';
  let barcode = '';
  let shutdownCode: number | undefined;
  const catalog = new Map<string, number>();
  try {
    for (const [code, length] of JSON.parse(localStorage.getItem(catalogKey) ?? '[]')) {
      if (typeof code === 'string' && [22, 30, 40].includes(length)) catalog.set(code, length);
    }
  } catch {
    // Storage may be unavailable.
  }
  return {
    onHeartbeat: (notify: (data: ReturnType<typeof client.getHeartbeatData>) => void) =>
      client.on('heartbeat', event => notify(event.data)),
    onRawResponse: (notify: (data: Uint8Array) => void) =>
      client.on('rawpacketreceived', event => notify(event.data)),
    details: () => ({
      battery: client.getHeartbeatData().batteryPercents ?? client.getPrinterInfo().batteryPercents,
      density: client.getModelMetadata()?.densityDefault,
      densityMin: client.getModelMetadata()?.densityMin,
      densityMax: client.getModelMetadata()?.densityMax,
      shutdown: shutdownCode,
    }),
    rememberStock(length: number) {
      if (!barcode || ![22, 30, 40].includes(length)) return;
      catalog.set(barcode, length);
      try {
        localStorage.setItem(catalogKey, JSON.stringify([...catalog]));
      } catch {
        // A session-local association is still available.
      }
    },
    onDisconnect: (notify: () => void) => client.on('disconnect', notify),
    disconnect: () => client.disconnect(),
    async connect() {
      shutdownCode = undefined;
      await client.connect();
      if (client.getModelMetadata()?.model === PrinterModel.D11_H && client.getPrintTaskType() === 'D110M_V4') {
        shutdownCode = await client.protocol.getAutoShutDownTime().catch(() => undefined);
        return true;
      }
      await client.disconnect();
      return false;
    },
    async readStockSize() {
      barcode = '';
      const info = await client.protocol.getPaperInfo().catch(() => undefined);
      if (info?.valid && Number.isFinite(info.paperWidth) && Number.isFinite(info.paperHeight)) {
        const { paperWidth = 0, paperHeight = 0 } = info;
        if (paperWidth > 0 && paperHeight > 0) {
          return { width: Math.min(paperWidth, paperHeight), length: Math.max(paperWidth, paperHeight), gap: info.gapHeight, source: 'paper' };
        }
      }
      const stock = (await client.fetchRfidInfo()).labelRfidInfo;
      if (!stock?.tagPresent || !stock.barCode.trim()) return;
      barcode = stock.barCode.trim();
      const length = catalog.get(barcode);
      if (length) return { width: 12, length, source: 'rfid' };
    },
    async print(canvas: HTMLCanvasElement, density: number) {
      const metadata = client.getModelMetadata();
      if (!client.isConnected() || metadata?.model !== PrinterModel.D11_H) throw new Error('D11-H disconnected');
      if (!Number.isInteger(density) || density < metadata.densityMin || density > metadata.densityMax) throw new Error('Invalid density');
      const heartbeat = client.getHeartbeatData();
      if (heartbeat.lidClosed === false || heartbeat.paperInserted === false) throw new Error('Printer not ready');
      const encoded = encodeD11HLabel(canvas);
      const stock = client.getRfidInfo().labelRfidInfo?.consumablesType;
      const task = client.protocol.newPrintTask('D110M_V4', {
        totalPages: 1,
        pageColor: PageColorType.SingleColor,
        labelType: stock === LabelType.Transparent ? LabelType.Transparent : LabelType.WithGaps,
        density,
      });

      try {
        await task.printInit();
        await task.printPage(encoded, 1);
        await task.waitForPageFinished();
        await task.waitForFinished();
      } catch (error) {
        await task.printEnd().catch(() => {});
        throw error;
      }
      await task.printEnd();
    },
  };
}
