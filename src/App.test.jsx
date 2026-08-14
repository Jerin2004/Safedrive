import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import App from "./App";
import { installSpeechRecognition, installSpeechSynthesis } from "./test/speechMocks";

let synth;
let recognizers;

function setSpeed(kmh) {
  fireEvent.change(screen.getByRole("slider"), { target: { value: String(kmh) } });
}

function triggerRide() {
  fireEvent.click(screen.getByRole("button", { name: /trigger ride request/i }));
}

function log() {
  return document.querySelector(".voice-log-box").textContent;
}

function recognizer() {
  return recognizers[recognizers.length - 1];
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  synth = installSpeechSynthesis();
  recognizers = installSpeechRecognition();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("safe mode", () => {
  it("starts unlocked and locks the after phone at 20 km/h", () => {
    render(<App />);
    expect(screen.getByText("SAFE MODE OFF")).toBeInTheDocument();

    setSpeed(19);
    expect(screen.getByText("SAFE MODE OFF")).toBeInTheDocument();

    setSpeed(20);
    expect(screen.getByText("SAFE MODE ON")).toBeInTheDocument();
    expect(screen.getAllByText("20").length).toBeGreaterThan(0);
  });
});

describe("ride requests", () => {
  it("reads the ride aloud in Hindi and shows both phones", () => {
    render(<App />);
    triggerRide();

    expect(synth.speechSynthesis.speak).toHaveBeenCalledTimes(1);
    const utterance = synth.utterances.at(-1);
    expect(utterance.lang).toBe("hi-IN");
    expect(utterance.rate).toBeCloseTo(0.88);
    expect(utterance.text).toContain("Cyber Hub");
    expect(document.querySelectorAll(".pride-overlay")).toHaveLength(2);
    expect(log()).toContain("Ride request");
  });

  it("still opens the ride when the browser has no speech synthesis", () => {
    const original = Object.getOwnPropertyDescriptor(window, "speechSynthesis");
    Reflect.deleteProperty(window, "speechSynthesis");
    try {
      render(<App />);
      triggerRide();
      expect(document.querySelectorAll(".pride-overlay")).toHaveLength(2);
    } finally {
      Object.defineProperty(window, "speechSynthesis", original);
    }
  });

  it("ignores a second trigger while a ride is active", () => {
    render(<App />);
    triggerRide();
    expect(screen.getByRole("button", { name: /ride active/i })).toBeDisabled();
    expect(synth.speechSynthesis.speak).toHaveBeenCalledTimes(1);
  });

  it("counts down and auto rejects when the timer expires", () => {
    render(<App />);
    triggerRide();
    expect(within(document.querySelector(".pride-overlay")).getByText("15s")).toBeInTheDocument();

    act(() => vi.advanceTimersByTime(3000));
    expect(screen.getAllByText("12s").length).toBe(2);

    act(() => vi.advanceTimersByTime(15000));
    expect(document.querySelector(".pride-overlay")).toBeNull();
    expect(log()).toContain("Timer expired");
  });

  it("accepts via the button and dismisses the card afterwards", () => {
    render(<App />);
    triggerRide();

    fireEvent.click(within(document.querySelector(".pride-overlay")).getByRole("button", { name: "Accept" }));

    expect(log()).toContain("Accepted via button");
    expect(synth.speechSynthesis.cancel).toHaveBeenCalled();

    act(() => vi.advanceTimersByTime(2000));
    expect(document.querySelector(".pride-overlay")).toBeNull();
  });

  it("rejects via the button", () => {
    render(<App />);
    triggerRide();

    fireEvent.click(within(document.querySelector(".pride-overlay")).getByRole("button", { name: "Reject" }));

    expect(log()).toContain("Rejected via button");
    act(() => vi.advanceTimersByTime(2000));
    expect(document.querySelector(".pride-overlay")).toBeNull();
  });
});

describe("voice recognition", () => {
  it("configures a continuous en-IN recognizer", () => {
    render(<App />);
    const rec = recognizer();

    expect(rec.continuous).toBe(true);
    expect(rec.interimResults).toBe(true);
    expect(rec.lang).toBe("en-IN");
  });

  it("warns when the browser has no speech recognition", () => {
    vi.stubGlobal("SpeechRecognition", undefined);
    vi.stubGlobal("webkitSpeechRecognition", undefined);

    render(<App />);

    expect(log()).toContain("Use Chrome/Edge");
  });

  it("keeps the mic button inert when recognition is unsupported", () => {
    vi.stubGlobal("SpeechRecognition", undefined);
    vi.stubGlobal("webkitSpeechRecognition", undefined);
    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: /start voice recognition/i }));

    expect(screen.getByRole("button", { name: /start voice recognition/i })).toBeInTheDocument();
  });

  it("starts the mic automatically when a ride arrives in safe mode", () => {
    render(<App />);
    setSpeed(35);
    triggerRide();

    expect(recognizer().start).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /listening/i })).toBeInTheDocument();
  });

  it("does not start the mic for a ride below the threshold", () => {
    render(<App />);
    setSpeed(10);
    triggerRide();

    expect(recognizer().start).not.toHaveBeenCalled();
  });

  it("toggles the mic on and off from the control button", () => {
    render(<App />);
    const micButton = () => screen.getByRole("button", { name: /listening|start voice recognition/i });

    fireEvent.click(micButton());
    expect(recognizer().start).toHaveBeenCalledTimes(1);
    expect(log()).toContain("सुन रहा हूँ");

    fireEvent.click(micButton());
    expect(recognizer().stop).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: /start voice recognition/i })).toBeInTheDocument();
  });

  it("restarts the recognizer when it ends while still listening", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /start voice recognition/i }));
    const rec = recognizer();
    rec.start.mockClear();

    act(() => rec.onend());

    expect(rec.start).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["accept", "accept"],
    ["haan", "हाँ variant"],
    ["theek hai", "Hindi confirmation"],
    ["except", "misheard accept"]
  ])("accepts the ride when it hears %s", (phrase) => {
    render(<App />);
    setSpeed(35);
    triggerRide();

    act(() => recognizer().emitResult([{ transcript: phrase }]));
    expect(log()).toContain("Accept detected");

    act(() => vi.advanceTimersByTime(300));
    expect(log()).toContain("Accepted via voice");
    expect(screen.getByText("Ride Accepted!")).toBeInTheDocument();
  });

  it.each([["reject"], ["nahi"], ["cancel"]])("rejects the ride when it hears %s", (phrase) => {
    render(<App />);
    setSpeed(35);
    triggerRide();

    act(() => recognizer().emitResult([{ transcript: phrase }]));
    expect(log()).toContain("Reject detected");

    act(() => vi.advanceTimersByTime(300));
    expect(log()).toContain("Rejected via voice");
    expect(screen.getByText("Ride Rejected!")).toBeInTheDocument();
  });

  it("shows interim transcripts without deciding", () => {
    render(<App />);
    setSpeed(35);
    triggerRide();

    act(() => recognizer().emitResult([{ transcript: "kuch samajh nahin", isFinal: false }]));

    expect(log()).toContain("kuch samajh nahin");
  });

  it("logs nothing for an unrelated phrase", () => {
    render(<App />);
    setSpeed(35);
    triggerRide();

    act(() => recognizer().emitResult([{ transcript: "kitna time lagega" }]));

    expect(log()).not.toContain("Accept detected");
    expect(log()).not.toContain("Reject detected");
  });

  // Matching is substring based, so a phrase merely containing a keyword decides the ride.
  it("treats a phrase containing a keyword as a command", () => {
    render(<App />);
    setSpeed(35);
    triggerRide();

    act(() => recognizer().emitResult([{ transcript: "bhaiya kitna time" }]));

    expect(log()).toContain("Accept detected");
  });

  it("ignores no-speech errors but surfaces permission errors", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /start voice recognition/i }));

    act(() => recognizer().emitError("no-speech"));
    expect(log()).not.toContain("Mic:");

    act(() => recognizer().emitError("not-allowed"));
    expect(log()).toContain("allow mic in browser settings");
    expect(screen.getByRole("button", { name: /start voice recognition/i })).toBeInTheDocument();
  });

  it("caps the voice log at 11 entries", () => {
    render(<App />);
    for (let i = 0; i < 15; i++) {
      act(() => recognizer().emitResult([{ transcript: `phrase ${i}`, isFinal: false }]));
    }

    expect(document.querySelectorAll(".voice-log-box > div").length).toBeLessThanOrEqual(11);
  });
});
