import { useLayoutEffect, useRef, useState } from "react";
import { ApiError } from "../../api/client";
import type { Item } from "../../api/types";
import { useDocuments } from "../../stores/documents";
import { lastPage, rememberPage } from "./lastPage";
import { makeViewer, NOT_FOUND, onPinch, openPdf, WRONG_PASSWORD } from "./pdfjs";

const COMFORTABLE = "auto"; // pdf.js: the full width on a phone, a readable size on a wide screen
const FULL_WIDTH = "page-width";
const isFitted = (size: string) => size === COMFORTABLE || size === FULL_WIDTH; // the person hasn't zoomed

export type PdfState =
  | { step: "loading"; percent?: number } // of the download
  | { step: "password"; wrong: boolean; send: (password: string) => void }
  | { step: "ready" }
  | { step: "error"; message: string };

/** A line of the contents list that the PDF brings along. */
export interface Chapter {
  title: string;
  dest: string | unknown[] | null;
  items: Chapter[];
}

export interface Found {
  current: number;
  total: number;
  none: boolean; // the search is over and found nothing
}

type Parts = ReturnType<typeof makeViewer>;

function whatFailed(e: unknown): string {
  if (e instanceof ApiError) return e.message;
  if (e instanceof Error && e.name === "InvalidPDFException") {
    return "This PDF is damaged and can't be shown. You can download it.";
  }
  return "This document can't be shown here. You can download it.";
}

/** Runs pdf.js for one document: opens it, keeps track of where you are, and gives the things you can do. */
export function usePdf(item: Item) {
  const box = useRef<HTMLDivElement>(null); // the element that scrolls
  const parts = useRef<Parts>(null);
  const scrolledFrom = useRef(0);
  const [state, setState] = useState<PdfState>({ step: "loading" });
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [found, setFound] = useState<Found | null>(null);
  const [resumedAt, setResumedAt] = useState(0); // the page it continued at, 0 when it started at the beginning
  const [quiet, setQuiet] = useState(false); // true while reading on: phones then hide the controls

  // Not useEffect: when closing, pdf.js needs the page elements to be there still.
  useLayoutEffect(() => {
    const container = box.current!;
    const closed = new AbortController();
    const { signal } = closed;
    parts.current = makeViewer(container, signal);
    const { eventBus, linkService, viewer } = parts.current;

    let task: ReturnType<typeof openPdf> | undefined;
    const open = async () => {
      const onProgress = (percent: number) => setState({ step: "loading", percent });
      const bytes = await useDocuments.getState().open(item, { signal, onProgress });
      if (signal.aborted) return;

      task = openPdf(bytes);
      task.onPassword = (send: (password: string) => void, reason: number) =>
        setState({ step: "password", wrong: reason === WRONG_PASSWORD, send });
      const pdf = await task.promise;
      if (signal.aborted) return;

      viewer.setDocument(pdf);
      linkService.setDocument(pdf);
      setPages(pdf.numPages);
      const outline = await pdf.getOutline().catch(() => null); // a damaged contents list: read without it
      if (!signal.aborted) setChapters(outline ?? []);
    };
    open().catch((e) => {
      if (!signal.aborted) setState({ step: "error", message: whatFailed(e) });
    });

    const start = lastPage(item);
    eventBus.on("pagesinit", () => {
      viewer.currentScaleValue = COMFORTABLE;
      if (start > 1 && start <= viewer.pagesCount) {
        viewer.currentPageNumber = start;
        setResumedAt(start);
      } else {
        container.scrollTop = 0; // pdf.js scrolls to the page itself, past the space above it
      }
      scrolledFrom.current = container.scrollTop;
      setState({ step: "ready" });
    });
    // Until now every page counted as big as the first one. Go to the right place again if that was wrong.
    eventBus.on("pagesloaded", () => {
      if (!viewer.hasEqualPageSizes && start > 1 && viewer.currentPageNumber === start) viewer.currentPageNumber = start;
    });
    eventBus.on("pagechanging", (e: { pageNumber: number }) => {
      setPage(e.pageNumber);
      rememberPage(item, e.pageNumber);
    });
    eventBus.on("scalechanging", (e: { scale: number }) => setZoom(e.scale));

    type Matches = { matchesCount: { current: number; total: number }; state?: number };
    const onFound = ({ matchesCount, state }: Matches) =>
      setFound({ ...matchesCount, none: state === NOT_FOUND });
    eventBus.on("updatefindmatchescount", onFound);
    eventBus.on("updatefindcontrolstate", onFound);

    const onScroll = () => {
      const moved = container.scrollTop - scrolledFrom.current;
      if (Math.abs(moved) < 12) return;
      scrolledFrom.current = container.scrollTop;
      setQuiet(moved > 0);
    };
    container.addEventListener("scroll", onScroll, { signal });

    // Fit the page again when the window changes, unless the person has zoomed.
    const resized = new ResizeObserver(() => {
      const size = viewer.currentScaleValue;
      if (viewer.pagesCount && isFitted(size)) viewer.currentScaleValue = size;
    });
    resized.observe(container);

    // pdf.js rounds the zoom to whole percents, so very small steps are collected first.
    let factor = 1;
    const zoomAt = (step: number, x: number, y: number) => {
      factor *= step;
      if (!viewer.pagesCount || Math.abs(factor - 1) < 0.03) return;
      viewer.updateScale({ scaleFactor: factor, drawingDelay: 400, origin: [x, y] });
      factor = 1;
    };
    // Ctrl + wheel, which is also what a touchpad pinch sends.
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      zoomAt(Math.exp(-e.deltaY * (Math.abs(e.deltaY) < 50 ? 0.01 : 0.002)), e.clientX, e.clientY);
    };
    container.addEventListener("wheel", onWheel, { passive: false, signal });
    onPinch(container, signal, zoomAt);

    return () => {
      resized.disconnect();
      viewer.setDocument(null as never); // stops drawing
      linkService.setDocument(null);
      closed.abort();
      task?.destroy();
    };
  }, []); // FileViewer makes a new viewer for each file

  /** After a jump the controls hide on phones, or they would cover the line you jumped to. */
  const landed = () => {
    scrolledFrom.current = box.current!.scrollTop;
    setQuiet(true);
  };

  return {
    box,
    state,
    setState,
    page,
    pages,
    zoom,
    chapters,
    found,
    resumedAt,
    quiet,
    setQuiet,

    goToPage(n: number) {
      parts.current!.viewer.currentPageNumber = Math.min(pages, Math.max(1, n));
      if (n <= 1) box.current!.scrollTop = 0; // also show the space above the first page
      landed();
    },
    async goToChapter({ dest }: Chapter) {
      if (dest) await parts.current!.linkService.goToDestination(dest);
      landed();
    },
    /** Zoomed in until the page is wider than the window, so the arrow keys are needed to move sideways. */
    isZoomedWide() {
      const { viewer } = parts.current!;
      return !isFitted(viewer.currentScaleValue) && viewer.getPageView(page - 1).width > box.current!.clientWidth;
    },
    zoomIn: () => parts.current!.viewer.increaseScale(),
    zoomOut: () => parts.current!.viewer.decreaseScale(),
    zoomReset: () => (parts.current!.viewer.currentScaleValue = COMFORTABLE),
    fitWidth: () => (parts.current!.viewer.currentScaleValue = FULL_WIDTH),

    /** Marks every match and goes to the next one, or the previous one. */
    find(query: string, step: "new" | "next" | "previous" = "new") {
      if (step === "new") setFound(null);
      parts.current!.eventBus.dispatch("find", {
        type: step === "new" ? "" : "again",
        query,
        highlightAll: true,
        findPrevious: step === "previous",
      });
    },
    stopFinding: () => parts.current!.eventBus.dispatch("findbarclose", {}),
  };
}
