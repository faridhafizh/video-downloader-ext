import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/preact";
import { describe, expect, it, vi } from "vitest";
import { SettingsPanel } from "../../src/app/popup/components/SettingsPanel";
import { VideoCard } from "../../src/app/popup/components/VideoCard";
import { normalizeSettings } from "../../src/features/settings/settings";
import type { DetectedVideo } from "../../src/shared/types";
import { videoTypeBadge } from "../../src/shared/ui/badge";
import { Checkbox } from "../../src/shared/ui/checkbox";
import { Progress } from "../../src/shared/ui/progress";

const video: DetectedVideo = {
  id: "https://cdn.example.com/movie.m3u8",
  url: "https://cdn.example.com/movie.m3u8",
  title: "Sample Movie",
  type: "HLS",
  fileName: "",
  detectedAt: Date.now(),
  source: "network",
};

describe("VideoCard", () => {
  it("renders title, type badge, and fires download on click", () => {
    const onDownload = vi.fn();
    render(
      <VideoCard
        video={video}
        selected={false}
        downloadState={undefined}
        variantsState={{ status: "idle" }}
        qualityValue="auto"
        onToggleSelected={vi.fn()}
        onDownload={onDownload}
        onCancelDownload={vi.fn()}
        onLoadVariants={vi.fn()}
        onQualityChange={vi.fn()}
      />,
    );

    expect(screen.getByText("Sample Movie")).toBeInTheDocument();
    expect(screen.getByText("HLS")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /download/i }));
    expect(onDownload).toHaveBeenCalledTimes(1);
  });

  it("disables downloading for unsupported DASH streams", () => {
    render(
      <VideoCard
        video={{ ...video, type: "DASH", url: "https://cdn.example.com/manifest.mpd" }}
        selected={false}
        downloadState={undefined}
        variantsState={{ status: "idle" }}
        qualityValue="auto"
        onToggleSelected={vi.fn()}
        onDownload={vi.fn()}
        onCancelDownload={vi.fn()}
        onLoadVariants={vi.fn()}
        onQualityChange={vi.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: /download/i })).toBeDisabled();
    expect(screen.getByText(/cannot be downloaded yet/i)).toBeInTheDocument();
  });
});

describe("videoTypeBadge", () => {
  it("maps every video type to a label", () => {
    expect(videoTypeBadge("HLS").label).toBe("HLS");
    expect(videoTypeBadge("MP4").label).toBe("MP4");
    expect(videoTypeBadge("WEBM").label).toBe("WebM");
    expect(videoTypeBadge("OGG").label).toBe("OGG");
    expect(videoTypeBadge("DASH").label).toBe("DASH");
    expect(videoTypeBadge("UNKNOWN").label).toBe("Video");
  });
});

describe("Progress", () => {
  it("clamps the value into the 0..100 range for ARIA", () => {
    render(<Progress value={150} ariaLabel="Loading" />);
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "100");
  });
});

describe("Checkbox", () => {
  it("toggles through its click handler", () => {
    const onCheckedChange = vi.fn();
    render(<Checkbox checked={false} ariaLabel="Select item" onCheckedChange={onCheckedChange} />);
    fireEvent.click(screen.getByRole("checkbox"));
    expect(onCheckedChange).toHaveBeenCalledWith(true);
  });
});

describe("SettingsPanel", () => {
  it("emits an update when a switch is toggled", () => {
    const onSettingsChange = vi.fn();
    render(
      <SettingsPanel settings={normalizeSettings(undefined)} onSettingsChange={onSettingsChange} />,
    );

    fireEvent.click(screen.getByRole("switch", { name: /ask where to save/i }));
    expect(onSettingsChange).toHaveBeenCalledWith({ saveAsDialog: false });
  });
});
