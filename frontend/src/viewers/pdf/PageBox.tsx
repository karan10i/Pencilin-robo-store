import { useRef, useState } from "react";
import { TextInput } from "../../components/ui/TextInput";

/** "Page 3 of 12", where the number can be changed to go to a page. */
export function PageBox({ page, pages, onGo }: { page: number; pages: number; onGo: (page: number) => void }) {
  const [typed, setTyped] = useState<string | null>(null); // null: show the page in view
  const input = useRef<HTMLInputElement>(null);

  // Also when leaving the field, because iPhones have no Enter key for numbers.
  function go() {
    const n = Math.round(Number(typed));
    if (typed && n >= 1) onGo(Math.min(n, pages));
    setTyped(null);
  }

  return (
    <form
      className="v-page"
      onSubmit={(e) => {
        e.preventDefault();
        input.current!.blur();
      }}
    >
      <label>
        <span>Page </span>
        <TextInput
          ref={input}
          inputMode="numeric"
          enterKeyHint="go"
          aria-label="Page"
          value={typed ?? page}
          onChange={(e) => setTyped(e.target.value)}
          onFocus={(e) => e.target.select()}
          onBlur={go}
        />
      </label>{" "}
      of {pages}
    </form>
  );
}
