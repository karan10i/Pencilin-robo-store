import { Button } from "../../components/ui/Button";
import { Heading } from "../../components/ui/Heading";
import { IconButton } from "../../components/ui/IconButton";
import type { Chapter } from "./usePdf";
import "./Contents.css";

interface Props {
  chapters: Chapter[];
  onGo: (chapter: Chapter) => void;
  onClose: () => void;
}

/** The contents list that comes with the PDF. */
export function Contents({ chapters, onGo, onClose }: Props) {
  return (
    <nav
      className="v-contents"
      aria-label="Contents"
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.preventDefault(); // or the document closes too
        onClose();
      }}
    >
      <header>
        <Heading as="h3">Contents</Heading>
        <IconButton icon="close" label="Close contents" onClick={onClose} />
      </header>
      <Chapters chapters={chapters} onGo={onGo} />
    </nav>
  );
}

function Chapters({ chapters, onGo }: Omit<Props, "onClose">) {
  return (
    <ol>
      {chapters.map((chapter, i) => (
        <li key={i}>
          <Button variant="quiet" onClick={() => onGo(chapter)}>
            {chapter.title || "Untitled"}
          </Button>
          {chapter.items.length > 0 && <Chapters chapters={chapter.items} onGo={onGo} />}
        </li>
      ))}
    </ol>
  );
}
