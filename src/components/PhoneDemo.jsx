import { useEffect, useRef, useState } from "react";
import RideCard from "./RideCard";
import { DEMO_RIDE, SAFE_MODE_SPEED_KMH, timerPercent } from "../constants/ride";

function MapArea({ speed, variant, safeModeOn }) {
  const carRef = useRef(null);
  const posRef = useRef({ x: 50, y: 50 });
  const movingRef = useRef(false);
  const speedRef = useRef(speed);
  speedRef.current = speed;

  useEffect(() => {
    if (speed > 0 && !movingRef.current) {
      movingRef.current = true;
      moveCar();
    }
    if (speed === 0) movingRef.current = false;
  }, [speed]);

  function moveCar() {
    if (!movingRef.current || speedRef.current === 0) return;
    const s = speedRef.current / 60;
    posRef.current.x += (Math.random() - 0.45) * s * 4;
    posRef.current.y += (Math.random() - 0.52) * s * 3;
    posRef.current.x = Math.max(10, Math.min(88, posRef.current.x));
    posRef.current.y = Math.max(10, Math.min(80, posRef.current.y));
    if (carRef.current) {
      carRef.current.style.left = posRef.current.x + "%";
      carRef.current.style.top = posRef.current.y + "%";
    }
    setTimeout(moveCar, 420);
  }

  const isAfter = variant === "after";
  const speedColor = isAfter
    ? safeModeOn ? "var(--amber)" : "var(--green)"
    : "var(--red)";

  return (
    <div className="pmap">
      <div className="pmap-grid" />
      <div className="proad-h" style={{ top: "40%" }} />
      <div className="proad-h" style={{ top: "68%" }} />
      <div className="proad-v" style={{ left: "28%" }} />
      <div className="proad-v" style={{ left: "66%" }} />
      <div className="pcar" ref={carRef}>🛺</div>

      <div className="pspeed">
        <div className="pspeed-n" style={{ color: speedColor }}>{speed}</div>
        <div className="pspeed-u">km/h</div>
      </div>

      {isAfter && (
        <div className={`psafe-badge ${safeModeOn ? "on" : "off"}`}>
          {safeModeOn ? "SAFE MODE ON" : "SAFE MODE OFF"}
        </div>
      )}
      {!isAfter && <div className="psafe-badge off">UNSAFE</div>}
    </div>
  );
}

function WaveAnimation() {
  const [heights, setHeights] = useState([3, 7, 4, 10, 5, 8, 3]);
  useEffect(() => {
    const int = setInterval(() => {
      setHeights(Array.from({ length: 7 }, () => Math.floor(Math.random() * 14) + 3));
    }, 130);
    return () => clearInterval(int);
  }, []);
  return (
    <div className="vwaves">
      {heights.map((h, i) => <div key={i} className="vwb" style={{ height: h }} />)}
    </div>
  );
}

// ── AFTER PHONE: below 20 = buttons OK, above 20 = ONLY voice, no buttons at all ──
function AfterRideCard({ timerSec, safeModeOn, onAccept, onReject, heardText, listening, rideResult }) {
  // STOPPED / SLOW — normal buttons fine
  if (!safeModeOn) {
    return <RideCard timerSec={timerSec} onAccept={onAccept} onReject={onReject} />;
  }

  // DRIVING (≥20 km/h) — full screen voice takeover, zero buttons
  return (
    <div className="voice-screen">
      <div className="voice-ride-info">
        <div className="vri-row"><div className="prc-pip g" /><span>{DEMO_RIDE.pickupShort}</span></div>
        <div className="vri-row"><div className="prc-pip r" /><span>{DEMO_RIDE.drop}</span></div>
        <div className="vri-fare">{DEMO_RIDE.fare} &nbsp;<span>{DEMO_RIDE.distance}</span></div>
        <div className="vtimer-bar"><div className="vtimer-fill" style={{ width: timerPercent(timerSec) + "%" }} /></div>
      </div>

      <div className={`vring ${rideResult ? "heard" : ""}`}>
        {rideResult === "accepted" ? "✅" : rideResult === "rejected" ? "❌" : "🎤"}
      </div>
      <div className="vtitle">
        {rideResult === "accepted" ? "Ride Accepted!" : rideResult === "rejected" ? "Ride Rejected!" : listening ? "Listening…" : "Voice Active"}
      </div>
      <div className="vsub">
        {heardText
          ? `"${heardText}"`
          : "हाँ / accept\nनहीं / reject"}
      </div>
      {listening && <WaveAnimation />}
      {/* NO buttons — that's the whole point */}
      <div className="vno-buttons">
        🔒 Screen locked while driving
      </div>
    </div>
  );
}

export default function PhoneDemo({
  variant, speed, rideActive, timerSec, safeModeOn,
  onAccept, onReject, rideResult, heardText, listening
}) {
  const isBefore = variant === "before";
  const showDanger = isBefore && rideActive && speed >= SAFE_MODE_SPEED_KMH;

  return (
    <div className="phone-col">
      <span className={`col-label ${isBefore ? "bad" : "good"}`}>
        {isBefore ? "⚠ Today — dangerous" : "✓ SafeDrive — safe"}
      </span>
      <div className={`phone ${isBefore ? "phone-bad" : "phone-good"}`}>
        <div className="notch" />
        <div className="pscreen">
          <MapArea speed={speed} variant={variant} safeModeOn={safeModeOn} />

          <div className="pbottom">
            <div className="ptrip">
              <div>
                <div className="ptrip-dest">→ Sector 29</div>
                <div className="ptrip-sub">current ride · 2.1km left</div>
              </div>
              <div className="ptrip-earn">₹124</div>
            </div>
          </div>

          {rideActive && (
            <div className="pride-overlay show">
              {/* BEFORE phone always shows buttons — this is the dangerous UX */}
              {isBefore
                ? <RideCard timerSec={timerSec} onAccept={onAccept} onReject={onReject} />
                : <AfterRideCard timerSec={timerSec} safeModeOn={safeModeOn} onAccept={onAccept} onReject={onReject} heardText={heardText} listening={listening} rideResult={rideResult} />
              }
            </div>
          )}

          {showDanger && (
            <>
              <div className="danger-flash" />
              <div className="eyes-off">⚠ EYES OFF ROAD</div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
