import React, { useState, useEffect } from 'react';
import { AudioLines, BookOpenCheck, Accessibility } from 'lucide-react';
import { useSpeech } from './hooks/useSpeech';
import PrivacyEdgeBar from './components/PrivacyEdgeBar';
import SpeechBridge from './components/SpeechBridge';
import ExamReader from './components/ExamReader';

export default function App() {
  const [activeTab, setActiveTab] = useState('bridge');
  const [backendHealth, setBackendHealth] = useState({
    geminiConfigured: false,
    defaultMode: 'offline-fallback',
  });
  const [forceOffline, setForceOffline] = useState(false);
  const [dyslexiaMode, setDyslexiaMode] = useState(false);
  const [lastInferenceMs, setLastInferenceMs] = useState(4);

  const speech = useSpeech();

  useEffect(() => {
    let active = true;
    fetch('/api/health')
      .then((res) => res.json())
      .then((data) => {
        if (active && data) {
          setBackendHealth(data);
        }
      })
      .catch(() => {
        if (active) {
          setBackendHealth({
            geminiConfigured: false,
            defaultMode: 'offline-fallback',
          });
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.altKey && e.key === '1') {
        e.preventDefault();
        speech.stopSpeaking();
        setActiveTab('bridge');
      } else if (e.altKey && e.key === '2') {
        e.preventDefault();
        speech.stopSpeaking();
        setActiveTab('reader');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [speech]);

  return (
    <div
      className={`min-h-screen bg-[#050811] text-white ${
        dyslexiaMode ? 'tracking-wider leading-loose' : ''
      }`}
    >
      <a
        href="#main-workspace"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 bg-yellow-400 text-black font-extrabold px-4 py-2 rounded-xl"
      >
        Skip to main workspace
      </a>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-yellow-400 text-black flex items-center justify-center shadow-lg shrink-0">
              <Accessibility className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                  Kural <span className="text-yellow-400">(குரல்)</span>
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-slate-800 border border-slate-600 text-cyan-300">
                  WCAG AAA
                </span>
              </div>
              <p className="text-sm text-slate-300">
                Inclusive Voice-First Assistive Platform for Indian Classrooms & Exams
              </p>
            </div>
          </div>

          <nav
            aria-label="Kural Assistive Modules"
            className="grid grid-cols-2 gap-3 bg-[#0B1120] p-1.5 rounded-2xl border-2 border-slate-700"
          >
            <button
              type="button"
              onClick={() => {
                speech.stopSpeaking();
                setActiveTab('bridge');
              }}
              aria-current={activeTab === 'bridge' ? 'page' : undefined}
              className={`min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm sm:text-base font-extrabold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-yellow-400 ${
                activeTab === 'bridge'
                  ? 'bg-yellow-400 text-black shadow'
                  : 'text-slate-200 hover:bg-slate-800'
              }`}
            >
              <AudioLines className="w-5 h-5" />
              <span>Speech Bridge (Alt+1)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                speech.stopSpeaking();
                setActiveTab('reader');
              }}
              aria-current={activeTab === 'reader' ? 'page' : undefined}
              className={`min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm sm:text-base font-extrabold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-yellow-400 ${
                activeTab === 'reader'
                  ? 'bg-cyan-400 text-black shadow'
                  : 'text-slate-200 hover:bg-slate-800'
              }`}
            >
              <BookOpenCheck className="w-5 h-5" />
              <span>Exam Reader (Alt+2)</span>
            </button>
          </nav>
        </header>

        <PrivacyEdgeBar
          backendHealth={backendHealth}
          forceOffline={forceOffline}
          onToggleOffline={() => setForceOffline((prev) => !prev)}
          dyslexiaMode={dyslexiaMode}
          onToggleDyslexia={() => setDyslexiaMode((prev) => !prev)}
          lastInferenceMs={lastInferenceMs}
        />

        <main id="main-workspace">
          {activeTab === 'bridge' ? (
            <SpeechBridge
              speech={speech}
              forceOffline={forceOffline}
              geminiConfigured={backendHealth.geminiConfigured}
              onLatencyUpdate={setLastInferenceMs}
            />
          ) : (
            <ExamReader
              speech={speech}
              forceOffline={forceOffline}
              geminiConfigured={backendHealth.geminiConfigured}
              onLatencyUpdate={setLastInferenceMs}
            />
          )}
        </main>
      </div>
    </div>
  );
}