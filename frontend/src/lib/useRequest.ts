import { useState } from "react";
import { message } from "./message";

/** Runs one request at a time and keeps its error message. */
export function useRequest() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, run };
}
