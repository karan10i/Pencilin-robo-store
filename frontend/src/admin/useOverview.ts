import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api/client";
import type { Overview } from "../api/types";
import { message } from "../lib/message";

const EVERY_MINUTE = 60_000;

/** The space and the leads. No mail tells the admin about a new lead, so this keeps itself fresh. */
export function useOverview() {
  const [overview, setOverview] = useState<Overview>();
  const [error, setError] = useState("");
  const newest = useRef(0);

  /** `background` is for reloading by itself, which must not keep the admin signed in. */
  const reload = useCallback(async (options?: { background: boolean }) => {
    const mine = ++newest.current;
    try {
      const data = await api.overview(options);
      if (mine !== newest.current) return; // a later request knows better
      setOverview(data);
      setError("");
    } catch (e) {
      if (mine !== newest.current) return;
      setError(message(e));
    }
  }, []);

  useEffect(() => {
    const ifSeen = () => {
      if (!document.hidden) reload({ background: true });
    };
    reload();
    const timer = setInterval(ifSeen, EVERY_MINUTE);
    window.addEventListener("focus", ifSeen);
    document.addEventListener("visibilitychange", ifSeen);
    return () => {
      newest.current++; // ignore answers that are still on their way
      clearInterval(timer);
      window.removeEventListener("focus", ifSeen);
      document.removeEventListener("visibilitychange", ifSeen);
    };
  }, [reload]);

  return { overview, error, reload };
}
