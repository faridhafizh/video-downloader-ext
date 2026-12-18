import type { ComponentChildren } from "preact";
import type { LucideIcon } from "lucide-preact";

export interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  children?: ComponentChildren;
}

export function EmptyState({ icon: Icon, title, description, children }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
      <span className="mb-3 flex size-12 items-center justify-center rounded-full bg-secondary text-muted-foreground">
        <Icon className="size-6" strokeWidth={1.5} />
      </span>
      <p className="text-sm font-medium">{title}</p>
      <p className="mt-1 max-w-[260px] text-xs leading-relaxed text-muted-foreground">
        {description}
      </p>
      {children}
    </div>
  );
}
