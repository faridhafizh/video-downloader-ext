import type { ComponentChildren } from "preact";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../utils/cn";
import type { VideoType } from "../types";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
  {
    variants: {
      variant: {
        secondary: "border-transparent bg-secondary text-secondary-foreground",
        hls: "border-transparent bg-hls/15 text-hls",
        mp4: "border-transparent bg-mp4/15 text-mp4",
        webm: "border-transparent bg-webm/15 text-webm",
        other: "border-transparent bg-emerald-500/15 text-emerald-400",
        destructive: "border-transparent bg-destructive/15 text-destructive",
        outline: "text-muted-foreground",
      },
    },
    defaultVariants: {
      variant: "secondary",
    },
  },
);

/** Map a video type to its badge variant and short label. */
export function videoTypeBadge(type: VideoType): {
  variant: VariantProps<typeof badgeVariants>["variant"];
  label: string;
} {
  switch (type) {
    case "HLS":
      return { variant: "hls", label: "HLS" };
    case "MP4":
      return { variant: "mp4", label: "MP4" };
    case "WEBM":
      return { variant: "webm", label: "WebM" };
    case "OGG":
      return { variant: "other", label: "OGG" };
    case "DASH":
      return { variant: "outline", label: "DASH" };
    default:
      return { variant: "secondary", label: "Video" };
  }
}

export interface BadgeProps extends VariantProps<typeof badgeVariants> {
  className?: string;
  children?: ComponentChildren;
}

export function Badge({ className, variant, children }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)}>{children}</span>;
}
