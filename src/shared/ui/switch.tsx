import { cn } from "../utils/cn";

export interface SwitchProps {
  checked: boolean;
  disabled?: boolean;
  ariaLabel: string;
  onCheckedChange: (checked: boolean) => void;
}

/** Toggle switch with `role="switch"` semantics. */
export function Switch({ checked, disabled, ariaLabel, onCheckedChange }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => {
        onCheckedChange(!checked);
      }}
      className={cn(
        "inline-flex h-5 w-9 shrink-0 items-center rounded-full border border-transparent shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50",
        checked ? "bg-primary" : "bg-secondary",
      )}
    >
      <span
        className={cn(
          "pointer-events-none block size-4 rounded-full shadow transition-transform",
          checked ? "translate-x-[18px] bg-primary-foreground" : "translate-x-0.5 bg-foreground",
        )}
      />
    </button>
  );
}
