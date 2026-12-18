import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Compass,
  FileText,
  Gamepad2,
  Globe,
  Layers,
  SlidersHorizontal,
  Sparkles,
  Upload,
} from 'lucide-react';
import type { LearningMode, SourceInputType } from '../types/learning';
import type { SynthesizePayload } from '../lib/api';

interface SourceComposerProps {
  isLoading: boolean;
  loadingStage: string;
  error: string | null;
  onLaunch: (payload: SynthesizePayload, initialMode: LearningMode) => void;
}

export const MODE_DEFINITIONS: Array<{
  id: LearningMode;
  label: string;
  shortLabel: string;
  tagline: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'coaching',
    label: 'Coaching',
    shortLabel: 'Coaching',
    tagline: 'Do & learn practice',
    description:
      'Hands-on scenario drills where you draft solutions, reveal hints, and receive targeted rubric coaching.',
    icon: Compass,
  },
  {
    id: 'tutoring',
    label: 'Tutoring',
    shortLabel: 'Tutoring',
    tagline: 'Concept-led teaching',
    description:
      'Structured mental models, step-by-step worked examples, concept checks, and live Socratic Q&A.',
    icon: BookOpen,
  },
  {
    id: 'experiential',
    label: 'Experiential',
    shortLabel: 'Experiential',
    tagline: 'Interactive simulation',
    description:
      'Live parameter sliders, animated system flow topology, equilibrium curves, and dynamic scenarios.',
    icon: SlidersHorizontal,
  },
  {
    id: 'game',
    label: 'Game-Based',
    shortLabel: 'Game-Based',
    tagline: 'Learn through play',
    description:
      'Multi-mechanic rounds with scenario decisions, causal ordering, concept pairing, streaks, and debriefs.',
    icon: Gamepad2,
  },
  {
    id: 'story',
    label: 'ELI5 Story',
    shortLabel: 'ELI5 Story',
    tagline: 'Immersive narrative',
    description:
      'A branching adventure that turns complex mechanics into vivid everyday analogies with concept bridges.',
    icon: Sparkles,
  },
];

const CURATED_EXAMPLES: Array<{
  title: string;
  domain: string;
  prompt: string;
  recommendedMode: LearningMode;
}> = [
  {
    title: 'The Bohr Effect & Oxygen Delivery',
    domain: 'Human Physiology',
    prompt:
      'The Bohr effect: how blood CO2, H+ concentration, and pH shift hemoglobin oxygen-binding affinity between the lungs and active muscles.',
    recommendedMode: 'experiential',
  },
  {
    title: 'TCP Congestion Control & Slow Start',
    domain: 'Computer Networks',
    prompt:
      'How TCP balances network throughput and packet loss using congestion window (cwnd), slow start, AIMD, and fast retransmit.',
    recommendedMode: 'game',
  },
  {
    title: 'Compound Interest & Real Purchasing Power',
    domain: 'Personal Finance',
    prompt:
      'How compounding frequency, contribution rate, annual yield, and inflation interact over multi-decade investment horizons.',
    recommendedMode: 'coaching',
  },
  {
    title: 'How CRISPR-Cas9 Edits DNA',
    domain: 'Molecular Biology',
    prompt:
      'How guide RNA directs the Cas9 enzyme to locate a PAM sequence, unwind DNA, and trigger cellular repair pathways.',
    recommendedMode: 'story',
  },
];

export function SourceComposer({
  isLoading,
  loadingStage,
  error,
  onLaunch,
}: SourceComposerProps) {
  const [inputType, setInputType] = useState<SourceInputType>('topic');
  const [topic, setTopic] = useState('');
  const [rawText, setRawText] = useState('');
  const [url, setUrl] = useState('');
  const [selectedFile, setSelectedFile] = useState<{
    name: string;
    mimeType: string;
    textContent?: string;
    base64?: string;
    sizeLabel: string;
  } | null>(null);
  const [selectedMode, setSelectedMode] = useState<LearningMode>('experiential');
  const [imageFailed, setImageFailed] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const sizeKB = Math.max(1, Math.round(file.size / 1024));
    const sizeLabel = sizeKB >= 1024 ? `${(sizeKB / 1024).toFixed(1)} MB` : `${sizeKB} KB`;

    const isTextLike =
      file.type.startsWith('text/') ||
      /\.(txt|md|csv|json|ts|js|py|html)$/i.test(file.name);

    if (isTextLike) {
      const text = await file.text();
      setSelectedFile({
        name: file.name,
        mimeType: file.type || 'text/plain',
        textContent: text.slice(0, 20000),
        sizeLabel,
      });
    } else {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      let binary = '';
      for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      const base64 = btoa(binary);
      setSelectedFile({
        name: file.name,
        mimeType: file.type || 'application/pdf',
        base64,
        sizeLabel,
      });
    }
  };

  const canSubmit = (() => {
    if (isLoading) return false;
    if (inputType === 'topic') return topic.trim().length > 1;
    if (inputType === 'text') return rawText.trim().length > 15;
    if (inputType === 'url') return /^https?:\/\/.+/i.test(url.trim());
    if (inputType === 'file') return Boolean(selectedFile);
    return false;
  })();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    if (inputType === 'file' && selectedFile) {
      if (selectedFile.textContent) {
        onLaunch(
          {
            inputType: 'text',
            rawText: `File: ${selectedFile.name}\n\n${selectedFile.textContent}`,
          },
          selectedMode
        );
      } else {
        onLaunch(
          {
            inputType: 'file',
            fileName: selectedFile.name,
            fileMimeType: selectedFile.mimeType,
            fileBase64: selectedFile.base64,
          },
          selectedMode
        );
      }
      return;
    }

    onLaunch(
      {
        inputType,
        topic: topic.trim(),
        rawText: rawText.trim(),
        url: url.trim(),
      },
      selectedMode
    );
  };

  return (
    <div className="space-y-16 pb-16">
      {/* Hero & Source Composer Split */}
      <section className="max-w-7xl mx-auto px-6 pt-10 lg:pt-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          {/* Left Column: Composer */}
          <div className="lg:col-span-7 flex flex-col justify-between">
            <div>
              <p className="text-sm font-medium text-sky-700 mb-3">
                Experiential Learning Studio
              </p>
              <h1
                className="font-display font-semibold tracking-tight text-slate-900 text-balance leading-[1.12]"
                style={{ fontSize: 'clamp(2.15rem, 3.8vw, 3.25rem)' }}
              >
                Turn any topic or data source into a living learning lab.
              </h1>
              <p className="mt-4 text-base text-slate-600 leading-relaxed max-w-2xl">
                Provide a concept, paste notes or datasets, link an article, or upload a document.
                Switch seamlessly across five distinct learning experiences built from your material.
              </p>
            </div>

            <form
              onSubmit={handleSubmit}
              className="mt-8 bg-white border border-slate-200 rounded-xl p-6 space-y-6"
            >
              {/* Input Type Selector */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <span className="text-sm font-semibold text-slate-900">1. Source Material</span>
                <div
                  role="tablist"
                  aria-label="Source input type"
                  className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
                >
                  {(
                    [
                      { id: 'topic', label: 'Topic', icon: Layers },
                      { id: 'text', label: 'Paste Text', icon: FileText },
                      { id: 'url', label: 'Web URL', icon: Globe },
                      { id: 'file', label: 'Upload File', icon: Upload },
                    ] as const
                  ).map((tab) => {
                    const Icon = tab.icon;
                    const active = inputType === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setInputType(tab.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Input Area */}
              <div>
                {inputType === 'topic' && (
                  <div>
                    <label
                      htmlFor="topic-input"
                      className="block text-xs font-medium text-slate-600 mb-2"
                    >
                      Enter any concept, skill, mechanism, or question
                    </label>
                    <input
                      id="topic-input"
                      type="text"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      placeholder="e.g., How neural network backpropagation updates weights, or Supply & demand elasticity"
                      className="w-full px-4 py-3 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600 focus:bg-white transition-colors"
                    />
                  </div>
                )}

                {inputType === 'text' && (
                  <div>
                    <label
                      htmlFor="raw-text-input"
                      className="block text-xs font-medium text-slate-600 mb-2"
                    >
                      Paste lecture notes, documentation, CSV rows, or an article excerpt
                    </label>
                    <textarea
                      id="raw-text-input"
                      rows={4}
                      value={rawText}
                      onChange={(e) => setRawText(e.target.value)}
                      placeholder="Paste your source material here..."
                      className="w-full px-4 py-3 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600 focus:bg-white transition-colors resize-y"
                    />
                  </div>
                )}

                {inputType === 'url' && (
                  <div>
                    <label
                      htmlFor="url-input"
                      className="block text-xs font-medium text-slate-600 mb-2"
                    >
                      Paste a public webpage, research paper, or documentation URL
                    </label>
                    <input
                      id="url-input"
                      type="url"
                      value={url}
                      onChange={(e) => setUrl(e.target.value)}
                      placeholder="https://en.wikipedia.org/wiki/Bohr_effect"
                      className="w-full px-4 py-3 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600 focus:bg-white transition-colors"
                    />
                  </div>
                )}

                {inputType === 'file' && (
                  <div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".txt,.md,.csv,.json,.pdf,image/png,image/jpeg,image/webp"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full border border-dashed border-slate-300 rounded-lg px-4 py-6 text-center hover:border-sky-500 hover:bg-sky-50/40 transition-colors"
                    >
                      <Upload className="w-5 h-5 text-slate-500 mx-auto mb-2" />
                      {selectedFile ? (
                        <div className="text-sm font-medium text-slate-900">
                          {selectedFile.name}{' '}
                          <span className="text-slate-500 font-normal">
                            ({selectedFile.sizeLabel})
                          </span>
                        </div>
                      ) : (
                        <div className="text-sm text-slate-600">
                          Choose a PDF, Markdown, CSV, text file, or diagram image
                        </div>
                      )}
                    </button>
                  </div>
                )}
              </div>

              {/* Initial Mode Selection */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-sm font-semibold text-slate-900">
                    2. Starting Experience Mode
                  </span>
                  <span className="text-xs text-slate-500">
                    You can switch between all 5 modes anytime
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {MODE_DEFINITIONS.map((m) => {
                    const Icon = m.icon;
                    const active = selectedMode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setSelectedMode(m.id)}
                        className={`flex flex-col items-start p-3 rounded-lg border text-left transition-colors ${
                          active
                            ? 'border-sky-600 bg-sky-50/70 text-slate-900'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
                        }`}
                      >
                        <Icon
                          className={`w-4 h-4 mb-1.5 ${
                            active ? 'text-sky-700' : 'text-slate-500'
                          }`}
                        />
                        <span className="text-xs font-semibold whitespace-nowrap">
                          {m.shortLabel}
                        </span>
                        <span className="text-[11px] text-slate-500 leading-tight mt-0.5">
                          {m.tagline}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="p-3.5 rounded-lg border border-red-200 bg-red-50 text-sm text-red-800"
                >
                  {error}
                </div>
              )}

              <div className="flex items-center justify-between gap-4 pt-1">
                <p className="text-xs text-slate-500">
                  Synthesizes your source into structured drills, models, games, and stories.
                </p>
                <button
                  type="submit"
                  disabled={!canSubmit}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-sky-600 rounded-lg hover:bg-sky-700 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
                >
                  <span>{isLoading ? loadingStage || 'Building...' : 'Build Experience'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          </div>

          {/* Right Column: Visual Anchor */}
          <div className="lg:col-span-5 flex">
            <div className="w-full rounded-xl overflow-hidden border border-slate-200 bg-white flex flex-col">
              <div className="relative flex-1 min-h-[280px] bg-slate-100">
                {!imageFailed ? (
                  <img
                    src="/src/assets/images/hero_learning_atelier_1797541953564.jpg"
                    alt="Atelier learning desk with geometric notebooks, brass compass, and light prism"
                    referrerPolicy="no-referrer"
                    onError={() => setImageFailed(true)}
                    className="w-full h-full lg:h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-slate-100 to-sky-50">
                    <Compass className="w-10 h-10 text-sky-600 mb-3" />
                    <p className="font-display text-lg font-semibold text-slate-900">
                      Five Lenses for Any Subject
                    </p>
                    <p className="text-sm text-slate-600 mt-1 max-w-xs">
                      Practice, concept mastery, dynamic simulation, play, and narrative metaphor.
                    </p>
                  </div>
                )}
              </div>
              <div className="p-5 border-t border-slate-200 bg-white">
                <p className="text-xs font-medium text-slate-500">
                  Adaptive Learning Architecture
                </p>
                <p className="mt-1 text-sm text-slate-800 leading-relaxed">
                  One source brief powers hands-on coaching drills, concept-led tutoring,
                  live variable simulations, multi-mechanic games, and ELI5 story adventures.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Five Modes Overview */}
      <section id="modes-section" className="max-w-7xl mx-auto px-6">
        <div className="border-t border-slate-200 pt-12">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="font-display text-2xl font-semibold text-slate-900">
                Five Experiential Learning Modes
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Choose the lens that fits your goal, or explore the same source across all five.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            {MODE_DEFINITIONS.map((m, idx) => {
              const Icon = m.icon;
              return (
                <div
                  key={m.id}
                  className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="font-mono text-xs text-slate-400 tabular-nums">
                        0{idx + 1}
                      </span>
                      <Icon className="w-4 h-4 text-sky-600" />
                    </div>
                    <h3 className="font-display text-base font-semibold text-slate-900">
                      {m.label}
                    </h3>
                    <p className="text-xs text-sky-700 font-medium mt-0.5">{m.tagline}</p>
                    <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
                      {m.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Curated Quick-Launch Examples */}
      <section id="examples-section" className="max-w-7xl mx-auto px-6">
        <div className="border-t border-slate-200 pt-12">
          <div className="mb-6">
            <h2 className="font-display text-2xl font-semibold text-slate-900">
              Start From an Example Topic
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Launch a complete interactive studio in one click to see each learning mode in action.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {CURATED_EXAMPLES.map((ex) => {
              const modeDef = MODE_DEFINITIONS.find((d) => d.id === ex.recommendedMode);
              return (
                <button
                  key={ex.title}
                  type="button"
                  disabled={isLoading}
                  onClick={() => {
                    setInputType('topic');
                    setTopic(ex.prompt);
                    setSelectedMode(ex.recommendedMode);
                    onLaunch({ inputType: 'topic', topic: ex.prompt }, ex.recommendedMode);
                  }}
                  className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-sky-400 hover:bg-sky-50/30 transition-colors disabled:opacity-60 flex flex-col justify-between group"
                >
                  <div>
                    <div className="text-xs text-slate-500 mb-2">
                      {ex.domain} <span aria-hidden="true">·</span> {modeDef?.label}
                    </div>
                    <h3 className="font-display text-base font-semibold text-slate-900 group-hover:text-sky-700 transition-colors">
                      {ex.title}
                    </h3>
                    <p className="mt-2 text-xs text-slate-600 line-clamp-3 leading-relaxed">
                      {ex.prompt}
                    </p>
                  </div>
                  <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-sky-700">
                    <span>Launch Studio</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
