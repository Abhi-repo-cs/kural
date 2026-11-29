import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  BookOpen,
  Play,
  Pause,
  RotateCcw,
  Upload,
  Hand,
  Mic,
  Send,
  Volume2,
  Sparkles,
} from 'lucide-react';
import {
  EXAM_READER_CHAPTERS,
  generateOfflineReaderAnswer,
} from '../utils/offlineEngine';

export default function ExamReader({
  speech,
  forceOffline,
  geminiConfigured,
  onLatencyUpdate,
}) {
  const [selectedChapterId, setSelectedChapterId] = useState(
    EXAM_READER_CHAPTERS[0].id
  );
  const [documentTitle, setDocumentTitle] = useState(
    EXAM_READER_CHAPTERS[0].title
  );
  const [materialText, setMaterialText] = useState(
    EXAM_READER_CHAPTERS[0].content
  );
  const [speed, setSpeed] = useState(1.0);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isReading, setIsReading] = useState(false);

  const [interruptOpen, setInterruptOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [isAnswering, setIsAnswering] = useState(false);
  const [scribeResponse, setScribeResponse] = useState(null);
  const [pausedAtIndex, setPausedAtIndex] = useState(0);

  const fileInputRef = useRef(null);

  const sentences = useMemo(() => {
    return materialText
      .split(/(?<=[.!?।])\s+|\n+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }, [materialText]);

  const handleLoadChapter = (chapter) => {
    speech.stopSpeaking();
    setIsReading(false);
    setInterruptOpen(false);
    setScribeResponse(null);
    setSelectedChapterId(chapter.id);
    setDocumentTitle(chapter.title);
    setMaterialText(chapter.content);
    setCurrentIndex(0);
    setPausedAtIndex(0);
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const content = String(ev.target?.result || '');
      if (content.trim()) {
        speech.stopSpeaking();
        setIsReading(false);
        setSelectedChapterId('custom');
        setDocumentTitle(file.name.replace(/\.(txt|md)$/i, ''));
        setMaterialText(content);
        setCurrentIndex(0);
        setPausedAtIndex(0);
        setScribeResponse(null);
      }
    };
    reader.readAsText(file);
  };

  const startReadingFrom = (idx, targetRate = speed) => {
    if (!sentences.length) return;
    const safeIdx = Math.max(0, Math.min(idx, sentences.length - 1));
    setInterruptOpen(false);
    setIsReading(true);
    speech.speakSentences(sentences, {
      startIndex: safeIdx,
      rate: targetRate,
      onSentenceChange: (activeIdx) => {
        setCurrentIndex(activeIdx);
        setPausedAtIndex(activeIdx);
      },
      onComplete: () => {
        setIsReading(false);
      },
    });
  };

  const handlePauseReading = () => {
    speech.stopSpeaking();
    setIsReading(false);
    setPausedAtIndex(currentIndex);
  };

  const handleSpeedChange = (newSpeed) => {
    setSpeed(newSpeed);
    if (isReading) {
      startReadingFrom(currentIndex, newSpeed);
    }
  };

  const handleInterruptAndAsk = () => {
    speech.stopSpeaking();
    setIsReading(false);
    setPausedAtIndex(currentIndex);
    setInterruptOpen(true);
  };

  const submitQuestion = async (askedText) => {
    const cleanQ = (askedText ?? question).trim();
    if (!cleanQ) return;

    const t0 = performance.now();
    setIsAnswering(true);
    const currentSentence = sentences[pausedAtIndex] || '';
    const prevSentence = sentences[pausedAtIndex - 1] || '';
    const nextSentence = sentences[pausedAtIndex + 1] || '';
    const surroundingParagraph = [prevSentence, currentSentence, nextSentence]
      .filter(Boolean)
      .join(' ');

    try {
      let data;
      if (forceOffline || !geminiConfigured) {
        data = generateOfflineReaderAnswer({
          question: cleanQ,
          currentSentence,
          surroundingParagraph,
          documentTitle,
        });
      } else {
        const res = await fetch('/api/ask-reader', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            question: cleanQ,
            currentSentence,
            surroundingParagraph,
            documentTitle,
            forceOffline,
          }),
        });
        data = await res.json();
      }

      setScribeResponse(data);
      onLatencyUpdate(Math.max(2, Math.round(performance.now() - t0)));

      if (data?.answer) {
        speech.speakText(data.answer, {
          lang: data.spokenLang || 'en-IN',
          rate: speed,
        });
      }
    } catch {
      const fallback = generateOfflineReaderAnswer({
        question: cleanQ,
        currentSentence,
        surroundingParagraph,
        documentTitle,
      });
      setScribeResponse(fallback);
      speech.speakText(fallback.answer, {
        lang: fallback.spokenLang || 'en-IN',
        rate: speed,
      });
    } finally {
      setIsAnswering(false);
    }
  };

  const handleVoiceQuestion = () => {
    if (speech.isListening) {
      speech.stopListening();
      return;
    }
    speech.startListening({
      lang: 'en-IN',
      onResult: (spokenQ) => {
        setQuestion(spokenQ);
        submitQuestion(spokenQ);
      },
    });
  };

  const handleResumeExactSentence = () => {
    setInterruptOpen(false);
    startReadingFrom(pausedAtIndex, speed);
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.altKey && e.key.toLowerCase() === 'i') {
        e.preventDefault();
        handleInterruptAndAsk();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  return (
    <div className="space-y-6">
      <div className="bg-[#0B1120] border-2 border-slate-700 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-5">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-cyan-300 flex items-center gap-2">
              <BookOpen className="w-6 h-6 text-cyan-400" />
              Module B: Interactive Exam Reader & AI Study Scribe
            </h2>
            <p className="text-slate-300 text-sm sm:text-base mt-1">
              Hands-free sentence-by-sentence reader with mid-sentence Barge-In Q&A—replacing human volunteer dependency.
            </p>
          </div>

          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.md"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 border-2 border-slate-500 text-sm font-bold text-white hover:border-cyan-400 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-yellow-400"
            >
              <Upload className="w-4 h-4 text-cyan-300" />
              <span>Upload .txt / .md Notes</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-5">
          {EXAM_READER_CHAPTERS.map((ch) => {
            const active = selectedChapterId === ch.id;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => handleLoadChapter(ch)}
                className={`min-h-[56px] text-left p-3.5 rounded-xl border-2 transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-yellow-400 ${
                  active
                    ? 'bg-cyan-400/15 border-cyan-400 text-white'
                    : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-cyan-400'
                }`}
              >
                <span className="inline-block text-xs font-bold uppercase tracking-wide px-2 py-0.5 rounded bg-slate-800 text-cyan-300 mb-1">
                  {ch.board}
                </span>
                <div className="text-sm font-bold">{ch.title}</div>
              </button>
            );
          })}
        </div>

        <details className="bg-slate-950 border border-slate-700 rounded-xl p-3">
          <summary className="cursor-pointer text-sm font-bold text-slate-300 hover:text-yellow-300">
            Paste or Edit Study Material Text ({sentences.length} sentences loaded)
          </summary>
          <textarea
            rows={4}
            value={materialText}
            onChange={(e) => {
              speech.stopSpeaking();
              setIsReading(false);
              setSelectedChapterId('custom');
              setDocumentTitle('Custom Study Notes');
              setMaterialText(e.target.value);
              setCurrentIndex(0);
              setPausedAtIndex(0);
            }}
            className="mt-3 w-full bg-slate-900 border border-slate-600 rounded-xl p-3 text-sm text-white focus:outline-none focus:border-cyan-400"
          />
        </details>
      </div>

      <div className="bg-[#0B1120] border-2 border-cyan-500/60 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-700">
          <div className="flex flex-wrap items-center gap-3">
            {!isReading ? (
              <button
                type="button"
                onClick={() => startReadingFrom(pausedAtIndex, speed)}
                className="min-h-[48px] inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-400 text-black font-extrabold text-base hover:bg-emerald-300 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-yellow-400"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>
                  {pausedAtIndex > 0 ? `Resume from Line ${pausedAtIndex + 1}` : 'Read Aloud'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handlePauseReading}
                className="min-h-[48px] inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-800 border-2 border-yellow-400 text-yellow-300 font-extrabold text-base hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-yellow-400"
              >
                <Pause className="w-5 h-5" />
                <span>Pause</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleInterruptAndAsk}
              className="min-h-[48px] inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-yellow-400 text-black font-extrabold text-base hover:bg-yellow-300 shadow-lg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white"
            >
              <Hand className="w-5 h-5" />
              <span>Interrupt & Ask (Alt+I)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                speech.stopSpeaking();
                setIsReading(false);
                setCurrentIndex(0);
                setPausedAtIndex(0);
              }}
              aria-label="Restart from sentence 1"
              className="min-h-[48px] inline-flex items-center gap-2 px-3.5 py-3 rounded-xl bg-slate-900 border border-slate-600 text-slate-200 hover:border-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-yellow-400"
            >
              <RotateCcw className="w-4 h-4" />
              <span className="text-sm font-bold">Restart</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Speed:
            </span>
            {[0.75, 1.0, 1.25].map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => handleSpeedChange(r)}
                className={`min-h-[40px] px-3 py-1.5 rounded-lg text-sm font-extrabold border-2 transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-yellow-400 ${
                  speed === r
                    ? 'bg-cyan-400 text-black border-cyan-300'
                    : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-cyan-400'
                }`}
              >
                {r}x
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 space-y-3" aria-live="polite">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
            <span>{documentTitle}</span>
            <span>
              Sentence {Math.min(currentIndex + 1, sentences.length)} of {sentences.length}
            </span>
          </div>

          <div className="space-y-2.5">
            {sentences.map((sentence, idx) => {
              const isCurrent = idx === currentIndex;
              return (
                <button
                  key={`${idx}-${sentence.slice(0, 12)}`}
                  type="button"
                  onClick={() => startReadingFrom(idx, speed)}
                  className={`w-full text-left p-4 rounded-xl border-2 transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-yellow-400 ${
                    isCurrent
                      ? 'bg-yellow-400/15 border-yellow-400 text-white shadow-md'
                      : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 inline-flex items-center justify-center w-7 h-7 rounded-lg text-xs font-extrabold shrink-0 ${
                        isCurrent
                          ? 'bg-yellow-400 text-black'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <span className="text-base sm:text-lg leading-relaxed font-medium">
                      {sentence}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {interruptOpen && (
        <div
          role="dialog"
          aria-label="Interrupt and Ask Study Scribe"
          className="bg-slate-900 border-2 border-yellow-400 rounded-2xl p-5 sm:p-6 shadow-2xl space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h3 className="text-lg font-extrabold text-yellow-300 flex items-center gap-2">
                <Sparkles className="w-5 h-5" />
                AI Study Scribe — Paused at Sentence {pausedAtIndex + 1}
              </h3>
              <p className="text-sm text-slate-300 mt-0.5 italic">
                "{sentences[pausedAtIndex]}"
              </p>
            </div>
            <button
              type="button"
              onClick={handleResumeExactSentence}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-400 text-black font-extrabold text-sm hover:bg-emerald-300 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Resume from Sentence {pausedAtIndex + 1}</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              'Explain that formula simply',
              'Summarize this in Tamil',
              'Give a real-life example',
            ].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setQuestion(preset);
                  submitQuestion(preset);
                }}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-800 border border-cyan-400/60 text-cyan-200 text-sm font-bold hover:bg-cyan-400 hover:text-black transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-yellow-400"
              >
                {preset}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') submitQuestion();
              }}
              placeholder="Ask anything about this sentence (e.g., Explain that formula simply)..."
              className="flex-1 min-h-[48px] bg-slate-950 border-2 border-slate-600 rounded-xl px-4 text-white placeholder-slate-500 focus:outline-none focus:border-yellow-400"
            />
            <button
              type="button"
              onClick={handleVoiceQuestion}
              className={`min-h-[48px] inline-flex items-center justify-center gap-2 px-4 rounded-xl border-2 font-bold ${
                speech.isListening
                  ? 'bg-red-500 border-red-300 text-white animate-pulse'
                  : 'bg-slate-800 border-cyan-400 text-cyan-200 hover:bg-slate-700'
              }`}
            >
              <Mic className="w-4 h-4" />
              <span>{speech.isListening ? 'Listening...' : 'Ask by Voice'}</span>
            </button>
            <button
              type="button"
              disabled={isAnswering || !question.trim()}
              onClick={() => submitQuestion()}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 px-5 rounded-xl bg-yellow-400 text-black font-extrabold hover:bg-yellow-300 disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span>{isAnswering ? 'Thinking...' : 'Ask Scribe'}</span>
            </button>
          </div>

          {scribeResponse && (
            <div className="bg-slate-950 border-2 border-emerald-400 rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                  Kural Scribe Answer ({scribeResponse.engine === 'cloud-gemini' ? 'Cloud Gemini' : 'Local Offline Scribe'})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    speech.speakText(scribeResponse.answer, {
                      lang: scribeResponse.spokenLang || 'en-IN',
                      rate: speed,
                    })
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-yellow-300 hover:underline"
                >
                  <Volume2 className="w-4 h-4" />
                  Replay Answer
                </button>
              </div>
              <p className="text-base sm:text-lg text-white leading-relaxed font-medium">
                {scribeResponse.answer}
              </p>
              {scribeResponse.englishHelper && (
                <p className="text-sm text-cyan-300">{scribeResponse.englishHelper}</p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}