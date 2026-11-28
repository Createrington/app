import { waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { RouterOutput } from "@/lib/trpc";
import { useRefreshOnRotation } from "@/features/structure-packs/hooks/use-refresh-on-rotation";
import { renderHookWith } from "@/test/render";

type RotationInfo = RouterOutput["public"]["structurePacks"]["rotationInfo"];

describe("useRefreshOnRotation", () => {
  it("reloads the structure pack data shortly after a rotation is due", async () => {
    const info: RotationInfo = {
      enabled: true,
      nextRotationAt: new Date(Date.now() - 1_000).toISOString(),
      boostUnitPrice: 50,
      cycle: 4,
    };
    const { backend } = renderHookWith(() => useRefreshOnRotation(), {
      answers: { "public.structurePacks.rotationInfo": info },
    });

    await waitFor(() =>
      expect(
        backend.inputsOf("public.structurePacks.rotationInfo"),
      ).toHaveLength(1),
    );
    await waitFor(() =>
      expect(
        backend.inputsOf("public.structurePacks.rotationInfo"),
      ).toHaveLength(2),
    );
  });
});
