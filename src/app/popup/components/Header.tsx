import { Download, Trash2 } from "lucide-preact";
import { Button } from "../../../shared/ui/button";
import { Badge } from "../../../shared/ui/badge";

export interface HeaderProps {
  detectedCount: number;
  onClearDetected: () => void;
}

export function Header({ detectedCount, onClearDetected }: HeaderProps) {
  return (
    <header className="flex items-center justify-between border-b px-4 py-3">
      <div className="flex items-center gap-2.5">
        <span className="flex size-8 items-center justify-center rounded-md bg-gradient-to-br from-indigo-500 to-purple-500 text-white shadow-sm">
          <Download className="size-4" strokeWidth={2.5} />
        </span>
        <div className="flex items-center gap-2">
          <h1 className="text-sm font-semibold tracking-tight">Blob Downloader</h1>
          <Badge variant="secondary">{detectedCount} found</Badge>
        </div>
      </div>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Clear detected videos"
        title="Clear detected list"
        disabled={detectedCount === 0}
        onClick={onClearDetected}
      >
        <Trash2 />
      </Button>
    </header>
  );
}
