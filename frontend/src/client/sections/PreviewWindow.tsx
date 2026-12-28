import { useEffect, useLayoutEffect, useState } from "react";
import { api } from "../../api/client";
import type { Item } from "../../api/types";
import { EmptyState } from "../../components/EmptyState";
import { Button } from "../../components/ui/Button";
import { IconButton } from "../../components/ui/IconButton";
import { Text } from "../../components/ui/Text";
import { features } from "../../features";
import { formatSize } from "../../lib/format";
import { useModal } from "../../lib/useModal";
import { useTitle } from "../../lib/useTitle";
import { FileViewer } from "../../viewers/FileViewer";
import { FullScreenButton } from "./FullScreenButton";
import { Opening } from "./Opening";
import "./PreviewWindow.css";

const EDIT_LIMIT = 1_000_000;

interface Props {
  item: Item;
  onClose: () => void;
  onPrevious?: () => void;
  onNext?: () => void;
}

/** An open file: its name and what can be done with it at the top, and its content below. */
export function PreviewWindow({ item, onClose, onPrevious, onNext }: Props) {
  const modal = useModal(onClose);
  const [opening, setOpening] = useState(false);
  useLayoutEffect(() => setOpening(true), []); // once the dialog is open, so that <Opening> can be measured
  const reading = item.view === "pdf"; // the reader uses the arrow keys to turn pages
  const canEdit = features.notes && (item.view === "text" || item.view === "markdown") && item.size < EDIT_LIMIT;
  useTitle(item.name);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented) return;
      if (usesKeys(e.target)) {
        if (e.key === "Escape") e.preventDefault(); // or the browser closes the dialog
        return;
      }
      if (e.shiftKey ? e.key === "P" : e.key === "ArrowLeft" && !reading) onPrevious?.();
      if (e.shiftKey ? e.key === "N" : e.key === "ArrowRight" && !reading) onNext?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <dialog className="preview" aria-label={item.name} {...modal}>
      {/* A dialog itself can't go full screen, so this can. */}
      <div className="preview-sheet">
        <header>
          <IconButton icon="close" label="Close" title="Close" onClick={onClose} />
          <Text as="h2" weight="bold" lines={1}>
            {item.name}
          </Text>
          {canEdit && (
            <Button icon="edit" to={`/note?${new URLSearchParams({ path: item.path })}`}>
              <span>Edit</span>
            </Button>
          )}
          <FullScreenButton />
          <Button icon="download" href={api.downloadUrl(item)} download>
            <span>Download</span>
          </Button>
          <IconButton icon="previous" label="Previous file" title="Previous file (Shift+P)" disabled={!onPrevious} onClick={onPrevious} />
          <IconButton icon="next" label="Next file" title="Next file (Shift+N)" disabled={!onNext} onClick={onNext} />
        </header>
        <div className="preview-body">
          {item.view ? <FileViewer key={item.path} item={item} /> : <NoViewer item={item} />}
        </div>
      </div>
      {opening && <Opening item={item} onDone={() => setOpening(false)} />}
    </dialog>
  );
}

function NoViewer({ item }: { item: Item }) {
  return (
    <EmptyState icon={item.kind}>
      <Text>This type of file can't be shown here. You can download it instead.</Text>
      <Button tone="accent" href={api.downloadUrl(item)} download>
        Download ({formatSize(item.size)})
      </Button>
    </EmptyState>
  );
}

/** True for fields and players, which use Escape and the arrow keys themselves. */
const usesKeys = (target: EventTarget | null) =>
  target instanceof Element && target.closest("input, textarea, select, [contenteditable], audio, video") !== null;
