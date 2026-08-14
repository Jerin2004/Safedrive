// Shared wrappers around the Web Speech APIs (SpeechRecognition + SpeechSynthesis).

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

// Returns "accepted", "rejected" or null.
export function matchVoiceCommand(transcript) {
  const text = transcript.toLowerCase();
  if (ACCEPT_WORDS.some((w) => text.includes(w))) return "accepted";
  if (REJECT_WORDS.some((w) => text.includes(w))) return "rejected";
  return null;
}

export function createRecognition({ lang = "en-IN" } = {}) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return null;
  const rec = new SR();
  rec.continuous = true;
  rec.interimResults = true;
  rec.lang = lang;
  return rec;
}

// Recognition start/stop throw when already started/stopped — never a fatal case here.
export function tryStartRecognition(rec) {
  try { rec?.start(); } catch (e) {}
}

export function tryStopRecognition(rec) {
  try { rec?.stop(); } catch (e) {}
}

// Splits a recognition event into its final and interim transcripts.
export function readTranscripts(event) {
  let interim = "", final = "";
  for (let i = event.resultIndex; i < event.results.length; i++) {
    const t = event.results[i][0].transcript.trim().toLowerCase();
    if (event.results[i].isFinal) final += " " + t;
    else interim += " " + t;
  }
  return { final: final.trim(), interim: interim.trim() };
}

export function cancelSpeech() {
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
}

export function speak({ text, lang, rate }) {
  if (!("speechSynthesis" in window)) return;
  cancelSpeech();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang;
  utterance.rate = rate;
  window.speechSynthesis.speak(utterance);
}
