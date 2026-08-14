import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Controls, HowItWorks } from "./Controls";

function renderControls(overrides = {}) {
  const props = {
    speed: 0,
    onSpeedChange: vi.fn(),
    onTriggerRide: vi.fn(),
    onToggleMic: vi.fn(),
    listening: false,
    voiceLog: ["// waiting for activity..."],
    rideActive: false,
    ...overrides
  };
  return { props, ...render(<Controls {...props} />) };
}

describe("Controls", () => {
  it("shows the current speed and slider bounds", () => {
    renderControls({ speed: 34 });

    expect(screen.getByText("34")).toBeInTheDocument();
    const slider = screen.getByRole("slider");
    expect(slider).toHaveValue("34");
    expect(slider).toHaveAttribute("min", "0");
    expect(slider).toHaveAttribute("max", "60");
  });

  it("reports slider changes as numbers", () => {
    const { props } = renderControls({ speed: 10 });

    fireEvent.change(screen.getByRole("slider"), { target: { value: "25" } });

    expect(props.onSpeedChange).toHaveBeenCalledWith(25);
  });

  it("triggers a ride when the button is clicked", async () => {
    const { props } = renderControls();

    await userEvent.click(screen.getByRole("button", { name: /trigger ride request/i }));

    expect(props.onTriggerRide).toHaveBeenCalledTimes(1);
  });

  it("disables the trigger button while a ride is active", () => {
    renderControls({ rideActive: true });

    const button = screen.getByRole("button", { name: /ride active/i });
    expect(button).toBeDisabled();
  });

  it("toggles the mic and reflects the listening state", async () => {
    const { props } = renderControls();
    const micButton = screen.getByRole("button", { name: /start voice recognition/i });
    expect(micButton).not.toHaveClass("active");

    await userEvent.click(micButton);
    expect(props.onToggleMic).toHaveBeenCalledTimes(1);

    renderControls({ listening: true });
    const listeningButton = screen.getByRole("button", { name: /listening/i });
    expect(listeningButton).toHaveClass("active");
  });

  it("renders every voice log line", () => {
    renderControls({ voiceLog: ["line one", "line two", "line three"] });

    expect(screen.getByText("line one")).toBeInTheDocument();
    expect(screen.getByText("line two")).toBeInTheDocument();
    expect(screen.getByText("line three")).toBeInTheDocument();
  });
});

describe("HowItWorks", () => {
  it("renders the four steps in order", () => {
    render(<HowItWorks />);

    const titles = ["Speed detection", "Touch lock", "Auto TTS read-aloud", "Voice commands"];
    titles.forEach((title) => expect(screen.getByText(title)).toBeInTheDocument());

    const cards = document.querySelectorAll(".how-card");
    expect(cards).toHaveLength(4);
    expect([...cards].map((c) => c.dataset.n)).toEqual(["1", "2", "3", "4"]);
  });

  it("renders language chips only on the voice step", () => {
    render(<HowItWorks />);

    const chips = [...document.querySelectorAll(".lang-chip")].map((c) => c.textContent);
    expect(chips).toEqual(["accept", "reject", "हाँ", "नहीं", "ok", "nahi"]);
    expect(document.querySelectorAll(".how-lang")).toHaveLength(1);
  });
});
