// Sets up pdf.js. Its worker, character maps, fonts and decoders come from the npm package:
// Vite copies them into the build and gives their addresses, so nothing is loaded from elsewhere.
// The "legacy" build is the same code made to work on older phones.
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import workerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";
import * as parts from "pdfjs-dist/legacy/web/pdf_viewer.mjs"; // must come after pdf.mjs

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

const urls = import.meta.glob<string>(
  [
    "../../../node_modules/pdfjs-dist/cmaps/*.bcmap",
    "../../../node_modules/pdfjs-dist/standard_fonts/*.{pfb,ttf}",
    "../../../node_modules/pdfjs-dist/wasm/{jbig2,openjpeg}.wasm",
  ],
  { eager: true, query: "?url", import: "default" },
);
const urlByName = new Map(Object.entries(urls).map(([path, url]) => [path.split("/").pop(), url]));

/** pdf.js asks this for a file by name when a document needs it. */
class PackageFiles {
  async fetch({ filename }: { filename: string }): Promise<Uint8Array> {
    const url = urlByName.get(filename);
    const r = url && (await fetch(url));
    if (!r || !r.ok) throw new Error(`pdf.js file not found: ${filename}`);
    return new Uint8Array(await r.arrayBuffer());
  }
}

export const openPdf = (bytes: Uint8Array) =>
  pdfjs.getDocument({
    data: bytes.slice(), // a copy, because pdf.js moves what it gets to its worker
    BinaryDataFactory: PackageFiles,
    useWorkerFetch: false,
  });

/** Shows the pages in `container`, and only draws the ones near the visible part. */
export function makeViewer(container: HTMLDivElement, signal: AbortSignal) {
  const eventBus = new parts.EventBus();
  const linkService = new parts.PDFLinkService({ eventBus, externalLinkTarget: parts.LinkTarget.BLANK });
  const findController = new parts.PDFFindController({ eventBus, linkService });
  const options = {
    container,
    eventBus,
    linkService,
    findController,
    annotationMode: pdfjs.AnnotationMode.ENABLE, // show filled-in forms, but not as input boxes
    annotationEditorMode: pdfjs.AnnotationEditorType.DISABLE,
    enableSelectionRendering: false, // the browser's own text selection
    removePageBorders: true,
    abortSignal: signal, // missing from pdf.js's types
  };
  const viewer = new parts.PDFViewer(options);
  linkService.setViewer(viewer);
  return { eventBus, linkService, viewer };
}

/** Two fingers on a touch screen: `zoom` gets how much to zoom, and the point between the fingers. */
export function onPinch(
  container: HTMLElement,
  signal: AbortSignal,
  zoom: (step: number, x: number, y: number) => void,
) {
  new pdfjs.TouchManager({
    container,
    signal,
    onPinching: (at: [number, number], before: number, now: number) => zoom(now / before, ...at),
  });
}

export const WRONG_PASSWORD = pdfjs.PasswordResponses.INCORRECT_PASSWORD;
export const NOT_FOUND = parts.FindState.NOT_FOUND;
