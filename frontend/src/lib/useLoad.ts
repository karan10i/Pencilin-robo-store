import { useEffect, useState } from "react";
import { message } from "./message";

const CHANGED = "files-changed";

/** Call after anything in the storage changed. Open lists and the space meter then load again. */
export const filesChanged = () => window.dispatchEvent(new Event(CHANGED));

interface Loaded<T> {
  key: string;
  data?: T;
  error?: string;
}

/**
 * Load data for a page. `key` says what is loaded, such as the folder path: a new key loads again.
 * While a reload runs, or if it fails, the earlier data stays.
 */
export function useLoad<T>(key: string, load: () => Promise<T>): Loaded<T> {
  const [state, setState] = useState<Loaded<T>>({ key });

  useEffect(() => {
    let newest = 0;
    const run = async () => {
      const mine = ++newest;
      try {
        const data = await load();
        if (mine === newest) setState({ key, data });
      } catch (e) {
        if (mine === newest) {
          setState((old) => ({ key, data: old.key === key ? old.data : undefined, error: message(e) }));
        }
      }
    };
    run();
    window.addEventListener(CHANGED, run);
    return () => {
      newest = -1; // ignore answers that are still on their way
      window.removeEventListener(CHANGED, run);
    };
    // `load` is a new function on every render. `key` decides when to load again.
  }, [key]);

  return state.key === key ? state : { key };
}
