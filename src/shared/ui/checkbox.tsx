import { Check } from "lucide-preact";
import { cn } from "../utils/cn";

export interface CheckboxProps {
  checked: boolean;
  disabled?: boolean;
  ariaLabel: string;
  onCheckedChange: (checked: boolean) => void;
}

/** Accessible checkbox button: Space/Enter toggle, visible focus ring. */
export function Checkbox({ checked, disabled, ariaLabel, onCheckedChange }: CheckboxProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => {
        onCheckedChange(!checked);
      }}
      className={cn(
        "flex size-[18px] shrink-0 items-center justify-center rounded-[4px] border transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-40",
        checked
          ? "border-primary bg-primary text-primary-foreground"
          : "border-input bg-transparent hover:border-ring",
      )}
    >
      {checked && <Check className="size-3.5" strokeWidth={3} />}
    </button>
  );
}
