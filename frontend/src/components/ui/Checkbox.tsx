import "./Checkbox.css";

interface Props {
  /** What it stands for, for screen readers. */
  label: string;
  checked: boolean;
  /** Shows a dash: some of what it stands for is ticked. */
  partly?: boolean;
  onChange: () => void;
}

/** A tick box. The label around it makes the small box easy to hit. */
export function Checkbox({ label, checked, partly = false, onChange }: Props) {
  return (
    <label className="checkbox">
      <input
        type="checkbox"
        aria-label={label}
        checked={checked}
        ref={(box) => {
          if (box) box.indeterminate = partly;
        }}
        onChange={onChange}
      />
    </label>
  );
}
