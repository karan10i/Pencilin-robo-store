import { api } from "../api/client";
import type { Item } from "../api/types";
import { useLoad } from "../lib/useLoad";
import { Loading, Problem } from "./shared";

export const MAX_TEXT = 2 * 1024 * 1024; // bytes; more makes the page slow

export function TextViewer({ item }: { item: Item }) {
  if (item.size >= MAX_TEXT) return <TooBig />;
  return <Text item={item} />;
}

export function TooBig() {
  return <Problem>This file is too big to show here (the limit is 2 MB). You can download it.</Problem>;
}

function Text({ item }: { item: Item }) {
  const { data, error } = useLoad(item.path, () => api.text(item.path));
  if (error) return <Problem>{error}</Problem>;
  if (data === undefined) return <Loading />;
  if (data === "") return <Problem>This file is empty.</Problem>;
  return (
    <pre className="v-text" tabIndex={0} role="region" aria-label={item.name}>
      {data}
    </pre>
  );
}
