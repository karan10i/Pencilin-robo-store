import { useLayoutEffect, useRef } from "react";
import type { Item } from "../../api/types";
import { Disc } from "../../components/Disc";
import { FileType } from "../../components/FileType";
import { classes } from "../../components/ui/props";
import { typeOf } from "../../lib/format";
import "./Opening.css";

interface Props {
  item: Item;
  /** Plays it backwards: the disc goes into its sleeve, and the sleeve back to its place. */
  closing?: boolean;
  onDone: () => void;
}

/**
 * The moment a document opens: its sleeve comes up from the page, the disc slides out, and the sleeve becomes
 * the paper to read. It only lies over the reader, which is loading underneath. The motion is in Opening.css.
 */
export function Opening({ item, closing, onDone }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  // Tell the CSS where the sleeve is, seen from the middle of the top edge of the open one.
  useLayoutEffect(() => {
    const opening = ref.current!;
    const from = document
      .querySelector(`.items [data-path="${CSS.escape(item.path)}"] .strip`)
      ?.getBoundingClientRect();
    if (!from || from.bottom < 0 || from.top > window.innerHeight) return; // it then starts in the middle
    opening.style.setProperty("--x", `${from.left + from.width / 2 - window.innerWidth / 2}px`);
    opening.style.setProperty("--y", `${from.top - opening.offsetTop}px`);
    opening.style.setProperty("--scale", `${from.width / opening.offsetWidth}`);
  }, []);

  return (
    <div
      ref={ref}
      className={classes("opening", closing && "closing")}
      data-type={typeOf(item.name)}
      aria-hidden="true"
      onAnimationEnd={(e) => e.target === e.currentTarget && onDone()}
    >
      <Disc />
      <div className="opening-sleeve">
        <span className="opening-strip">
          <FileType name={item.name} />
        </span>
        <p>{item.name}</p>
      </div>
    </div>
  );
}
