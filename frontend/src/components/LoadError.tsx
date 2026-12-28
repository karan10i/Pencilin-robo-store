import type { ReactNode } from "react";
import { filesChanged } from "../lib/useLoad";
import { ButtonRow } from "./ButtonRow";
import { EmptyState } from "./EmptyState";
import { Button } from "./ui/Button";
import { Text } from "./ui/Text";

interface Props {
  message: string;
  onRetry?: () => void;
  /** Another way out, beside "Try again". */
  children?: ReactNode;
}

/** Shown when something could not be loaded. By itself it loads everything on the page again. */
export function LoadError({ message, onRetry = filesChanged, children }: Props) {
  return (
    <EmptyState role="alert">
      <Text>{message}</Text>
      <ButtonRow>
        <Button onClick={() => onRetry()}>Try again</Button>
        {children}
      </ButtonRow>
    </EmptyState>
  );
}
