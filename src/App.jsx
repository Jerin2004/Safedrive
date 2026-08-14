import { useState, useEffect, useRef } from "react";
import PhoneDemo from "./components/PhoneDemo";
import { Controls, HowItWorks } from "./components/Controls";
import "./index.css";

// "accept" gets misheard as "except", "a cept", "axept" etc — cover all phonetic variants
const ACCEPT_WORDS = [
  "accept", "except", "axcept", "a cept", "aksept", "acept", "xcept",
  "ok", "okay", "yes", "yep", "sure",
  "haan", "haa", "han", "ha", "hna",   // हाँ variants
  "theek", "theek hai", "thik", "le lo", "sahi", "bilkul"
];

const REJECT_WORDS = [
  "reject", "no", "nope", "cancel", "skip", "don't", "dont",
  "nahi", "nahi chahiye", "mat lo", "nahin", "nhi", "nah",   // नहीं variants
  "band karo", "chhodo", "rehne do"
];

const MAX_MIC_RESTARTS = 5;

const MIC_ERROR_HINTS = {
  "not-allowed": "Microphone blocked — allow mic access in browser settings.",
  "service-not-allowed": "Speech service blocked by the browser or OS.",
  "audio-capture": "No microphone found — check your input device.",
  network: "Speech recognition network error — check your connection.",
  aborted: "Microphone stopped.",
};

const describeError = (err) => {
  if (err instanceof Error) return `${err.name}: ${err.message}`;
  return String(err);
};

export default function App() {
  const [speed, setSpeed] = useState(0);
  const [rideActive, setRideActive] = useState(false);
  const [timerSec, setTimerSec] = useState(15);
  const [voiceLog, setVoiceLog] = useState(["// waiting for activity..."]);
  const [listening, setListening] = useState(false);
  const [heardText, setHeardText] = useState("");
  const [rideResult, setRideResult] = useState(null);
  const [speechSupported, setSpeechSupported] = useState(true);
  const [voiceError, setVoiceError] = useState(null);

  const safeModeOn = speed >= 20;
  const recognitionRef = useRef(null);
  const timerRef = useRef(null);
  const shouldRestartRef = useRef(false);
  const restartCountRef = useRef(0);

  const log = (msg) => {
    const ts = new Date().toLocaleTimeString("en-IN");
    setVoiceLog((prev) => [`[${ts}] ${msg}`, ...prev.slice(0, 10)]);
  };

  // ── TIMER ──
  useEffect(() => {
    if (rideActive) {
      setTimerSec(15);
      timerRef.current = setInterval(() => {
        setTimerSec((s) => {
          if (s <= 1) { clearInterval(timerRef.current); handleDismiss("expired"); return 0; }
          return s - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timerRef.current);
  }, [rideActive]);

  // ── SPEECH RECOGNITION — dual language ──
  useEffect(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      setSpeechSupported(false);
      setVoiceError("Speech recognition is not available in this browser — use Chrome or Edge.");
      log("⚠ Use Chrome/Edge for voice support");
      return;
    }

    let rec;
    try {
      rec = new SR();
    } catch (err) {
      setSpeechSupported(false);
      setVoiceError(`Could not initialise speech recognition: ${describeError(err)}`);
      log("⚠ Speech recognition init failed: " + describeError(err));
      return;
    }
    rec.continuous = true;
    rec.interimResults = true;
    // en-IN picks up both English and Hindi naturally
    rec.lang = "en-IN";

    rec.onstart = () => {
      setListening(true);
      restartCountRef.current = 0;
      setVoiceError(null);
      log("🎤 सुन रहा हूँ — say: accept / हाँ / reject / नहीं");
    };

    rec.onend = () => {
      if (!shouldRestartRef.current) {
        setListening(false);
        return;
      }
      if (restartCountRef.current >= MAX_MIC_RESTARTS) {
        shouldRestartRef.current = false;
        setListening(false);
        setVoiceError("Microphone kept disconnecting — tap the mic button to try again.");
        log("⚠ Mic restarted too many times — giving up");
        return;
      }
      restartCountRef.current += 1;
      try {
        rec.start();
      } catch (err) {
        shouldRestartRef.current = false;
        setListening(false);
        setVoiceError(`Microphone could not be restarted: ${describeError(err)}`);
        log("⚠ Mic restart failed: " + describeError(err));
      }
    };

    rec.onerror = (e) => {
      if (e.error === "no-speech") return; // silence is expected, keep listening
      const message = MIC_ERROR_HINTS[e.error] || `Microphone error: ${e.error}`;
      log("Mic: " + message);
      if (e.error === "aborted") return; // caused by our own stopMic()
      shouldRestartRef.current = false;
      setListening(false);
      setVoiceError(message);
      if (e.error === "not-allowed" || e.error === "service-not-allowed") setSpeechSupported(false);
    };

    rec.onresult = (e) => {
      let interim = "", final = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript.trim().toLowerCase();
        if (e.results[i].isFinal) final += " " + t;
        else interim += " " + t;
      }

      const heard = (final || interim).trim();
      if (heard) {
        setHeardText(heard);
        log(`👂 "${heard}"`);
      }

      const combined = (final + " " + interim).toLowerCase();

      if (ACCEPT_WORDS.some((w) => combined.includes(w))) {
        log("✅ Accept detected!");
        cancelSpeech();
        stopMic();
        setTimeout(() => handleAccept("voice 🎤"), 300);
      } else if (REJECT_WORDS.some((w) => combined.includes(w))) {
        log("❌ Reject detected!");
        cancelSpeech();
        stopMic();
        setTimeout(() => handleReject("voice 🎤"), 300);
      }
    };

    recognitionRef.current = rec;

    return () => {
      shouldRestartRef.current = false;
      try {
        rec.abort();
      } catch (err) {
        console.warn("SafeDrive: could not abort speech recognition", err);
      }
    };
  }, []);

  const startMic = () => {
    if (!recognitionRef.current) {
      setVoiceError("Speech recognition is unavailable in this browser — use Chrome or Edge.");
      log("⚠ Cannot start mic — speech recognition unavailable");
      return;
    }
    shouldRestartRef.current = true;
    restartCountRef.current = 0;
    try {
      recognitionRef.current.start();
    } catch (err) {
      // start() throws InvalidStateError when recognition is already running
      if (err?.name === "InvalidStateError") {
        setListening(true);
        return;
      }
      shouldRestartRef.current = false;
      setListening(false);
      setVoiceError(`Could not start the microphone: ${describeError(err)}`);
      log("⚠ Mic start failed: " + describeError(err));
    }
  };

  const stopMic = () => {
    shouldRestartRef.current = false;
    try {
      recognitionRef.current?.stop();
    } catch (err) {
      log("⚠ Mic stop failed: " + describeError(err));
    }
    setListening(false);
  };

  const toggleMic = () => { listening ? stopMic() : startMic(); };

  const triggerRide = () => {
    if (rideActive) return;
    setRideActive(true);
    setRideResult(null);
    setHeardText("");
    setVoiceError(null);
    log("🛺 Ride request — TTS reading aloud");
    speakRide();
    if (safeModeOn && !listening) startMic();
  };

  const handleAccept = (src = "button") => {
    cancelSpeech();
    clearInterval(timerRef.current);
    setRideResult("accepted");
    log(`✓ Accepted via ${src}`);
    setTimeout(() => handleDismiss(), 2000);
  };

  const handleReject = (src = "button") => {
    cancelSpeech();
    clearInterval(timerRef.current);
    setRideResult("rejected");
    log(`✗ Rejected via ${src}`);
    setTimeout(() => handleDismiss(), 2000);
  };

  const handleDismiss = (reason = "") => {
    setRideActive(false);
    setRideResult(null);
    setHeardText("");
    if (reason === "expired") log("⏱ Timer expired — auto rejected");
    stopMic();
  };

  const speakRide = () => {
    if (!("speechSynthesis" in window)) {
      log("⚠ Read-aloud unavailable — browser has no speech synthesis");
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(
        "नई सवारी। Cyber Hub से Ambience Mall। 4 किलोमीटर। 89 रुपये। बोलिए — हाँ या नहीं।"
      );
      u.lang = "hi-IN";
      u.rate = 0.88;
      u.onerror = (e) => {
        if (e.error === "interrupted" || e.error === "canceled") return; // we cancel on purpose
        log("⚠ Read-aloud failed: " + (e.error || "unknown error"));
      };
      window.speechSynthesis.speak(u);
    } catch (err) {
      log("⚠ Read-aloud failed: " + describeError(err));
    }
  };

  const cancelSpeech = () => {
    if (!("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
    } catch (err) {
      log("⚠ Could not stop read-aloud: " + describeError(err));
    }
  };

  return (
    <div className="app">
      <header className="header">
        <div className="logo">
          <span className="logo-dot" />
          SafeDrive
        </div>
        <span className="header-tag">Safety prototype · Rideshare</span>
      </header>

      <section className="hero">
        <div className="problem-tag">
          <span className="blink-dot" /> Live safety problem
        </div>
        <h1>Drivers look at their phone<br />while driving at <em>40 km/h</em></h1>
        <p className="hero-sub">
          Rapido, Uber, Ola — every driver gets new ride requests mid-trip.<br />
          15 seconds to look, read, tap — or lose the fare.<br />
          SafeDrive fixes this with voice. Zero screen interaction.
        </p>
        <div className="stat-row">
          <div className="stat"><span className="stat-n red">15s</span><span className="stat-l">accept or lose</span></div>
          <div className="stat"><span className="stat-n amber">5s</span><span className="stat-l">eyes off road</span></div>
          <div className="stat"><span className="stat-n green">0</span><span className="stat-l">taps needed</span></div>
        </div>
      </section>

      <hr className="divider" />

      <section className="compare-wrap">
        <div className="section-eyebrow">Interactive Demo</div>
        <div className="demo-layout">
          <PhoneDemo variant="before" speed={speed} rideActive={rideActive} timerSec={timerSec} safeModeOn={safeModeOn}
            onAccept={() => handleAccept("button")} onReject={() => handleReject("button")}
            rideResult={rideResult} heardText={heardText} listening={listening} />
          <div className="vs-col"><div className="vs-badge">VS</div></div>
          <PhoneDemo variant="after" speed={speed} rideActive={rideActive} timerSec={timerSec} safeModeOn={safeModeOn}
            onAccept={() => handleAccept("button")} onReject={() => handleReject("button")}
            rideResult={rideResult} heardText={heardText} listening={listening} />
        </div>
      </section>

      <Controls speed={speed} onSpeedChange={setSpeed} onTriggerRide={triggerRide}
        onToggleMic={toggleMic} listening={listening} voiceLog={voiceLog}
        rideActive={rideActive} speechSupported={speechSupported} voiceError={voiceError} />

      <hr className="divider" />
      <HowItWorks />

      <footer className="footer">
        <span>Built as a product safety concept · Open source</span>
        <span>Works best in Chrome / Edge</span>
      </footer>
    </div>
  );
}
