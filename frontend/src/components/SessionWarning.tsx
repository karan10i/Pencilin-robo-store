import { stillHere } from "../stores/activity";
import { useSession } from "../stores/session";
import { ButtonRow } from "./ButtonRow";
import { Dialog } from "./Dialog";
import { Button } from "./ui/Button";
import { Text } from "./ui/Text";

/** Opens by itself in the last minute before someone is signed out. */
export function SessionWarning() {
  const secondsLeft = useSession((s) => s.secondsLeft);
  if (secondsLeft === null) return null;
  return (
    <Dialog title="Are you still there?" onClose={stillHere}>
      <Text>
        You haven't done anything for a while. For safety, you will be signed out in{" "}
        <strong>{secondsLeft === 1 ? "1 second" : `${secondsLeft} seconds`}</strong>.
      </Text>
      <ButtonRow>
        <Button tone="accent" autoFocus onClick={stillHere}>
          Stay signed in
        </Button>
      </ButtonRow>
    </Dialog>
  );
}
