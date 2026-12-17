// One mic component, four honest states: idle, listening, captured, failed.
// Web uses the browser SpeechRecognition API; a native build uses
// expo-speech-recognition. If neither is available the component says so and
// hands the field back to typing, so onboarding never blocks on the mic.
import { Platform } from 'react-native';

let nativeModule = null;
if (Platform.OS !== 'web') {
  try {
    // Required lazily so the web bundle never evaluates the native module.
    // eslint-disable-next-line global-require
    nativeModule = require('expo-speech-recognition');
  } catch (err) {
    nativeModule = null;
  }
}

export function speechSupport() {
  if (Platform.OS === 'web') {
    if (typeof window === 'undefined') return false;
    return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  }
  return Boolean(nativeModule && nativeModule.ExpoSpeechRecognitionModule);
}

// Starts one recognition pass. Returns a stop() function.
export function startListening({ onPartial, onFinal, onError, onEnd, lang = 'en-IN' }) {
  if (Platform.OS === 'web') {
    const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Ctor) {
      onError && onError('unavailable');
      return () => {};
    }
    const rec = new Ctor();
    rec.lang = lang;
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;

    let finalText = '';
    let settled = false;

    rec.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        if (result.isFinal) finalText += result[0].transcript;
        else interim += result[0].transcript;
      }
      onPartial && onPartial((finalText + interim).trim());
    };
    rec.onerror = (event) => {
      if (settled) return;
      settled = true;
      onError && onError(event.error || 'error');
    };
    rec.onend = () => {
      if (settled) return;
      settled = true;
      if (finalText.trim()) onFinal && onFinal(finalText.trim());
      else onError && onError('empty');
      onEnd && onEnd();
    };

    try {
      rec.start();
    } catch (err) {
      settled = true;
      onError && onError('start_failed');
    }
    return () => {
      try {
        rec.stop();
      } catch (err) {
        /* already stopped */
      }
    };
  }

  if (!nativeModule || !nativeModule.ExpoSpeechRecognitionModule) {
    onError && onError('unavailable');
    return () => {};
  }

  const mod = nativeModule.ExpoSpeechRecognitionModule;
  let finalText = '';
  let settled = false;

  const subs = [];
  subs.push(
    mod.addListener('result', (event) => {
      const text = (event.results && event.results[0] && event.results[0].transcript) || '';
      if (event.isFinal) finalText = text;
      onPartial && onPartial(text);
    })
  );
  subs.push(
    mod.addListener('error', (event) => {
      if (settled) return;
      settled = true;
      onError && onError((event && event.error) || 'error');
    })
  );
  subs.push(
    mod.addListener('end', () => {
      if (settled) return;
      settled = true;
      if (finalText.trim()) onFinal && onFinal(finalText.trim());
      else onError && onError('empty');
      onEnd && onEnd();
    })
  );

  mod.start({ lang, interimResults: true, continuous: false }).catch(() => {
    if (!settled) {
      settled = true;
      onError && onError('start_failed');
    }
  });

  return () => {
    subs.forEach((s) => s && s.remove && s.remove());
    try {
      mod.stop();
    } catch (err) {
      /* already stopped */
    }
  };
}

export const MIC_MESSAGES = {
  unavailable: 'Voice is not available here. Type it instead.',
  'not-allowed': 'Mic permission was blocked. Type it instead.',
  'service-not-allowed': 'Mic permission was blocked. Type it instead.',
  'no-speech': "I didn't catch that. Type it instead.",
  empty: "I didn't catch that. Type it instead.",
  network: 'Voice needs a connection right now. Type it instead.',
  start_failed: "I couldn't start the mic. Type it instead.",
  error: 'Voice did not work this time. Type it instead.',
};
