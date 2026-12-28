import type { ElementType, HTMLAttributes, Ref } from "react";
import { classes, type Size, type Tone } from "./props";
import "./Card.css";

interface Props extends HTMLAttributes<HTMLElement> {
  as?: ElementType;
  tone?: Tone;
  /** The space inside. */
  padding?: Size;
  /** The size of the text in it. */
  text?: Size;
  /** Lies above the page: its shadow. */
  raised?: "m" | "l";
  /** In the collage: a Heading that comes first stands on a torn strip, like the title of a Dialog. */
  strip?: boolean;
  ref?: Ref<HTMLElement>;
}

/** A block of its own: a sheet, a panel, a coloured area. Its content is laid out from top to bottom. */
export function Card({ as: Tag = "div", tone = "plain", padding = "m", text, raised, strip, className, ...rest }: Props) {
  return (
    <Tag
      className={classes(
        "card",
        `tone-${tone}`,
        `padding-${padding}`,
        text && `text-${text}`,
        raised && `raised-${raised}`,
        strip && "with-strip",
        className,
      )}
      {...rest}
    />
  );
}
