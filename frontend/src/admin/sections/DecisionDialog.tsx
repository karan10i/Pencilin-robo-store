import type { Lead } from "../../api/types";
import { ConfirmDialog } from "../../components/ConfirmDialog";
import { Text } from "../../components/ui/Text";

interface Props {
  action: "approve" | "decline";
  lead: Lead;
  planGb: number;
  busy: boolean;
  error: string;
  onConfirm: () => void;
  onClose: () => void;
}

/** Asks once before approving or declining, and says what will happen. */
export function DecisionDialog({ action, lead, planGb, busy, ...dialog }: Props) {
  const approve = action === "approve";
  const name = approve ? "Approve" : "Decline";
  return (
    <ConfirmDialog
      title={`${name} ${lead.name}?`}
      confirm={name}
      confirmFirst
      tone={approve ? "good" : "danger"}
      busy={busy && "Saving…"}
      {...dialog}
    >
      {approve ? (
        <Text>
          They get {planGb} GB, and a mail to <strong>{lead.email}</strong> with a link to choose a password. You can't
          undo this here.
        </Text>
      ) : (
        <Text>They get no mail about it. You can still approve them later, under "Declined".</Text>
      )}
    </ConfirmDialog>
  );
}
