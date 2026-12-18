import { useState } from "preact/hooks";
import { ChevronDown, Download, Gauge, Globe, Loader2, X } from "lucide-preact";
import type { HlsVariant } from "../../../features/download/hls-parser";
import type { DetectedVideo } from "../../../shared/types";
import { isDownloadableType } from "../../../shared/utils/filename";
import {
  formatBytes,
  formatRelativeTime,
  formatResolution,
  getDomainName,
} from "../../../shared/utils/format";
import { Badge, videoTypeBadge } from "../../../shared/ui/badge";
import { Button } from "../../../shared/ui/button";
import { Checkbox } from "../../../shared/ui/checkbox";
import { Progress } from "../../../shared/ui/progress";
import { cn } from "../../../shared/utils/cn";

export type VariantsState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; variants: HlsVariant[] }
  | { status: "error"; message: string };

export interface DownloadUiState {
  statusText: string;
  percent: number;
}

export interface VideoCardProps {
  video: DetectedVideo;
  selected: boolean;
  downloadState: DownloadUiState | undefined;
  variantsState: VariantsState;
  qualityValue: string;
  onToggleSelected: (checked: boolean) => void;
  onDownload: () => void;
  onCancelDownload: () => void;
  onLoadVariants: () => void;
  onQualityChange: (variantUrl: string) => void;
}

const SELECT_CLASS =
  "h-8 w-full rounded-md border border-input bg-secondary px-2 text-xs shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";

export function VideoCard({
  video,
  selected,
  downloadState,
  variantsState,
  qualityValue,
  onToggleSelected,
  onDownload,
  onCancelDownload,
  onLoadVariants,
  onQualityChange,
}: VideoCardProps) {
  const [isQualityOpen, setIsQualityOpen] = useState(false);
  const { variant: badgeVariant, label } = videoTypeBadge(video.type);
  const isHls = video.type === "HLS";
  const downloadable = isDownloadableType(video.type);
  const isDownloading = downloadState !== undefined;

  const handleToggleQuality = (): void => {
    const nextOpen = !isQualityOpen;
    setIsQualityOpen(nextOpen);
    if (nextOpen && variantsState.status === "idle") {
      onLoadVariants();
    }
  };

  return (
    <article
      className={cn(
        "rounded-lg border bg-card p-3 shadow-sm transition-colors",
        selected ? "border-ring/60" : "border-border",
      )}
    >
      <div className="flex items-start gap-2.5">
        <div className="pt-0.5">
          <Checkbox
            checked={selected}
            disabled={isDownloading}
            ariaLabel={`Select ${video.title}`}
            onCheckedChange={onToggleSelected}
          />
        </div>
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-[13px] font-medium leading-snug" title={video.title}>
            {video.title}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Globe className="size-3" />
              {getDomainName(video.url)}
            </span>
            <span>{formatRelativeTime(video.detectedAt)}</span>
            <span>{video.source === "network" ? "Network" : "Page"}</span>
          </div>
        </div>
        <Badge variant={badgeVariant}>{label}</Badge>
      </div>

      {isHls && downloadable && (
        <div className="mt-3">
          <button
            type="button"
            aria-expanded={isQualityOpen}
            onClick={handleToggleQuality}
            className="inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <Gauge className="size-3.5" />
            Quality
            <ChevronDown
              className={cn("size-3.5 transition-transform", isQualityOpen && "rotate-180")}
            />
          </button>
          {isQualityOpen && (
            <div className="mt-1.5">
              {variantsState.status === "loading" && (
                <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <Loader2 className="size-3.5 animate-spin" /> Loading qualities…
                </p>
              )}
              {variantsState.status === "error" && (
                <p className="text-[11px] text-destructive" role="alert">
                  {variantsState.message}
                </p>
              )}
              {variantsState.status === "ready" &&
                (variantsState.variants.length === 0 ? (
                  <p className="text-[11px] text-muted-foreground">
                    Single-quality stream — nothing to choose.
                  </p>
                ) : (
                  <select
                    className={SELECT_CLASS}
                    aria-label={`Quality for ${video.title}`}
                    value={qualityValue}
                    onChange={(event) => {
                      onQualityChange((event.target as HTMLSelectElement).value);
                    }}
                  >
                    <option value="auto">Auto (recommended)</option>
                    {variantsState.variants.map((variant) => (
                      <option key={variant.url} value={variant.url}>
                        {formatResolution(variant.width, variant.height)} ·{" "}
                        {variant.bandwidth > 0
                          ? `${(variant.bandwidth / 1_000_000).toFixed(1)} Mbps`
                          : formatBytes(variant.bandwidth)}
                      </option>
                    ))}
                  </select>
                ))}
            </div>
          )}
        </div>
      )}

      <div className="mt-3">
        {isDownloading ? (
          <div className="space-y-2 rounded-md border bg-secondary/50 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-[11px] text-muted-foreground">
                {downloadState.statusText}
              </span>
              <Button
                variant="destructive"
                size="sm"
                className="h-6 shrink-0 px-2 text-[10px]"
                onClick={onCancelDownload}
              >
                <X className="size-3" /> Cancel
              </Button>
            </div>
            <Progress value={downloadState.percent} ariaLabel="Download progress" />
          </div>
        ) : (
          <>
            <Button
              className="w-full"
              size="sm"
              disabled={!downloadable}
              title={downloadable ? undefined : "DASH downloads are not supported yet"}
              onClick={onDownload}
            >
              <Download /> Download
            </Button>
            {!downloadable && (
              <p className="mt-1.5 text-center text-[10px] text-muted-foreground">
                DASH streams cannot be downloaded yet.
              </p>
            )}
          </>
        )}
      </div>
    </article>
  );
}
