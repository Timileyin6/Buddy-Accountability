// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BottomSheet } from "./BottomSheet";
import { Checkbox } from "./Checkbox";
import { ColorSwatchPicker } from "./ColorSwatchPicker";
import { ProgressBar } from "./ProgressBar";
import { SegmentedControl } from "./SegmentedControl";
import { Toggle } from "./Toggle";

afterEach(cleanup);

describe("Toggle", () => {
  it("is a switch that reports on and off", () => {
    function Demo() {
      const [on, setOn] = useState(false);
      return <Toggle label="Task reminders" checked={on} onChange={setOn} />;
    }
    render(<Demo />);
    const sw = screen.getByRole("switch", { name: "Task reminders" });
    expect(sw.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(sw);
    expect(sw.getAttribute("aria-checked")).toBe("true");
  });

  it("does nothing when disabled", () => {
    const onChange = vi.fn();
    render(<Toggle label="Off" checked={false} onChange={onChange} disabled />);
    fireEvent.click(screen.getByRole("switch"));
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe("Checkbox", () => {
  it("a step row is a checkbox named by its label", () => {
    const onChange = vi.fn();
    render(
      <Checkbox variant="step" color="#4F7CFF" checked={false} onChange={onChange}>
        Skim abstracts
      </Checkbox>,
    );
    const box = screen.getByRole("checkbox", { name: "Skim abstracts" });
    expect(box.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(box);
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it("a category filter reports its state", () => {
    render(
      <Checkbox variant="filter" color="#22B07D" checked onChange={() => {}}>
        Health
      </Checkbox>,
    );
    expect(screen.getByRole("checkbox", { name: "Health" }).getAttribute("aria-checked")).toBe("true");
  });
});

describe("SegmentedControl", () => {
  it("marks the selected option and reports a new choice", () => {
    const onChange = vi.fn();
    render(
      <SegmentedControl
        label="Calendar view"
        value="month"
        onChange={onChange}
        options={[
          { value: "year", label: "Year" },
          { value: "month", label: "Month" },
        ]}
      />,
    );
    expect(screen.getByRole("button", { name: "Month" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "Year" }).getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: "Year" }));
    expect(onChange).toHaveBeenCalledWith("year");
  });
});

describe("ColorSwatchPicker", () => {
  it("is a radio group with named colours", () => {
    const onChange = vi.fn();
    render(
      <ColorSwatchPicker label="Colour" colors={["#4F7CFF", "#22B07D"]} value="#4F7CFF" onChange={onChange} onCustom={() => {}} />,
    );
    expect(screen.getByRole("radio", { name: "Blue" }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(screen.getByRole("radio", { name: "Green" }));
    expect(onChange).toHaveBeenCalledWith("#22B07D", 1);
    expect(screen.getByRole("button", { name: "Custom colour" })).toBeTruthy();
  });
  it("tells two swatches of the same colour apart, and moves with the arrow keys", () => {
    const onChange = vi.fn();
    render(
      <ColorSwatchPicker label="Colour" colors={["#4F7CFF", "#4F7CFF"]} names={["Research", "Reading"]} value="#4F7CFF" selectedIndex={0} onChange={onChange} />,
    );
    const [first, second] = screen.getAllByRole("radio");
    expect([first, second].map((r) => r.getAttribute("aria-checked"))).toEqual(["true", "false"]);
    expect([first.tabIndex, second.tabIndex]).toEqual([0, -1]);
    fireEvent.click(second);
    expect(onChange).toHaveBeenLastCalledWith("#4F7CFF", 1);
    fireEvent.keyDown(second, { key: "ArrowRight" });
    expect(onChange).toHaveBeenLastCalledWith("#4F7CFF", 0);
    expect(document.activeElement).toBe(first);
  });
});

describe("ProgressBar", () => {
  it("clamps to 0–100", () => {
    render(<ProgressBar label="Progress" value={1.4} color="#111111" />);
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("100");
  });
});

describe("BottomSheet", () => {
  it("is a labelled dialog that closes with Esc and the close button", () => {
    const onClose = vi.fn();
    render(
      <BottomSheet open onClose={onClose} title="New task">
        <input aria-label="Task name" />
      </BottomSheet>,
    );
    expect(screen.getByRole("dialog", { name: "New task" })).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("renders nothing when closed", () => {
    render(
      <BottomSheet open={false} onClose={() => {}} title="New task">
        <span>hidden</span>
      </BottomSheet>,
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
