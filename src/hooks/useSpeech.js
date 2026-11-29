import { useState, useEffect, useRef, useCallback } from 'react';

export function useSpeech() {
  const [voices, setVoices] = useState([]);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [speechError, setSpeechError] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');

  const recognitionRef = useRef(null);
  const activeRunIdRef = useRef(0);

  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const sttSupported =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  useEffect(() => {
    if (!ttsSupported) return;
    const loadVoices = () => {
      const available = window.speechSynthesis.getVoices() || [];
      setVoices(available);
    };
    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
      window.speechSynthesis.cancel();
    };
  }, [ttsSupported]);

  const pickBestVoice = useCallback(
    (lang = 'en-IN') => {
      if (!voices.length) return null;
      const isTamil = lang.toLowerCase().startsWith('ta');
      if (isTamil) {
        return (
          voices.find((v) => v.lang.toLowerCase().startsWith('ta-in')) ||
          voices.find((v) => v.lang.toLowerCase().startsWith('ta')) ||
          voices.find((v) => v.lang.toLowerCase().startsWith('en-in')) ||
          voices[0]
        );
      }
      return (
        voices.find((v) => v.lang.toLowerCase() === 'en-in') ||
        voices.find((v) => v.lang.toLowerCase().startsWith('en-gb')) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('en')) ||
        voices[0]
      );
    },
    [voices]
  );

  const stopSpeaking = useCallback(() => {
    activeRunIdRef.current += 1;
    if (ttsSupported) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, [ttsSupported]);

  const speakText = useCallback(
    (text, { lang = 'en-IN', rate = 1.0, onEnd } = {}) => {
      if (!text) return;
      if (!ttsSupported) {
        setSpeechError('Text-to-Speech is unavailable in this browser.');
        if (onEnd) onEnd();
        return;
      }

      setSpeechError('');
      const runId = ++activeRunIdRef.current;
      window.speechSynthesis.cancel();

      const hasTamil = /[\u0B80-\u0BFF]/.test(text);
      const targetLang = hasTamil ? 'ta-IN' : lang;
      const utterance = new SpeechSynthesisUtterance(text);
      const chosenVoice = pickBestVoice(targetLang);

      if (chosenVoice) utterance.voice = chosenVoice;
      utterance.lang = chosenVoice?.lang || targetLang;
      utterance.rate = rate;
      utterance.pitch = 1.0;

      utterance.onstart = () => {
        if (activeRunIdRef.current === runId) setIsSpeaking(true);
      };
      utterance.onend = () => {
        if (activeRunIdRef.current === runId) {
          setIsSpeaking(false);
          if (onEnd) onEnd();
        }
      };
      utterance.onerror = (event) => {
        if (event.error === 'interrupted' || event.error === 'canceled') return;
        if (activeRunIdRef.current === runId) {
          setIsSpeaking(false);
          if (onEnd) onEnd();
        }
      };

      window.speechSynthesis.speak(utterance);
    },
    [ttsSupported, pickBestVoice]
  );

  const speakSentences = useCallback(
    (sentences, { startIndex = 0, rate = 1.0, onSentenceChange, onComplete } = {}) => {
      if (!sentences || startIndex >= sentences.length) {
        setIsSpeaking(false);
        if (onComplete) onComplete();
        return;
      }

      if (!ttsSupported) {
        setSpeechError('Speech Synthesis unavailable; visual highlighter active.');
        return;
      }

      const runId = ++activeRunIdRef.current;
      window.speechSynthesis.cancel();
      setIsSpeaking(true);

      const speakNext = (idx) => {
        if (activeRunIdRef.current !== runId) return;
        if (idx >= sentences.length) {
          setIsSpeaking(false);
          if (onComplete) onComplete();
          return;
        }

        if (onSentenceChange) onSentenceChange(idx);
        const line = sentences[idx];
        const hasTamil = /[\u0B80-\u0BFF]/.test(line);
        const targetLang = hasTamil ? 'ta-IN' : 'en-IN';

        const utterance = new SpeechSynthesisUtterance(line);
        const chosenVoice = pickBestVoice(targetLang);
        if (chosenVoice) utterance.voice = chosenVoice;
        utterance.lang = chosenVoice?.lang || targetLang;
        utterance.rate = rate;

        utterance.onend = () => {
          if (activeRunIdRef.current === runId) {
            speakNext(idx + 1);
          }
        };

        utterance.onerror = (event) => {
          if (event.error === 'interrupted' || event.error === 'canceled') return;
          if (activeRunIdRef.current === runId) {
            setIsSpeaking(false);
          }
        };

        window.speechSynthesis.speak(utterance);
      };

      speakNext(startIndex);
    },
    [ttsSupported, pickBestVoice]
  );

  const startListening = useCallback(
    ({ lang = 'en-IN', onResult } = {}) => {
      setSpeechError('');
      if (!sttSupported) {
        setSpeechError(
          'Live microphone ASR is not supported in this browser. Use the 1-click sample buttons or type directly.'
        );
        return;
      }

      try {
        if (recognitionRef.current) {
          recognitionRef.current.stop();
        }
        const SpeechRecognition =
          window.SpeechRecognition || window.webkitSpeechRecognition;
        const recognition = new SpeechRecognition();
        recognition.lang = lang;
        recognition.continuous = false;
        recognition.interimResults = true;

        recognition.onstart = () => {
          setIsListening(true);
          setInterimTranscript('');
        };

        recognition.onresult = (event) => {
          let finalChunk = '';
          let interimChunk = '';
          for (let i = event.resultIndex; i < event.results.length; i += 1) {
            const transcript = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
              finalChunk += transcript;
            } else {
              interimChunk += transcript;
            }
          }
          if (interimChunk) setInterimTranscript(interimChunk);
          if (finalChunk && onResult) {
            setInterimTranscript('');
            onResult(finalChunk.trim());
          }
        };

        recognition.onerror = (event) => {
          setIsListening(false);
          if (event.error === 'not-allowed') {
            setSpeechError(
              'Microphone access denied. Judges can test immediately using the 1-click sample scenarios below.'
            );
          } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
            setSpeechError(`Microphone notice (${event.error}). Try 1-click samples or text input.`);
          }
        };

        recognition.onend = () => {
          setIsListening(false);
        };

        recognitionRef.current = recognition;
        recognition.start();
      } catch {
        setIsListening(false);
        setSpeechError('Could not initialize microphone. Use 1-click samples or text input.');
      }
    },
    [sttSupported]
  );

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore
      }
    }
    setIsListening(false);
  }, []);

  return {
    ttsSupported,
    sttSupported,
    isSpeaking,
    isListening,
    interimTranscript,
    speechError,
    setSpeechError,
    speakText,
    speakSentences,
    stopSpeaking,
    startListening,
    stopListening,
  };
}