// Single source of truth for the demo ride — used by the phone UI and the TTS script.
export const SAFE_MODE_SPEED_KMH = 20;
export const RIDE_TIMEOUT_SEC = 15;

export const DEMO_RIDE = {
  pickup: "Cyber Hub, Gurugram",
  pickupShort: "Cyber Hub",
  drop: "Ambience Mall",
  fare: "₹89",
  distance: "4.2km",
  duration: "12min",
  speech: {
    text: "नई सवारी। Cyber Hub से Ambience Mall। 4 किलोमीटर। 89 रुपये। बोलिए — हाँ या नहीं।",
    lang: "hi-IN",
    rate: 0.88,
  },
};

export const timerPercent = (timerSec) => (timerSec / RIDE_TIMEOUT_SEC) * 100;
