import { Button } from "./ui/Button";
import type { IconName } from "./ui/Icon";
import { classes } from "./ui/props";
import "./ChoiceGroup.css";

export interface Choice<T extends string> {
  value: T;
  label: string;
  /** Shown instead of the label. */
  icon?: IconName;
  /** Shown after the label. */
  count?: number;
  title?: string;
}

interface Props<T extends string> {
  /** What is chosen here, for screen readers. */
  label: string;
  choices: Choice<T>[];
  value: T;
  onChange: (value: T) => void;
  /** switch: buttons in a groove. plain: each one on its own. */
  variant?: "switch" | "plain";
  className?: string;
}

/** Buttons beside each other, of which one is pressed. */
export function ChoiceGroup<T extends string>({ label, choices, value, onChange, variant = "switch", className }: Props<T>) {
  return (
    <div className={classes("choice-group", variant, className)} role="group" aria-label={label}>
      {choices.map((choice) => (
        <Button
          key={choice.value}
          variant="quiet"
          icon={choice.icon}
          title={choice.title}
          aria-label={choice.icon && choice.label}
          aria-pressed={choice.value === value}
          data-value={choice.value}
          onClick={() => onChange(choice.value)}
        >
          {!choice.icon && <span>{choice.label}</span>}
          {choice.count !== undefined && <span className="count"> {choice.count}</span>}
        </Button>
      ))}
    </div>
  );
}
