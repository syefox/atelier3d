import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { DEFAULT_WATCH_CONFIG, calculatePrice, type WatchConfig } from "@/lib/config-schema";
import { t } from "@/lib/i18n";
import { StudioPanel } from "@/components/ui/StudioPanel";
import { RollingAverage } from "@/lib/telemetry-store";
import { distanceScaleForAspect } from "@/lib/camera-presets";

function renderPanel(config: WatchConfig, onChange = vi.fn()) {
  render(
    <StudioPanel
      config={config}
      price={calculatePrice(config)}
      dict={t(config.lang)}
      tier="desktop"
      expanded
      onToggleExpanded={() => {}}
      onChange={onChange}
      onShare={() => {}}
      onViewClasp={() => {}}
    />,
  );
  return onChange;
}

describe("StudioPanel", () => {
  it("emits a schema-shaped patch when an option is picked", () => {
    const onChange = renderPanel({ ...DEFAULT_WATCH_CONFIG });
    fireEvent.click(screen.getByTestId("caseMaterial-platinum"));
    expect(onChange).toHaveBeenCalledWith({ caseMaterial: "platinum" });
  });

  it("shows the itemized total", () => {
    renderPanel({ ...DEFAULT_WATCH_CONFIG });
    expect(within(screen.getByTestId("price-breakdown")).getByTestId("price-total")).toHaveTextContent("$4,050");
  });

  it("renders Arabic labels", () => {
    renderPanel({ ...DEFAULT_WATCH_CONFIG, lang: "ar" });
    expect(screen.getByRole("tab", { name: /العلبة/ })).toBeInTheDocument();
    expect(screen.getByText("فولاذ مصقول بالفرشاة")).toBeInTheDocument();
  });

  it("only commits valid engravings", () => {
    const onChange = renderPanel({ ...DEFAULT_WATCH_CONFIG });
    fireEvent.click(screen.getByRole("tab", { name: /Engraving/ }));
    const input = screen.getByTestId("engraving-input");
    fireEvent.change(input, { target: { value: "FOR ADAM" } });
    expect(onChange).toHaveBeenLastCalledWith({ engraving: "FOR ADAM" });
    onChange.mockClear();
    fireEvent.change(input, { target: { value: "FOR ADAM <3" } });
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(/Only Latin letters/);
  });
});

describe("telemetry + camera helpers", () => {
  it("RollingAverage averages over a fixed window", () => {
    const avg = new RollingAverage(3);
    avg.push(1);
    avg.push(2);
    avg.push(3);
    expect(avg.average).toBe(2);
    avg.push(6); // window is now 2, 3, 6
    expect(avg.average).toBeCloseTo(11 / 3);
  });

  it("pulls the camera back only for portrait viewports", () => {
    expect(distanceScaleForAspect(16 / 9)).toBe(1);
    expect(distanceScaleForAspect(390 / 844)).toBeGreaterThan(1.4);
    expect(distanceScaleForAspect(0.01)).toBeLessThanOrEqual(2.6);
    expect(distanceScaleForAspect(Number.NaN)).toBe(1);
  });
});
