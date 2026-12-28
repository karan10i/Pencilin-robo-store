import { memo, useId, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, MouseEvent } from "react";
import { api } from "../api/client";
import type { Item, Sheet } from "../api/types";
import { Button } from "../components/ui/Button";
import { useLoad } from "../lib/useLoad";
import { Loading, Problem } from "./shared";
import "./SheetViewer.css";

const ROW_HEIGHT = 28; // the same as --v-row in SheetViewer.css
const NUMBER_COLUMN = 52; // width of the column with the row numbers
const EXTRA_ROWS = 20; // rows kept ready above and below what is visible
const EXTRA_WIDTH = 400; // pixels of columns kept ready on the left and right

export function SheetViewer({ item }: { item: Item }) {
  const { data, error } = useLoad(item.path, () => api.sheets(item.path));
  const [open, setOpen] = useState(0);
  const id = useId();

  if (error) return <Problem>{error}</Problem>;
  if (!data) return <Loading>Opening the spreadsheet…</Loading>;
  if (data.length === 0) return <Problem>This spreadsheet has no sheets to show.</Problem>;

  function onTabKey(e: KeyboardEvent<HTMLDivElement>) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    e.stopPropagation();
    const next = (open + step + data!.length) % data!.length;
    setOpen(next);
    (e.currentTarget.children[next] as HTMLElement).focus();
  }

  return (
    <div className="v-column">
      <div className="v-column" role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${open}`}>
        <Grid key={open} sheet={data[open]} />
      </div>
      <div className="v-tabs" role="tablist" aria-label="Sheets" onKeyDown={onTabKey}>
        {data.map((sheet, i) => (
          <Button
            key={i}
            variant="quiet"
            role="tab"
            id={`${id}-${i}`}
            aria-selected={i === open}
            aria-controls={`${id}-panel`}
            tabIndex={i === open ? 0 : -1}
            onClick={() => setOpen(i)}
          >
            {sheet.name}
          </Button>
        ))}
      </div>
    </div>
  );
}

/** A table that only holds the cells near the visible part, so large sheets scroll smoothly. */
function Grid({ sheet: { name, rows, cut } }: { sheet: Sheet }) {
  const scroller = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState(0); // the first visible row, in steps of 10
  const [left, setLeft] = useState(0); // how far it is scrolled sideways, in steps of 200 pixels
  const [cell, setCell] = useState({ row: 0, column: 0 });
  const widths = useMemo(() => columnWidths(rows), [rows]);

  if (widths.length === 0) return <Problem>This sheet is empty.</Problem>;

  // The window can grow without a scroll event, so count what fits on the whole screen.
  const visible = Math.max(screen.height, screen.width);
  const from = Math.max(0, top - EXTRA_ROWS);
  const to = Math.min(rows.length, top + Math.ceil(visible / ROW_HEIGHT) + EXTRA_ROWS);
  const [first, end] = columnsBetween(widths, left - EXTRA_WIDTH, left + visible + EXTRA_WIDTH);

  function onScroll() {
    setTop(Math.floor(scroller.current!.scrollTop / ROW_HEIGHT / 10) * 10);
    setLeft(Math.floor(scroller.current!.scrollLeft / 200) * 200);
  }

  function onClick(e: MouseEvent) {
    const td = (e.target as Element).closest<HTMLElement>("td[data-column]");
    const tr = td?.closest("tr");
    if (td && tr) setCell({ row: Number(tr.dataset.row), column: Number(td.dataset.column) });
  }

  function onKeyDown(e: KeyboardEvent) {
    const step = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
    if (!step || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    e.stopPropagation();
    const row = Math.min(rows.length - 1, Math.max(0, cell.row + step[0]));
    const column = Math.min(widths.length - 1, Math.max(0, cell.column + step[1]));
    setCell({ row, column });
    showCell(row, column);
  }

  function showCell(row: number, column: number) {
    const box = scroller.current!;
    const y = row * ROW_HEIGHT;
    const x = widths.slice(0, column).reduce((sum, w) => sum + w, 0);
    // What is visible, without the headings that stay in place.
    const height = box.clientHeight - ROW_HEIGHT;
    const width = box.clientWidth - NUMBER_COLUMN;
    box.scrollTop = Math.min(y, Math.max(box.scrollTop, y + ROW_HEIGHT - height));
    box.scrollLeft = Math.min(x, Math.max(box.scrollLeft, x + widths[column] - width));
  }

  return (
    <>
      {/* The full text of the chosen cell, because long text is cut off in the table. */}
      <div className="v-cell" aria-live="polite">
        <strong>{columnName(cell.column) + (cell.row + 1)}</strong>
        <span>{rows[cell.row][cell.column] || "(empty)"}</span>
      </div>
      {cut && (
        <p className="v-note">
          This sheet is too large to show in full. These are the first {rows.length.toLocaleString()} rows and{" "}
          {widths.length} columns. Download the file to see the rest.
        </p>
      )}
      <div
        ref={scroller}
        className="v-grid"
        tabIndex={0}
        role="region"
        aria-label={`Sheet ${name}. Arrow keys move between cells.`}
        onScroll={onScroll}
        onKeyDown={onKeyDown}
      >
        <table
          aria-label={name}
          aria-rowcount={rows.length + 1}
          aria-colcount={widths.length + 1}
          style={{ width: NUMBER_COLUMN + widths.reduce((sum, w) => sum + w, 0) }}
          onClick={onClick}
        >
          <colgroup>
            <col style={{ width: NUMBER_COLUMN }} />
            {widths.map((width, i) => (
              <col key={i} style={{ width }} />
            ))}
          </colgroup>
          <thead>
            <tr aria-rowindex={1}>
              <td />
              <EmptyCells count={first} />
              {widths.slice(first, end).map((_, i) => (
                <th key={first + i} scope="col" aria-colindex={first + i + 2}>
                  {columnName(first + i)}
                </th>
              ))}
              <EmptyCells count={widths.length - end} />
            </tr>
          </thead>
          <tbody>
            <EmptyRows count={from} />
            {rows.slice(from, to).map((values, i) => (
              <Row
                key={from + i}
                index={from + i}
                values={values}
                first={first}
                end={end}
                columns={widths.length}
                chosen={cell.row === from + i ? cell.column : -1}
              />
            ))}
            <EmptyRows count={rows.length - to} />
          </tbody>
        </table>
      </div>
    </>
  );
}

// These take the place of the rows and columns that are not in the page.
function EmptyRows({ count }: { count: number }) {
  return count > 0 ? <tr aria-hidden="true" style={{ height: count * ROW_HEIGHT }} /> : null;
}
function EmptyCells({ count }: { count: number }) {
  return count > 0 ? <td aria-hidden="true" colSpan={count} /> : null;
}

interface RowProps {
  index: number;
  values: string[];
  first: number; // the first column to show
  end: number; // the column after the last one to show
  columns: number; // how many there are
  chosen: number; // the column of the chosen cell, or -1
}

const Row = memo(function Row({ index, values, first, end, columns, chosen }: RowProps) {
  const cells = [];
  for (let c = first; c < end; c++) {
    const value = values[c] ?? "";
    cells.push(
      <td
        key={c}
        className={isNumber(value) ? "v-number" : undefined}
        aria-colindex={c + 2}
        data-column={c}
        data-chosen={c === chosen || undefined}
      >
        {value}
      </td>,
    );
  }
  return (
    <tr aria-rowindex={index + 2} data-row={index}>
      <th scope="row">{index + 1}</th>
      <EmptyCells count={first} />
      {cells}
      <EmptyCells count={columns - end} />
    </tr>
  );
});

/** 1,234.50  -3  (12)  45%  ₹900  1.2e+5, but not dates or codes. */
const isNumber = (value: string) => /^[-+(]*[$€£¥₹]?\s?-?\d[\d,]*(\.\d+)?(e[-+]?\d+)?\s?[%)]?$/i.test(value);

/** A, B, … Z, AA, AB, … */
function columnName(index: number): string {
  const last = String.fromCharCode(65 + (index % 26));
  return index < 26 ? last : columnName(Math.floor(index / 26) - 1) + last;
}

/** Widths in pixels that suit the longest text in the first 200 rows, within limits. */
function columnWidths(rows: string[][]): number[] {
  const letters: number[] = [];
  rows.forEach((row, r) =>
    row.forEach((value, c) => {
      letters[c] = Math.max(letters[c] ?? 0, r < 200 ? value.length : 0);
    }),
  );
  return letters.map((count) => Math.min(320, Math.max(72, count * 8 + 22)));
}

/** The columns that lie between two distances from the left: the first, and the one after the last. */
function columnsBetween(widths: number[], start: number, stop: number): [number, number] {
  let x = 0;
  let first = 0;
  let end = 0;
  for (const width of widths) {
    if (x + width < start) first++;
    if (x < stop) end++;
    x += width;
  }
  return [first, end];
}
