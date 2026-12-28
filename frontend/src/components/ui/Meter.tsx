import type { Tone } from "./props";
import "./Meter.css";

interface Props {
  label: string;
  value: number;
  max?: number;
  /** For screen readers, such as "24 of 40 GB". Without it they read a percentage. */
  text?: string;
  tone?: Tone;
  /** progressbar: for something that is on its way. meter: for a part of a whole. */
  role?: "progressbar" | "meter";
}

/** A bar that is filled as far as `value` goes. */
export function Meter({ label, value, max = 100, text, tone = "accent", role = "progressbar" }: Props) {
  return (
    <div
      className={`meter tone-${tone}`}
      role={role}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.round(value)}
      aria-valuetext={text}
    >
      {value > 0 && <div style={{ width: `${Math.min(100, (value / max) * 100)}%` }} />}
    </div>
  );
}
