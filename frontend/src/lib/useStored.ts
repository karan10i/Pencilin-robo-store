import { useState } from "react";

/** Like useState for a string, but remembered in this browser. */
export function useStored(name: string, first: string) {
  const [value, setValue] = useState(() => localStorage.getItem(name) ?? first);
  const store = (next: string) => {
    localStorage.setItem(name, next);
    setValue(next);
  };
  return [value, store] as const;
}
