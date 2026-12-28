import type { CSSProperties, ReactNode } from "react";
import { classes } from "./ui/props";
import "./Metric.css";

interface Props {
  /** What the number counts, such as "documents". */
  label: string;
  value: string;
  tone: "lime" | "pink" | "tangerine" | "cobalt" | "white" | "black";
  pattern: "checks" | "rays" | "stripes" | "dots";
  /** How far it is, for a number with a limit or a target: a <Meter>. */
  meter?: ReactNode;
  /** One more line below. */
  note?: string;
  /** m: one of several numbers in a <MetricRow>. l: a section of the page, and the label is its heading. */
  size?: "m" | "l";
}

const tags = {
  m: { Poster: "div", Label: "dt", Line: "dd", Bar: "dd" },
  l: { Poster: "section", Label: "h2", Line: "p", Bar: "div" },
} as const;

/** One number as a loud flat poster. */
export function Metric({ label, value, tone, pattern, meter, note, size = "m" }: Props) {
  const { Poster, Label, Line, Bar } = tags[size];
  return (
    <Poster
      className={classes("metric", `size-${size}`)}
      data-tone={tone}
      data-pattern={pattern}
      style={{ "--length": value.length } as CSSProperties} /* a long number is written smaller */
    >
      <Label className="metric-label">{label}</Label>
      <Line className="metric-value">{value}</Line>
      {meter && <Bar className="metric-meter">{meter}</Bar>}
      {note && <Line className="metric-note">{note}</Line>}
    </Poster>
  );
}

/** Metrics of size m side by side, with a rule around each. */
export const MetricRow = ({ children }: { children: ReactNode }) => <dl className="metric-row">{children}</dl>;
