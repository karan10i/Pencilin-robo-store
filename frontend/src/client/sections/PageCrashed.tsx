import { EmptyState } from "../../components/EmptyState";
import { Button } from "../../components/ui/Button";
import { Text } from "../../components/ui/Text";

/** Shown by the router when a page throws an error. */
export function PageCrashed() {
  return (
    <EmptyState role="alert">
      <Text>This page stopped working. Your files are not affected.</Text>
      <Button onClick={() => window.location.reload()}>Reload the page</Button>
    </EmptyState>
  );
}
