import { useEffect, useState } from "react";
import { LoadError } from "../../components/LoadError";
import { Loading } from "../../components/Loading";
import { message } from "../../lib/message";
import { useSession } from "../../stores/session";

/** Signing out is a page of its own, so the note editor can first ask about unsaved changes. */
export function SignOutPage() {
  const [error, setError] = useState("");

  const signOut = () => {
    setError("");
    useSession.getState().signOut().catch((e) => setError(message(e))); // App then leaves this page
  };
  useEffect(signOut, []);

  return error ? <LoadError message={`You are still signed in. ${error}`} onRetry={signOut} /> : <Loading />;
}
