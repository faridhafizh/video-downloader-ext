import type { ComponentChildren } from "preact";
import type { ExtensionSettings, PreferredQuality } from "../../../shared/types";
import { LIMITS } from "../../../shared/constants";
import { Switch } from "../../../shared/ui/switch";

export interface SettingsPanelProps {
  settings: ExtensionSettings;
  onSettingsChange: (partial: Partial<ExtensionSettings>) => void;
}

const SELECT_CLASS =
  "h-8 rounded-md border border-input bg-secondary px-2 text-xs shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";

function SettingRow({
  label,
  description,
  children,
}: {
  label: string;
  description: string;
  children: ComponentChildren;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <div className="min-w-0">
        <p className="text-[13px] font-medium leading-tight">{label}</p>
        <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">{description}</p>
      </div>
      {children}
    </div>
  );
}

export function SettingsPanel({ settings, onSettingsChange }: SettingsPanelProps) {
  const emit = (partial: Partial<ExtensionSettings>): void => {
    onSettingsChange(partial);
  };

  return (
    <div className="divide-y rounded-lg border bg-card px-3 shadow-sm">
      <SettingRow
        label="Parallel segment downloads"
        description="Segments fetched at once per HLS stream. Higher is faster but heavier."
      >
        <div className="flex shrink-0 items-center gap-2">
          <input
            type="range"
            className="w-28"
            min={LIMITS.minConcurrency}
            max={LIMITS.maxConcurrency}
            step={1}
            value={settings.concurrency}
            aria-label="Parallel segment downloads"
            onInput={(event) => {
              emit({ concurrency: Number((event.target as HTMLInputElement).value) });
            }}
          />
          <span className="w-5 text-right text-xs font-medium tabular-nums">
            {settings.concurrency}
          </span>
        </div>
      </SettingRow>

      <SettingRow
        label="Segment retries"
        description="Automatic retries when a segment fails, with exponential backoff."
      >
        <div className="flex shrink-0 items-center gap-2">
          <input
            type="range"
            className="w-28"
            min={0}
            max={LIMITS.maxRetries}
            step={1}
            value={settings.maxRetries}
            aria-label="Segment retries"
            onInput={(event) => {
              emit({ maxRetries: Number((event.target as HTMLInputElement).value) });
            }}
          />
          <span className="w-5 text-right text-xs font-medium tabular-nums">
            {settings.maxRetries}
          </span>
        </div>
      </SettingRow>

      <SettingRow
        label="Default HLS quality"
        description="Used when you download a stream without picking a quality."
      >
        <select
          className={SELECT_CLASS}
          aria-label="Default HLS quality"
          value={settings.preferredQuality}
          onChange={(event) => {
            emit({
              preferredQuality: (event.target as HTMLSelectElement).value as PreferredQuality,
            });
          }}
        >
          <option value="highest">Highest available</option>
          <option value="lowest">Lowest available</option>
        </select>
      </SettingRow>

      <SettingRow
        label="Ask where to save"
        description="Show the browser save-as dialog before each download."
      >
        <Switch
          checked={settings.saveAsDialog}
          ariaLabel="Ask where to save"
          onCheckedChange={(checked) => {
            emit({ saveAsDialog: checked });
          }}
        />
      </SettingRow>

      <SettingRow
        label="Show toolbar badge"
        description="Display the number of detected videos on the extension icon."
      >
        <Switch
          checked={settings.showBadge}
          ariaLabel="Show toolbar badge"
          onCheckedChange={(checked) => {
            emit({ showBadge: checked });
          }}
        />
      </SettingRow>

      <SettingRow
        label="Clear list on navigation"
        description="When the page navigates, forget videos detected on the previous page."
      >
        <Switch
          checked={settings.autoClearOnNavigate}
          ariaLabel="Clear list on navigation"
          onCheckedChange={(checked) => {
            emit({ autoClearOnNavigate: checked });
          }}
        />
      </SettingRow>

      <SettingRow
        label="History entries kept"
        description="Older download records are removed beyond this limit."
      >
        <select
          className={SELECT_CLASS}
          aria-label="History entries kept"
          value={String(settings.historyLimit)}
          onChange={(event) => {
            emit({ historyLimit: Number((event.target as HTMLSelectElement).value) });
          }}
        >
          {[50, 100, 200, 500].map((limit) => (
            <option key={limit} value={limit}>
              {limit} entries
            </option>
          ))}
        </select>
      </SettingRow>
    </div>
  );
}
