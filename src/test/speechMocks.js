import { vi } from "vitest";

export function installSpeechSynthesis() {
  const utterances = [];

  class MockUtterance {
    constructor(text) {
      this.text = text;
      utterances.push(this);
    }
  }

  const speechSynthesis = { speak: vi.fn(), cancel: vi.fn() };
  vi.stubGlobal("speechSynthesis", speechSynthesis);
  vi.stubGlobal("SpeechSynthesisUtterance", MockUtterance);

  return { speechSynthesis, utterances };
}

export function installSpeechRecognition() {
  const instances = [];

  class MockSpeechRecognition {
    constructor() {
      this.continuous = false;
      this.interimResults = false;
      this.lang = "";
      this.start = vi.fn(() => this.onstart?.());
      this.stop = vi.fn(() => this.onend?.());
      instances.push(this);
    }

    emitResult(transcripts) {
      this.onresult?.({
        resultIndex: 0,
        results: transcripts.map(({ transcript, isFinal = true }) => ({
          0: { transcript },
          isFinal
        }))
      });
    }

    emitError(error) {
      this.onerror?.({ error });
    }
  }

  vi.stubGlobal("SpeechRecognition", MockSpeechRecognition);
  vi.stubGlobal("webkitSpeechRecognition", undefined);

  return instances;
}
