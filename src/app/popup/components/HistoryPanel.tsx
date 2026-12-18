import { CheckCircle2, History, RefreshCw, Trash2, XCircle, Ban } from "lucide-preact";
import type { DownloadRecord } from "../../../shared/types";
import { isDownloadableType } from "../../../shared/utils/filename";
import { formatBytes, formatRelativeTime } from "../../../shared/utils/format";
import { Badge, videoTypeBadge } from "../../../shared/ui/badge";
import { Button } from "../../../shared/ui/button";
import { EmptyState } from "./EmptyState";

export interface HistoryPanelProps {
  records: DownloadRecord[];
  onClearHistory: () => void;
  onRedownload: (record: DownloadRecord) => void;
}

function StatusIcon({ status }: { status: DownloadRecord["status"] }) {
  if (status === "completed") {
    return <CheckCircle2 className="size-4 shrink-0 text-emerald-400" aria-label="Completed" />;
  }
  if (status === "failed") {
    return <XCircle className="size-4 shrink-0 text-destructive" aria-label="Failed" />;
  }
  return <Ban className="size-4 shrink-0 text-muted-foreground" aria-label="Cancelled" />;
}

export function HistoryPanel({ records, onClearHistory, onRedownload }: HistoryPanelProps) {
  if (records.length === 0) {
    return (
      <EmptyState
        icon={History}
        title="No downloads yet"
        description="Finished downloads are recorded here so you can re-download them later."
      />
    );
  }

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <p className="text-xs font-medium text-muted-foreground">
          {records.length} download{records.length === 1 ? "" : "s"}
        </p>
        <Button
          variant="ghost"
          size="sm"
          className="h-7 text-[11px] text-muted-foreground hover:text-destructive"
          onClick={onClearHistory}
        >
          <Trash2 className="size-3.5" /> Clear history
        </Button>
      </div>
      <ul className="space-y-2">
        {records.map((record) => {
          const { variant, label } = videoTypeBadge(record.type);
          return (
            <li
              key={record.id}
              className="flex items-start gap-2.5 rounded-lg border bg-card p-3 shadow-sm"
            >
              <div className="pt-0.5">
                <StatusIcon status={record.status} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium" title={record.title}>
                  {record.title}
                </p>
                <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                  {record.fileName} · {formatBytes(record.sizeBytes)} ·{" "}
                  {formatRelativeTime(record.completedAt)}
                </p>
              </div>
              <Badge variant={variant}>{label}</Badge>
              <Button
                variant="ghost"
                size="icon"
                className="size-7 shrink-0"
                aria-label={`Re-download ${record.title}`}
                title={
                  isDownloadableType(record.type)
                    ? "Download again"
                    : "DASH downloads are not supported yet"
                }
                disabled={!isDownloadableType(record.type)}
                onClick={() => {
                  onRedownload(record);
                }}
              >
                <RefreshCw className="size-3.5" />
              </Button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
