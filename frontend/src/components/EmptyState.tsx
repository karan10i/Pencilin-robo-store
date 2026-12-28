import type { ReactNode } from "react";
import { Heading } from "./ui/Heading";
import { Icon, type IconName } from "./ui/Icon";
import { classes } from "./ui/props";
import "./EmptyState.css";

interface Props {
  title?: string;
  icon?: IconName;
  /** For when something went wrong. */
  role?: "alert";
  children: ReactNode;
}

/** Stands where the content would be: there is none, or it could not be shown. */
export function EmptyState({ title, icon, role, children }: Props) {
  return (
    <div className={classes("empty-state", title !== undefined && "titled")} role={role}>
      {icon && <Icon name={icon} size="l" />}
      {title !== undefined && (
        <Heading as="p" size="l">
          {title}
        </Heading>
      )}
      {children}
    </div>
  );
}
