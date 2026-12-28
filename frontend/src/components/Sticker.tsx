import { useId } from "react";
import { classes } from "./ui/props";
import "./Sticker.css";

interface Props {
  shape: "star" | "flower";
  material: "chrome" | "gel";
  className?: string;
}

/** A shiny sticker with a white edge, for decoration. The CSS of its parent gives it its size and place. */
export function Sticker({ shape, material, className }: Props) {
  const id = useId();
  const Shape = shape === "star" ? Star : Flower;
  return (
    <svg className={classes("sticker", material, className)} viewBox="-6 -6 112 112" aria-hidden="true">
      <defs>
        <linearGradient id={id} x2="0.3" y2="1">
          <stop stopColor="var(--top)" />
          <stop offset=".42" stopColor="var(--middle)" />
          <stop offset=".56" stopColor="var(--low)" />
          <stop offset="1" stopColor="var(--bottom)" />
        </linearGradient>
      </defs>
      <g fill="#fff" stroke="#fff" strokeWidth="11" strokeLinejoin="round">
        <Shape />
      </g>
      <g fill={`url(#${id})`} stroke="var(--low)" strokeWidth="1.5">
        <Shape />
      </g>
    </svg>
  );
}

/** Four points, as on everything that was new in 2001. */
const Star = () => <path d="M50 0C52 36 64 48 100 50 64 52 52 64 50 100 48 64 36 52 0 50 36 48 48 36 50 0Z" />;

const Flower = () => (
  <>
    {[0, 72, 144, 216, 288].map((angle) => (
      <ellipse key={angle} cx="50" cy="24" rx="18" ry="24" transform={`rotate(${angle} 50 50)`} />
    ))}
    <circle cx="50" cy="50" r="13" fill="#fffefa" />
  </>
);
