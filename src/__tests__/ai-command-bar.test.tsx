import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AiCommandBar, EXAMPLE_PROMPTS } from "@/components/ui/AiCommandBar";
import { DEFAULT_WATCH_CONFIG } from "@/lib/config-schema";
import { t } from "@/lib/i18n";
import { RING_EXAMPLE_PROMPTS } from "@/components/RingConfigurator";
import { DEFAULT_RING_CONFIG, RingConfigPatchSchema, type RingConfig, type RingConfigPatch } from "@/lib/ring-schema";
import { rt } from "@/lib/ring-i18n";

const okResponse = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });

describe("AiCommandBar", () => {
  it("offers 2 English and 2 Arabic example chips", () => {
    expect(EXAMPLE_PROMPTS.filter((p) => p.lang === "en")).toHaveLength(2);
    expect(EXAMPLE_PROMPTS.filter((p) => p.lang === "ar")).toHaveLength(2);
  });

  it("posts the prompt with the current config and applies the validated patch", async () => {
    const fetchImpl = vi.fn(async () =>
      okResponse({
        patch: { caseMaterial: "18k-rose-gold", dialColor: "emerald-green" },
        explanation: "تم التعديل",
        matchedBudget: true,
        budget: 6500,
        lang: "ar",
        source: "rules",
      }),
    );
    const onApply = vi.fn();
    render(<AiCommandBar config={{ ...DEFAULT_WATCH_CONFIG }} onApply={onApply} dict={t("en")} fetchImpl={fetchImpl as unknown as typeof fetch} />);
    fireEvent.click(screen.getByText(EXAMPLE_PROMPTS[2]!.text));

    await waitFor(() => expect(onApply).toHaveBeenCalledWith({ caseMaterial: "18k-rose-gold", dialColor: "emerald-green" }));
    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({ prompt: EXAMPLE_PROMPTS[2]!.text, currentConfig: DEFAULT_WATCH_CONFIG });
    const reply = await screen.findByTestId("ai-reply");
    expect(reply).toHaveAttribute("dir", "rtl");
    expect(reply).toHaveTextContent("تم التعديل");
    expect(reply).toHaveTextContent("Within budget");
  });

  it("refuses to apply a patch that fails client-side validation", async () => {
    const fetchImpl = vi.fn(async () => okResponse({ patch: { dialColor: "purple" }, explanation: "x", matchedBudget: true, lang: "en" }));
    const onApply = vi.fn();
    render(<AiCommandBar config={{ ...DEFAULT_WATCH_CONFIG }} onApply={onApply} dict={t("en")} fetchImpl={fetchImpl as unknown as typeof fetch} />);
    fireEvent.change(screen.getByTestId("ai-input"), { target: { value: "purple dial" } });
    fireEvent.click(screen.getByTestId("ai-submit"));
    expect(await screen.findByText(t("en").ai.error)).toBeInTheDocument();
    expect(onApply).not.toHaveBeenCalled();
  });

  it("shows a loading state while waiting", async () => {
    let resolve: (r: Response) => void = () => {};
    const fetchImpl = vi.fn(() => new Promise<Response>((r) => (resolve = r)));
    render(<AiCommandBar config={{ ...DEFAULT_WATCH_CONFIG }} onApply={() => {}} dict={t("en")} fetchImpl={fetchImpl as unknown as typeof fetch} />);
    fireEvent.change(screen.getByTestId("ai-input"), { target: { value: "emerald dial" } });
    fireEvent.click(screen.getByTestId("ai-submit"));
    expect(screen.getByTestId("ai-input")).toBeDisabled();
    expect(screen.getByRole("button", { name: t("en").ai.thinking })).toBeInTheDocument();
    resolve(okResponse({ patch: {}, explanation: "ok", matchedBudget: true, budget: null, lang: "en", source: "rules" }));
    await waitFor(() => expect(screen.getByTestId("ai-input")).not.toBeDisabled());
  });

  it("targets the ring product and validates against the ring schema", async () => {
    expect(RING_EXAMPLE_PROMPTS.filter((p) => p.lang === "en")).toHaveLength(2);
    expect(RING_EXAMPLE_PROMPTS.filter((p) => p.lang === "ar")).toHaveLength(2);
    const fetchImpl = vi.fn(async () =>
      okResponse({ patch: { stone: "sapphire", shape: "oval" }, explanation: "Set center stone", matchedBudget: true, budget: 12000, lang: "en", source: "rules" }),
    );
    const onApply = vi.fn();
    render(
      <AiCommandBar<RingConfig, RingConfigPatch>
        config={{ ...DEFAULT_RING_CONFIG }}
        onApply={onApply}
        dict={rt("en")}
        product="ring"
        examples={RING_EXAMPLE_PROMPTS}
        patchSchema={RingConfigPatchSchema}
        fetchImpl={fetchImpl as unknown as typeof fetch}
      />,
    );
    fireEvent.click(screen.getByText(RING_EXAMPLE_PROMPTS[0].text));
    await waitFor(() => expect(onApply).toHaveBeenCalledWith({ stone: "sapphire", shape: "oval" }));
    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({ product: "ring", prompt: RING_EXAMPLE_PROMPTS[0].text, currentConfig: DEFAULT_RING_CONFIG });
  });
});
