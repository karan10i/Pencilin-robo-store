import { useId, useState } from "react";
import type { Lead } from "../../api/types";
import { ButtonRow } from "../../components/ButtonRow";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { Heading } from "../../components/ui/Heading";
import type { Tone } from "../../components/ui/props";
import { Text } from "../../components/ui/Text";
import { actionNames, actionsFor, type Action } from "../decisions";
import "./LeadCard.css";

const time = (seconds: number) =>
  new Date(seconds * 1000).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });

const tones: Record<Action, Tone> = { approve: "good", waitlist: "warn", decline: "plain", resend: "plain" };

interface Props {
  lead: Lead;
  full: boolean; // no places left
  busy: boolean;
  onAction: (action: Action) => void;
}

/** One request: who it is, what they want, and what can be done with it. */
export function LeadCard({ lead, full, busy, onAction }: Props) {
  return (
    <Card as="li" raised="m" className="lead">
      <Person lead={lead} />
      <UseCase text={lead.use_case} />
      <Actions lead={lead} full={full} busy={busy} onAction={onAction} />
    </Card>
  );
}

function Person({ lead }: { lead: Lead }) {
  return (
    <div className="lead-person">
      <Heading as="h3" dir="auto">
        {lead.name}
      </Heading>
      <Text>{lead.email}</Text>
      <Text size="s" tone="muted">
        Asked {time(lead.created)}
      </Text>
      {lead.decided && (
        <Text size="s" tone="muted">
          Decided {time(lead.decided)}
        </Text>
      )}
      {lead.status === "approved" && (
        <Text size="s" tone="muted">
          {lead.password_set ? "Has chosen a password" : "Has not chosen a password yet"}
        </Text>
      )}
    </div>
  );
}

function UseCase({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const long = text.length > 280 || text.split("\n").length > 4;
  return (
    <div>
      <Text dir="auto" verbatim className="lead-use-case" lines={long && !open ? 4 : undefined}>
        {text}
      </Text>
      {long && (
        <Button variant="link" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? "Show less" : "Show all"}
        </Button>
      )}
    </div>
  );
}

function Actions({ lead, full, busy, onAction }: Props) {
  const reasonId = useId();
  const actions = actionsFor(lead);
  const cannotApprove = full && actions.includes("approve");
  if (actions.length === 0) return null;
  return (
    <ButtonRow className="lead-actions">
      {actions.map((action) => (
        <Button
          key={action}
          size="s"
          tone={tones[action]}
          aria-label={`${actionNames[action]}: ${lead.name}`}
          aria-describedby={action === "approve" && cannotApprove ? reasonId : undefined}
          disabled={busy || (action === "approve" && cannotApprove)}
          onClick={() => onAction(action)}
        >
          {actionNames[action]}
        </Button>
      ))}
      {cannotApprove && (
        <Text id={reasonId} size="s" tone="muted">
          No places left, so you can't approve.
        </Text>
      )}
    </ButtonRow>
  );
}
