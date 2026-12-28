import { useEffect, useRef, useState } from "react";
import { api } from "../../api/client";
import type { Lead, LeadStatus } from "../../api/types";
import { EmptyState } from "../../components/EmptyState";
import { Loading } from "../../components/Loading";
import { Notice } from "../../components/Notice";
import { SiteHeader } from "../../components/SiteHeader";
import { Button } from "../../components/ui/Button";
import { Heading } from "../../components/ui/Heading";
import { Text } from "../../components/ui/Text";
import { message } from "../../lib/message";
import { useTitle } from "../../lib/useTitle";
import { TestInboxLink } from "../../components/TestInboxLink";
import { useSession } from "../../stores/session";
import { groups, resultText, type Action } from "../decisions";
import { DecisionDialog } from "../sections/DecisionDialog";
import { LeadCard } from "../sections/LeadCard";
import { LeadFilter } from "../sections/LeadFilter";
import { SpacePanel } from "../sections/SpacePanel";
import { useOverview } from "../useOverview";
import "./AdminPage.css";

/** What happened after the last button. */
interface Result {
  text: string;
  problem: boolean;
}

export function AdminPage() {
  const { overview, error, reload } = useOverview();
  const [status, setStatus] = useState<LeadStatus>("pending");
  const [words, setWords] = useState("");
  const [asking, setAsking] = useState<{ action: "approve" | "decline"; lead: Lead }>();
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState("");
  const [result, setResult] = useState<Result>();
  const resultRef = useRef<HTMLElement>(null);
  useTitle("Dashboard · Pikauvent");

  // The button that was pressed is often gone by now, so the focus goes to the result.
  useEffect(() => resultRef.current?.focus(), [result]);

  function start(action: Action, lead: Lead) {
    setResult(undefined);
    setDialogError("");
    if (action === "approve" || action === "decline") setAsking({ action, lead });
    else decide(action, lead);
  }

  async function decide(action: Action, lead: Lead) {
    setBusy(true);
    try {
      const { mail_error } = await api.decide(lead.id, action);
      await reload();
      setAsking(undefined);
      setResult({ text: resultText(action, lead, mail_error), problem: Boolean(mail_error) && action !== "decline" });
    } catch (e) {
      await reload(); // perhaps it was already decided in another tab
      if (action === "approve" || action === "decline") setDialogError(message(e));
      else setResult({ text: message(e), problem: true });
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    try {
      await useSession.getState().signOut(); // AdminArea then leaves this page
    } catch (e) {
      setResult({ text: message(e), problem: true });
    }
  }

  const search = words.trim().toLowerCase();
  const found = (overview?.leads ?? []).filter((lead) => `${lead.name}\n${lead.email}`.toLowerCase().includes(search));
  const shown = found.filter((lead) => lead.status === status);
  const group = groups.find((g) => g.status === status)!;

  return (
    <>
      <SiteHeader>
        <Button onClick={signOut}>Sign out</Button>
      </SiteHeader>
      <main>
        <Heading as="h1">Dashboard</Heading>
        <TestInboxLink />
        {error && (
          <Notice tone="danger" role="alert">
            {`The list could not be refreshed. ${error}`}
          </Notice>
        )}
        {result && (
          <Notice ref={resultRef} tabIndex={-1} tone={result.problem ? "danger" : "good"} role="status">
            {result.text}
          </Notice>
        )}
        {!overview && !error && <Loading />}
        {overview && (
          <>
            <SpacePanel space={overview.space} />
            <LeadFilter words={words} onWords={setWords} status={status} onStatus={setStatus} found={found} />
            {shown.length === 0 && (
              <EmptyState>
                <Text>
                  {search ? `No match under "${group.name}". The numbers above show matches elsewhere.` : group.empty}
                </Text>
              </EmptyState>
            )}
            <ul className="leads">
              {shown.map((lead) => (
                <LeadCard
                  key={lead.id}
                  lead={lead}
                  full={overview.space.places_left === 0}
                  busy={busy}
                  onAction={(action) => start(action, lead)}
                />
              ))}
            </ul>
          </>
        )}
      </main>
      {asking && overview && (
        <DecisionDialog
          {...asking}
          planGb={overview.space.plan_gb}
          busy={busy}
          error={dialogError}
          onConfirm={() => decide(asking.action, asking.lead)}
          onClose={() => setAsking(undefined)}
        />
      )}
    </>
  );
}
