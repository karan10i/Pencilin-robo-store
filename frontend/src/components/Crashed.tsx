import { ButtonRow } from "./ButtonRow";
import { Button } from "./ui/Button";
import { Text } from "./ui/Text";
import { Split } from "./Split";

/** Shown instead of a page that stopped because of a mistake in the code. */
export function Crashed() {
  return (
    <div className="brutal">
      <Split
        title="This page stopped working"
        intro={
          <>
            <Text>Load it again. If that doesn't help, go back to the start.</Text>
            <ButtonRow>
              <Button tone="accent" onClick={() => location.reload()}>
                Load again
              </Button>
              <Button href="/">Go to the start</Button>
            </ButtonRow>
          </>
        }
      />
    </div>
  );
}
