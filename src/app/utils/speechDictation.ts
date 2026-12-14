import { useCallback, useEffect, useRef, useState } from 'react';
import type { Language } from '../i18n/translations';

export const SPEECH_LOCALES: Record<Language, string> = {
  uk: 'uk-UA',
  en: 'en-US',
  pl: 'pl-PL',
  de: 'de-DE',
  fr: 'fr-FR',
  es: 'es-ES',
  ja: 'ja-JP',
  zh: 'zh-CN',
};

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal?: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex?: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function getSpeechRecognitionCtor(): (new () => SpeechRecognitionInstance) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as Record<string, unknown>;
  return (w.SpeechRecognition || w.webkitSpeechRecognition || null) as
    | (new () => SpeechRecognitionInstance)
    | null;
}

export function isSpeechRecognitionSupported(): boolean {
  return Boolean(getSpeechRecognitionCtor());
}

export interface UseVoiceDictationOptions {
  language: Language;
  onFinalChunk: (chunk: string) => void;
  onStop?: (hadNewText: boolean) => void;
  onError?: (errorCode: string) => void;
}

export function useVoiceDictation({
  language,
  onFinalChunk,
  onStop,
  onError,
}: UseVoiceDictationOptions) {
  const [isRecording, setIsRecording] = useState(false);
  const [interimText, setInterimText] = useState('');

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const isRecordingRef = useRef(false);
  const hadNewTextRef = useRef(false);
  const manualStopRef = useRef(false);

  const onFinalChunkRef = useRef(onFinalChunk);
  const onStopRef = useRef(onStop);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onFinalChunkRef.current = onFinalChunk;
  }, [onFinalChunk]);

  useEffect(() => {
    onStopRef.current = onStop;
  }, [onStop]);

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  const stop = useCallback(() => {
    manualStopRef.current = true;
    isRecordingRef.current = false;
    setIsRecording(false);
    setInterimText('');
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors if already stopped
      }
      recognitionRef.current = null;
    }
  }, []);

  const start = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      onErrorRef.current?.('unsupported');
      return false;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }

    manualStopRef.current = false;
    hadNewTextRef.current = false;
    const rec = new Ctor();
    rec.lang = SPEECH_LOCALES[language] || 'uk-UA';
    rec.interimResults = true;
    rec.continuous = true;

    rec.onresult = ev => {
      const startIndex = typeof ev.resultIndex === 'number' ? ev.resultIndex : 0;
      let finalChunk = '';
      let interimChunk = '';

      for (let i = startIndex; i < ev.results.length; i += 1) {
        const res = ev.results[i];
        const transcript = res?.[0]?.transcript || '';
        if (!transcript) continue;
        if (res.isFinal) {
          finalChunk += transcript;
        } else {
          interimChunk += transcript;
        }
      }

      const trimmedFinal = finalChunk.trim();
      if (trimmedFinal) {
        hadNewTextRef.current = true;
        onFinalChunkRef.current(trimmedFinal);
      }
      setInterimText(interimChunk.trim());
    };

    rec.onerror = ev => {
      const code = ev?.error || 'unknown';
      isRecordingRef.current = false;
      setIsRecording(false);
      setInterimText('');
      recognitionRef.current = null;
      if (code !== 'aborted') {
        onErrorRef.current?.(code);
      }
    };

    rec.onend = () => {
      const wasRecording = isRecordingRef.current || manualStopRef.current;
      isRecordingRef.current = false;
      setIsRecording(false);
      setInterimText('');
      recognitionRef.current = null;
      if (wasRecording) {
        onStopRef.current?.(hadNewTextRef.current);
      }
      manualStopRef.current = false;
    };

    recognitionRef.current = rec;
    isRecordingRef.current = true;
    setIsRecording(true);
    setInterimText('');

    try {
      rec.start();
      return true;
    } catch {
      isRecordingRef.current = false;
      setIsRecording(false);
      recognitionRef.current = null;
      onErrorRef.current?.('start-failed');
      return false;
    }
  }, [language]);

  const toggle = useCallback(() => {
    if (isRecordingRef.current) {
      stop();
    } else {
      start();
    }
  }, [start, stop]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
    };
  }, []);

  return {
    isSupported: isSpeechRecognitionSupported(),
    isRecording,
    interimText,
    start,
    stop,
    toggle,
  };
}
