import { useEffect, useId, useState } from "react";
import type { Item } from "../../api/types";
import { ChoiceGroup } from "../../components/ChoiceGroup";
import { Button } from "../../components/ui/Button";
import { IconButton } from "../../components/ui/IconButton";
import { useStored } from "../../lib/useStored";
import { ZoomButtons } from "../shared";
import { Contents } from "./Contents";
import { CoverSheet } from "./CoverSheet";
import { FindBar } from "./FindBar";
import { PageBox } from "./PageBox";
import { usePdf } from "./usePdf";
import "./pdf.css";
import "./pdfjs.css";
import "./bar.css";
import "./papers.css";

const papers = [
  { value: "white", label: "White", title: "White paper" },
  { value: "warm", label: "Warm", title: "Warm paper" },
  { value: "night", label: "Night", title: "Night paper" },
];

/** The reader, for PDFs and for the Word files that the backend turns into PDFs. */
export function PdfViewer({ item }: { item: Item }) {
  const pdf = usePdf(item);
  const { box, state, page, pages, chapters } = pdf;
  const [paper, setPaper] = useStored("paper", "white");
  const [finding, setFinding] = useState(false);
  const [contents, setContents] = useState(false);
  const [resumed, setResumed] = useState(true); // still show where it continued
  const optionsId = useId();
  const ready = state.step === "ready";

  // With the pages in focus, the browser itself scrolls with the arrows, space, Page Up and Page Down.
  const focusPages = () => box.current!.focus({ preventScroll: true });
  useEffect(() => {
    if (ready) focusPages();
  }, [ready]);

  const stopFinding = () => {
    setFinding(false);
    pdf.stopFinding();
    focusPages();
  };

  useEffect(() => {
    if (!ready) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as Element;
      const dialog = target.closest("dialog");
      if (e.defaultPrevented || e.altKey || (dialog && !dialog.contains(box.current))) return;
      if (e.ctrlKey || e.metaKey) {
        // The browser's own search only sees the few pages that are drawn.
        if (e.key.toLowerCase() !== "f") return;
        e.preventDefault();
        setFinding(true);
        return;
      }
      if (target.closest("input, select, textarea")) return;
      const keys: Record<string, () => void> = {
        "+": pdf.zoomIn,
        "=": pdf.zoomIn,
        "-": pdf.zoomOut,
        "0": pdf.zoomReset,
      };
      const { clientHeight, scrollHeight } = box.current!;
      if (!pdf.isZoomedWide()) {
        keys.ArrowLeft = () => pdf.goToPage(page - 1);
        keys.ArrowRight = () => pdf.goToPage(page + 1);
      }
      if (target !== box.current) {
        // The focus is on a button or nowhere: move it to the pages, and do this first step here.
        const scroll = (by: number) => () => {
          focusPages();
          box.current!.scrollBy(0, by);
        };
        keys.ArrowUp = scroll(-60);
        keys.ArrowDown = scroll(60);
        keys.PageUp = scroll(-clientHeight * 0.9);
        keys.PageDown = scroll(clientHeight * 0.9);
        keys.Home = scroll(-scrollHeight);
        keys.End = scroll(scrollHeight);
        if (!target.closest("button, a")) keys[" "] = scroll(clientHeight * (e.shiftKey ? -0.9 : 0.9));
      }
      if (!keys[e.key]) return;
      e.preventDefault();
      keys[e.key]();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // A tap on the page brings the controls back, or hides them.
  const onTap = (e: React.MouseEvent) => {
    const onLink = (e.target as Element).closest("a");
    if (!onLink && getSelection()?.isCollapsed !== false) pdf.setQuiet(!pdf.quiet);
  };

  return (
    <div className="v-column v-reader" data-paper={paper} data-quiet={pdf.quiet && !finding && !contents}>
      {finding && <FindBar found={pdf.found} onFind={pdf.find} onClose={stopFinding} />}
      <div className="v-desk">
        {contents && (
          <Contents
            chapters={chapters}
            onGo={(chapter) => {
              pdf.goToChapter(chapter);
              if (window.innerWidth < 800) setContents(false); // there it covers the page
              focusPages();
            }}
            onClose={() => {
              setContents(false);
              focusPages();
            }}
          />
        )}
        <div className="v-pdf">
          <div ref={box} className="v-pdf-scroll" tabIndex={0} role="region" aria-label={item.name} onClick={onTap}>
            <div className="pdfViewer" />
          </div>
          {!ready && <CoverSheet item={item} state={state} onSent={() => pdf.setState({ step: "loading" })} />}
        </div>
      </div>

      {ready && resumed && pdf.resumedAt > 0 && Math.abs(page - pdf.resumedAt) < 2 && (
        <div className="v-resumed" role="status">
          Continued at page {pdf.resumedAt}
          <Button
            onClick={() => {
              pdf.goToPage(1);
              setResumed(false);
              focusPages();
            }}
          >
            Start from the beginning
          </Button>
        </div>
      )}

      {ready && (
        <div className="v-bar">
          <div className="v-progress" style={{ width: `${(page / pages) * 100}%` }} />
          <div className="v-tools">
            {chapters.length > 0 && (
              <IconButton
                icon="list"
                label="Contents"
                title="Contents"
                aria-expanded={contents}
                onClick={() => setContents(!contents)}
              />
            )}
            <IconButton
              icon="search"
              label="Find in this document"
              title="Find (Ctrl+F)"
              aria-expanded={finding}
              onClick={() => (finding ? stopFinding() : setFinding(true))}
            />
          </div>
          <PageBox page={page} pages={pages} onGo={pdf.goToPage} />
          <IconButton icon="display" label="Size and paper" className="v-options-button" popoverTarget={optionsId} />
          {/* On phones a popover behind that button. On wide screens it is always shown. */}
          <div id={optionsId} className="v-options" popover="auto">
            <ZoomButtons
              label={`${Math.round(pdf.zoom * 100)}%`}
              onOut={pdf.zoomOut}
              onFit={pdf.zoomReset}
              onIn={pdf.zoomIn}
            />
            <Button variant="quiet" icon="fitWidth" className="v-fit" onClick={pdf.fitWidth} title="Fit width">
              <span>Fit width</span>
            </Button>
            <ChoiceGroup label="Paper" variant="plain" className="v-papers" choices={papers} value={paper} onChange={setPaper} />
          </div>
        </div>
      )}
    </div>
  );
}
