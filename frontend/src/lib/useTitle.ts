import { useEffect } from "react";

/** The title of the browser tab. A file open on top of a page puts the page's title back when it closes. */
export function useTitle(title: string) {
  useEffect(() => {
    const before = document.title;
    document.title = title;
    return () => {
      document.title = before;
    };
  }, [title]);
}
