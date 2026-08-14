import { useState, useEffect, useRef } from "react";
import PhoneDemo from "./components/PhoneDemo";
import { Controls, HowItWorks } from "./components/Controls";
import { DEMO_RIDE, RIDE_TIMEOUT_SEC, SAFE_MODE_SPEED_KMH } from "./constants/ride";
import {
  cancelSpeech, createRecognition, matchVoiceCommand, readTranscripts,
  speak, tryStartRecognition, tryStopRecognition
} from "./lib/speech";
import "./index.css";

export default function App() {
  const [speed, setSpeed] = useState(0);
  const [rideActive, setRideActive] = useState(false);
  const [timerSec, setTimerSec] = useState(RIDE_TIMEOUT_SEC);
  const [voiceLog, setVoiceLog] = useState(["// waiting for activity..."]);
  const [listening, setListening] = useState(false);
  const [heardText, setHeardText] = useState("");
  const [rideResult, setRideResult] = useState(null);
  const [speechSupported, setSpeechSupported] = useState(true);

  const safeModeOn = speed >= SAFE_MODE_SPEED_KMH;
  const recognitionRef = useRef(null);
  const timerRef = useRef(null);
  const shouldRestartRef = useRef(false);

  const log = (msg) => {
    const ts = new Date().toLocaleTimeString("en-IN");
    setVoiceLog((prev) => [`[${ts}] ${msg}`, ...prev.slice(0, 10)]);
  };

  // ── TIMER ──
  useEffect(() => {
    if (rideActive) {
      setTimerSec(RIDE_TIMEOUT_SEC);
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
    // en-IN picks up both English and Hindi naturally
    const rec = createRecognition({ lang: "en-IN" });
    if (!rec) { setSpeechSupported(false); log("⚠ Use Chrome/Edge for voice support"); return; }

    rec.onstart = () => {
      setListening(true);
      log("🎤 सुन रहा हूँ — say: accept / हाँ / reject / नहीं");
    };

    rec.onend = () => {
      if (shouldRestartRef.current) {
        tryStartRecognition(rec);
      } else {
        setListening(false);
      }
    };

    rec.onerror = (e) => {
      if (e.error === "no-speech") return; // ignore silence, don't log
      log("Mic: " + e.error + (e.error === "not-allowed" ? " — allow mic in browser settings" : ""));
      if (e.error !== "no-speech") { shouldRestartRef.current = false; setListening(false); }
    };

    rec.onresult = (e) => {
      const { final, interim } = readTranscripts(e);

      const heard = final || interim;
      if (heard) {
        setHeardText(heard);
        log(`👂 "${heard}"`);
      }

      const outcome = matchVoiceCommand(final + " " + interim);
      if (outcome) {
        log(outcome === "accepted" ? "✅ Accept detected!" : "❌ Reject detected!");
        cancelSpeech();
        stopMic();
        setTimeout(() => resolveRide(outcome, "voice 🎤"), 300);
      }
    };

    recognitionRef.current = rec;
  }, []);

  const startMic = () => {
    if (!recognitionRef.current) return;
    shouldRestartRef.current = true;
    tryStartRecognition(recognitionRef.current);
  };

  const stopMic = () => {
    shouldRestartRef.current = false;
    tryStopRecognition(recognitionRef.current);
    setListening(false);
  };

  const toggleMic = () => { listening ? stopMic() : startMic(); };

  const triggerRide = () => {
    if (rideActive) return;
    setRideActive(true);
    setRideResult(null);
    setHeardText("");
    log("🛺 Ride request — TTS reading aloud");
    speak(DEMO_RIDE.speech);
    if (safeModeOn && !listening) startMic();
  };

  // outcome: "accepted" | "rejected"
  const resolveRide = (outcome, src = "button") => {
    cancelSpeech();
    clearInterval(timerRef.current);
    setRideResult(outcome);
    log(outcome === "accepted" ? `✓ Accepted via ${src}` : `✗ Rejected via ${src}`);
    setTimeout(() => handleDismiss(), 2000);
  };

  const handleDismiss = (reason = "") => {
    setRideActive(false);
    setRideResult(null);
    setHeardText("");
    if (reason === "expired") log("⏱ Timer expired — auto rejected");
    stopMic();
  };

  // Both phones render the same ride state — only the variant differs.
  const phoneProps = {
    speed, rideActive, timerSec, safeModeOn, rideResult, heardText, listening,
    onAccept: () => resolveRide("accepted", "button"),
    onReject: () => resolveRide("rejected", "button"),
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
          <PhoneDemo variant="before" {...phoneProps} />
          <div className="vs-col"><div className="vs-badge">VS</div></div>
          <PhoneDemo variant="after" {...phoneProps} />
        </div>
      </section>

      <Controls speed={speed} onSpeedChange={setSpeed} onTriggerRide={triggerRide}
        onToggleMic={toggleMic} listening={listening} voiceLog={voiceLog}
        rideActive={rideActive} speechSupported={speechSupported} />

      <hr className="divider" />
      <HowItWorks />

      <footer className="footer">
        <span>Built as a product safety concept · Open source</span>
        <span>Works best in Chrome / Edge</span>
      </footer>
    </div>
  );
}
