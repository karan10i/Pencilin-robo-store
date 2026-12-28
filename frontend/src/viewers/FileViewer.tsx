import { lazy, Suspense } from "react";
import type { ComponentType } from "react";
import type { Item } from "../api/types";
import { AudioViewer } from "./AudioViewer";
import { ImageViewer } from "./ImageViewer";
import { Loading, Problem } from "./shared";
import { SheetViewer } from "./SheetViewer";
import { TextViewer } from "./TextViewer";
import { VideoViewer } from "./VideoViewer";
import "./viewers.css";

type Viewer = ComponentType<{ item: Item }>;

// These two bring large libraries, so the browser fetches them only when they are needed.
const PdfViewer = whenNeeded(() => import("./pdf/PdfViewer").then((m) => m.PdfViewer));
const MarkdownViewer = whenNeeded(() => import("./MarkdownViewer").then((m) => m.MarkdownViewer));

/** Shows the content of one file. It fills its parent, which needs a definite height. */
export function FileViewer({ item }: { item: Item }) {
  const View = viewerFor(item);
  return (
    <div className="v-root">
      <Suspense fallback={<Loading />}>
        {/* The key starts the viewer afresh when another file is opened. */}
        <View key={`${item.path} ${item.modified}`} item={item} />
      </Suspense>
    </div>
  );
}

function viewerFor(item: Item): Viewer {
  switch (item.view) {
    case "image":
      return ImageViewer;
    case "audio":
      return AudioViewer;
    case "video":
      return VideoViewer;
    case "pdf":
      return PdfViewer;
    case "sheet":
      return SheetViewer;
    case "text":
      return TextViewer;
    case "markdown":
      return MarkdownViewer;
    default:
      return NoViewer;
  }
}

function NoViewer() {
  return <Problem>This type of file can't be shown here. You can download it.</Problem>;
}

function whenNeeded(load: () => Promise<Viewer>) {
  return lazy(() => load().then(asDefault, () => asDefault(NotLoaded)));
}

const asDefault = (viewer: Viewer) => ({ default: viewer });

function NotLoaded() {
  return <Problem>The viewer could not be loaded. Check your connection and reload the page.</Problem>;
}
