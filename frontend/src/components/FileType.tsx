import { typeOf } from "../lib/format";
import "./FileType.css";

/** "PDF" or "Word", each in its own colour. */
export function FileType({ name }: { name: string }) {
  const type = typeOf(name);
  return (
    <span className="file-type" data-type={type}>
      {type}
    </span>
  );
}
