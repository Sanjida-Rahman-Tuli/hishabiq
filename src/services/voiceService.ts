interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [altIndex: number]: { transcript: string };
    };
  };
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}

interface SpeechRecognitionLike extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export function getSpeechRecognitionConstructor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionConstructor() !== null;
}

export function createBanglaSpeechRecognizer(callbacks: {
  onTranscript: (finalText: string, interimText: string) => void;
  onError: (friendlyMessage: string) => void;
  onEnd: () => void;
}): { start: () => void; stop: () => void } | null {
  const Ctor = getSpeechRecognitionConstructor();
  if (!Ctor) return null;

  const recognition = new Ctor();
  recognition.lang = 'bn-BD';
  recognition.continuous = true;
  recognition.interimResults = true;

  let accumulatedFinal = '';

  recognition.onresult = (event: SpeechRecognitionEventLike) => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const piece = event.results[i][0]?.transcript ?? '';
      if (event.results[i].isFinal) {
        accumulatedFinal = `${accumulatedFinal} ${piece}`.trim();
      } else {
        interim = `${interim} ${piece}`.trim();
      }
    }
    callbacks.onTranscript(accumulatedFinal, interim);
  };

  recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
    let msg = 'Voice recognition encountered an issue. You can type or edit the transcript manually below.';
    if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
      msg = 'Microphone permission was denied. Allow microphone access in browser settings or type your transaction manually.';
    } else if (event.error === 'no-speech') {
      msg = 'No speech was detected. Try speaking closer to the microphone or use a sample phrase.';
    } else if (event.error === 'network') {
      msg = 'Browser speech recognition requires an active internet connection. Manual text input works anytime.';
    }
    callbacks.onError(msg);
  };

  recognition.onend = () => {
    callbacks.onEnd();
  };

  return {
    start: () => {
      accumulatedFinal = '';
      recognition.start();
    },
    stop: () => {
      try {
        recognition.stop();
      } catch {
        // Ignore if already stopped
      }
    },
  };
}
