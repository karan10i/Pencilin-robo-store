// pdf.js starts its worker from an address on the same site. The trial has no such address, only the
// code of the worker, so it hands pdf.js a running worker instead.
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import address from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url"; // a blob: address, see vite.config.ts

let last: Worker | undefined;

// pdf.js reads this for each document. The reader shows one at a time, so the worker before is not needed.
Object.defineProperty(pdfjs.GlobalWorkerOptions, "workerPort", {
  get() {
    last?.terminate();
    last = new Worker(address);
    return last;
  },
});
