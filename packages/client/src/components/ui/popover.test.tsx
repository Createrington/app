import { useState } from "react";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { renderWith } from "@/test/render";

function Filters({ onOpenChange }: { onOpenChange?: (open: boolean) => void }) {
  return (
    <>
      <p>Player list</p>
      <Popover onOpenChange={onOpenChange}>
        <PopoverTrigger>Filters</PopoverTrigger>
        <PopoverContent>
          <p>Only online</p>
        </PopoverContent>
      </Popover>
    </>
  );
}

function ControlledFilters({
  onOpenChange,
}: {
  onOpenChange: (open: boolean) => void;
}) {
  const [open, setOpen] = useState(true);
  return (
    <>
      <p>Player list</p>
      <Popover
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          onOpenChange(next);
        }}
      >
        <PopoverTrigger>Filters</PopoverTrigger>
        <PopoverContent>
          <p>Only online</p>
        </PopoverContent>
      </Popover>
    </>
  );
}

describe("Popover", () => {
  it("opens from its trigger", async () => {
    const { user } = renderWith(<Filters />);

    await user.click(screen.getByRole("button", { name: "Filters" }));

    expect(await screen.findByText("Only online")).toBeTruthy();
  });

  it("closes when the page behind it is scrolled", async () => {
    const onOpenChange = vi.fn();
    const { user } = renderWith(<Filters onOpenChange={onOpenChange} />);
    await user.click(screen.getByRole("button", { name: "Filters" }));
    await screen.findByText("Only online");

    fireEvent.wheel(screen.getByText("Player list"));

    await waitFor(() => expect(screen.queryByText("Only online")).toBeNull());
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  it("closes on a touch scroll of the page", async () => {
    const { user } = renderWith(<Filters />);
    await user.click(screen.getByRole("button", { name: "Filters" }));
    await screen.findByText("Only online");

    fireEvent.touchMove(screen.getByText("Player list"));

    await waitFor(() => expect(screen.queryByText("Only online")).toBeNull());
  });

  it("stays open while its own content is scrolled", async () => {
    const { user } = renderWith(<Filters />);
    await user.click(screen.getByRole("button", { name: "Filters" }));

    fireEvent.wheel(await screen.findByText("Only online"));

    expect(screen.getByText("Only online")).toBeTruthy();
  });

  it("asks a controlled owner to close on scroll", async () => {
    const onOpenChange = vi.fn();
    renderWith(<ControlledFilters onOpenChange={onOpenChange} />);
    await screen.findByText("Only online");

    fireEvent.wheel(screen.getByText("Player list"));

    expect(onOpenChange).toHaveBeenCalledWith(false);
    await waitFor(() => expect(screen.queryByText("Only online")).toBeNull());
  });
});
