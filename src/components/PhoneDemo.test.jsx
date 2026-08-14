import { describe, it, expect, vi, afterEach } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import PhoneDemo from "./PhoneDemo";

function renderPhone(overrides = {}) {
  const props = {
    variant: "before",
    speed: 0,
    rideActive: false,
    timerSec: 15,
    safeModeOn: false,
    onAccept: vi.fn(),
    onReject: vi.fn(),
    rideResult: null,
    heardText: "",
    listening: false,
    ...overrides
  };
  return { props, ...render(<PhoneDemo {...props} />) };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("PhoneDemo shell", () => {
  it("labels the before variant as dangerous", () => {
    renderPhone({ variant: "before" });

    expect(screen.getByText(/Today — dangerous/)).toBeInTheDocument();
    expect(document.querySelector(".phone-bad")).toBeInTheDocument();
    expect(screen.getByText("UNSAFE")).toBeInTheDocument();
  });

  it("labels the after variant as safe and shows the safe mode badge", () => {
    const { unmount } = renderPhone({ variant: "after", speed: 30, safeModeOn: true });

    expect(screen.getByText(/SafeDrive — safe/)).toBeInTheDocument();
    expect(document.querySelector(".phone-good")).toBeInTheDocument();
    expect(screen.getByText("SAFE MODE ON")).toBeInTheDocument();
    unmount();

    renderPhone({ variant: "after", speed: 5, safeModeOn: false });
    expect(screen.getByText("SAFE MODE OFF")).toBeInTheDocument();
  });

  it("shows the current speed in the map overlay", () => {
    renderPhone({ speed: 42 });

    expect(document.querySelector(".pspeed-n")).toHaveTextContent("42");
  });

  it("hides the ride overlay until a ride is active", () => {
    const { unmount } = renderPhone({ rideActive: false });
    expect(document.querySelector(".pride-overlay")).toBeNull();
    unmount();

    renderPhone({ rideActive: true });
    expect(document.querySelector(".pride-overlay")).toBeInTheDocument();
  });

  it("warns about eyes off road only on the before phone while driving", () => {
    const { unmount } = renderPhone({ variant: "before", rideActive: true, speed: 25 });
    expect(screen.getByText(/EYES OFF ROAD/)).toBeInTheDocument();
    unmount();

    const slow = renderPhone({ variant: "before", rideActive: true, speed: 19 });
    expect(screen.queryByText(/EYES OFF ROAD/)).toBeNull();
    slow.unmount();

    renderPhone({ variant: "after", rideActive: true, speed: 25, safeModeOn: true });
    expect(screen.queryByText(/EYES OFF ROAD/)).toBeNull();
  });

  it("animates the car once the vehicle is moving", () => {
    vi.useFakeTimers();
    vi.spyOn(Math, "random").mockReturnValue(1);

    renderPhone({ speed: 60 });
    const car = document.querySelector(".pcar");
    const start = { left: car.style.left, top: car.style.top };
    expect(start.left).not.toBe("");

    act(() => vi.advanceTimersByTime(500));

    expect(car.style.left).not.toBe(start.left);
    expect(car.style.top).not.toBe(start.top);
  });

  it("parks the car when the vehicle stops", () => {
    vi.useFakeTimers();
    const { rerender } = render(<PhoneDemo {...{
      variant: "before", speed: 40, rideActive: false, timerSec: 15, safeModeOn: false,
      onAccept: vi.fn(), onReject: vi.fn(), rideResult: null, heardText: "", listening: false
    }} />);

    act(() => vi.advanceTimersByTime(500));
    rerender(<PhoneDemo {...{
      variant: "before", speed: 0, rideActive: false, timerSec: 15, safeModeOn: false,
      onAccept: vi.fn(), onReject: vi.fn(), rideResult: null, heardText: "", listening: false
    }} />);

    const car = document.querySelector(".pcar");
    const parked = { left: car.style.left, top: car.style.top };
    act(() => vi.advanceTimersByTime(2000));

    expect(car.style.left).toBe(parked.left);
    expect(car.style.top).toBe(parked.top);
  });
});

describe("BeforeRideCard", () => {
  it("always exposes accept and reject buttons, even at speed", async () => {
    const { props } = renderPhone({ variant: "before", rideActive: true, speed: 40, safeModeOn: true });

    await userEvent.click(screen.getByRole("button", { name: "Accept" }));
    await userEvent.click(screen.getByRole("button", { name: "Reject" }));

    expect(props.onAccept).toHaveBeenCalledTimes(1);
    expect(props.onReject).toHaveBeenCalledTimes(1);
  });

  it("renders ride details and the timer bar width from the remaining seconds", () => {
    renderPhone({ variant: "before", rideActive: true, timerSec: 6 });

    expect(screen.getByText("Cyber Hub, Gurugram")).toBeInTheDocument();
    expect(screen.getByText("Ambience Mall")).toBeInTheDocument();
    expect(screen.getByText("6s")).toBeInTheDocument();
    expect(document.querySelector(".ptimer-fill").style.width).toBe("40%");
  });
});

describe("AfterRideCard", () => {
  it("keeps the buttons below the safe mode threshold", async () => {
    const { props } = renderPhone({ variant: "after", rideActive: true, speed: 10, safeModeOn: false });

    await userEvent.click(screen.getByRole("button", { name: "Accept" }));
    expect(props.onAccept).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Reject" })).toBeInTheDocument();
    expect(document.querySelector(".voice-screen")).toBeNull();
  });

  it("replaces the buttons with the voice screen in safe mode", () => {
    renderPhone({ variant: "after", rideActive: true, speed: 40, safeModeOn: true });

    expect(screen.queryByRole("button")).toBeNull();
    expect(document.querySelector(".voice-screen")).toBeInTheDocument();
    expect(screen.getByText(/Screen locked while driving/)).toBeInTheDocument();
    expect(screen.getByText("Voice Active")).toBeInTheDocument();
  });

  it("shows the heard transcript and the listening waveform", () => {
    vi.useFakeTimers();
    renderPhone({
      variant: "after", rideActive: true, speed: 40, safeModeOn: true,
      listening: true, heardText: "haan bhai"
    });

    expect(screen.getByText("Listening…")).toBeInTheDocument();
    expect(screen.getByText('"haan bhai"')).toBeInTheDocument();

    const bars = document.querySelectorAll(".vwb");
    expect(bars).toHaveLength(7);
    const before = [...bars].map((b) => b.style.height);
    vi.spyOn(Math, "random").mockReturnValue(0.99);
    act(() => vi.advanceTimersByTime(140));
    expect([...document.querySelectorAll(".vwb")].map((b) => b.style.height)).not.toEqual(before);
  });

  it("reflects the ride result in the voice ring", () => {
    const accepted = renderPhone({
      variant: "after", rideActive: true, speed: 40, safeModeOn: true, rideResult: "accepted"
    });
    expect(screen.getByText("Ride Accepted!")).toBeInTheDocument();
    expect(document.querySelector(".vring")).toHaveClass("heard");
    accepted.unmount();

    renderPhone({
      variant: "after", rideActive: true, speed: 40, safeModeOn: true, rideResult: "rejected"
    });
    expect(screen.getByText("Ride Rejected!")).toBeInTheDocument();
  });
});
