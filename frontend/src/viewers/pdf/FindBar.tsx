import { useState } from "react";
import { Form } from "../../components/Form";
import { IconButton } from "../../components/ui/IconButton";
import { Text } from "../../components/ui/Text";
import { TextInput } from "../../components/ui/TextInput";
import type { Found } from "./usePdf";
import "./FindBar.css";

interface Props {
  found: Found | null;
  onFind: (query: string, step?: "new" | "next" | "previous") => void;
  onClose: () => void;
}

export function FindBar({ found, onFind, onClose }: Props) {
  const [query, setQuery] = useState("");

  let result = "";
  if (query && found?.none) result = "Not found";
  else if (query && found?.total) result = `${found.current} of ${found.total}`;

  return (
    <Form
      className="v-find"
      role="search"
      onSubmit={() => query && onFind(query, "next")}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault(); // or the document closes too
          onClose();
        } else if (e.key === "Enter" && e.shiftKey && query) {
          e.preventDefault();
          onFind(query, "previous");
        }
      }}
    >
      <TextInput
        variant="quiet"
        aria-label="Find in this document"
        placeholder="Find in this document"
        autoFocus
        autoComplete="off"
        enterKeyHint="search"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          onFind(e.target.value);
        }}
      />
      <Text as="span" size="s" tone="muted" className="v-found" role="status">
        {result}
      </Text>
      <IconButton
        icon="previous"
        label="Previous match"
        disabled={!found?.total}
        onClick={() => onFind(query, "previous")}
      />
      <IconButton icon="next" label="Next match" type="submit" disabled={!found?.total} />
      <IconButton icon="close" label="Close search" onClick={onClose} />
    </Form>
  );
}
