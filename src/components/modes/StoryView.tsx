import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Compass,
  Eye,
  EyeOff,
  RotateCcw,
} from 'lucide-react';
import type { StoryChapter, StoryChoice, StoryData } from '../../types/learning';

interface StoryViewProps {
  data: StoryData;
}

function ChapterMoodMotif({ mood }: { mood: StoryChapter['sceneMood'] }) {
  const colors: Record<StoryChapter['sceneMood'], { bg: string; stroke: string; accent: string }> = {
    curiosity: { bg: '#f0f9ff', stroke: '#0284c7', accent: '#38bdf8' },
    tension: { bg: '#fffbeb', stroke: '#d97706', accent: '#fbbf24' },
    discovery: { bg: '#ecfdf5', stroke: '#059669', accent: '#34d399' },
    breakthrough: { bg: '#eef2ff', stroke: '#4f46e5', accent: '#818cf8' },
    triumph: { bg: '#f0f9ff', stroke: '#0369a1', accent: '#0ea5e9' },
  };
  const palette = colors[mood] || colors.curiosity;

  return (
    <svg
      viewBox="0 0 120 72"
      className="w-28 h-16 rounded-lg border border-slate-200 shrink-0"
      style={{ backgroundColor: palette.bg }}
      aria-hidden="true"
    >
      <circle cx="30" cy="36" r="16" fill="none" stroke={palette.stroke} strokeWidth="1.5" />
      <circle cx="60" cy="36" r="22" fill="none" stroke={palette.accent} strokeWidth="1.5" strokeDasharray="3 3" />
      <path
        d="M 16 54 Q 60 14 104 50"
        fill="none"
        stroke={palette.stroke}
        strokeWidth="2"
      />
      <circle cx="92" cy="36" r="6" fill={palette.stroke} />
    </svg>
  );
}

export function StoryView({ data }: StoryViewProps) {
  const chapters = data.chapters || [];
  const [chapterIndex, setChapterIndex] = useState(0);
  const [chosenByChapter, setChosenByChapter] = useState<Record<string, StoryChoice>>({});
  const [showBridge, setShowBridge] = useState(true);
  const [isEpilogue, setIsEpilogue] = useState(false);
  const [coverFailed, setCoverFailed] = useState(false);

  const activeChapter = chapters[chapterIndex];

  const restartStory = () => {
    setChapterIndex(0);
    setChosenByChapter({});
    setIsEpilogue(false);
  };

  if (chapters.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-sm text-slate-600">
        No story chapters were generated for this source.
      </div>
    );
  }

  const handleSelectChoice = (choice: StoryChoice) => {
    if (!activeChapter) return;
    setChosenByChapter((prev) => ({ ...prev, [activeChapter.id]: choice }));
  };

  const handleAdvance = () => {
    if (!activeChapter) return;
    const picked = chosenByChapter[activeChapter.id];
    if (picked?.nextChapterId === 'end' || chapterIndex >= chapters.length - 1) {
      setIsEpilogue(true);
      return;
    }
    const targetIdx = chapters.findIndex((c) => c.id === picked?.nextChapterId);
    setChapterIndex(targetIdx >= 0 ? targetIdx : chapterIndex + 1);
  };

  if (isEpilogue) {
    return (
      <div className="max-w-3xl mx-auto bg-white border border-slate-200 rounded-xl p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div>
            <div className="text-xs text-slate-500">
              ELI5 Adventure Complete <span aria-hidden="true">·</span> {data.storyTitle}
            </div>
            <h2 className="font-display text-2xl font-semibold text-slate-900 mt-1">
              What the Story Revealed
            </h2>
          </div>
          <button
            type="button"
            onClick={restartStory}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-sky-600 rounded-lg hover:bg-sky-700 transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Read Again</span>
          </button>
        </div>

        <div className="p-5 rounded-lg bg-sky-50/70 border border-sky-200">
          <div className="text-xs font-semibold text-sky-900 mb-1.5">Big Picture Takeaway</div>
          <p className="text-base text-slate-900 leading-relaxed">{data.epilogueLesson}</p>
        </div>

        <div className="space-y-3">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Concept Bridges Unlocked
          </h3>
          {chapters.map((ch) => {
            const picked = chosenByChapter[ch.id];
            return (
              <div
                key={ch.id}
                className="p-4 rounded-lg border border-slate-200 bg-white space-y-1.5"
              >
                <div className="text-xs text-slate-500">
                  Chapter 0{ch.chapterNumber} <span aria-hidden="true">·</span>{' '}
                  {ch.conceptBridge.storyElement} &rarr;{' '}
                  <span className="font-semibold text-slate-800">
                    {ch.conceptBridge.realConcept}
                  </span>
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {ch.conceptBridge.ahaInsight}
                </p>
                {picked && (
                  <p className="text-xs text-sky-700 pt-0.5">
                    Your choice: &ldquo;{picked.label}&rdquo; &mdash; {picked.conceptLesson}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  const pickedChoice = activeChapter ? chosenByChapter[activeChapter.id] : undefined;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Column: Storybook Cover & Chapter Trail */}
      <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="aspect-[4/3] bg-slate-100 relative">
          {!coverFailed ? (
            <img
              src="/src/assets/images/mode_story_world_1797541954469.jpg"
              alt={data.storyTitle}
              referrerPolicy="no-referrer"
              onError={() => setCoverFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-sky-50 to-slate-100">
              <Compass className="w-8 h-8 text-sky-600 mb-2" />
              <div className="font-display text-base font-semibold text-slate-900">
                {data.storyTitle}
              </div>
            </div>
          )}
        </div>

        <div className="p-5 space-y-4">
          <div className="border-b border-slate-100 pb-4">
            <div className="text-xs text-slate-500">
              ELI5 Narrative Adventure <span aria-hidden="true">·</span> {data.protagonist}
            </div>
            <h2 className="font-display text-lg font-semibold text-slate-900 mt-1">
              {data.storyTitle}
            </h2>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
              {data.worldSetting}
            </p>
          </div>

          <div className="space-y-1.5">
            {chapters.map((ch, idx) => {
              const isActive = idx === chapterIndex;
              const visited = Boolean(chosenByChapter[ch.id]);
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setChapterIndex(idx)}
                  className={`w-full text-left px-3 py-2.5 rounded-lg border text-xs transition-colors flex items-center justify-between gap-2 ${
                    isActive
                      ? 'border-sky-600 bg-sky-50/70 text-slate-900 font-semibold'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                  }`}
                >
                  <span className="truncate">
                    <span className="font-mono mr-2 tabular-nums">0{ch.chapterNumber}</span>
                    {ch.title}
                  </span>
                  {visited && (
                    <span className="text-[11px] text-emerald-700 font-medium shrink-0">
                      Read
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </aside>

      {/* Right Stage: Active Story Chapter */}
      <div className="lg:col-span-8 space-y-6">
        <article className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          {/* Chapter Header */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
            <div className="min-w-0 flex-1">
              <div className="text-xs text-slate-500">
                Chapter <span className="font-mono tabular-nums">{activeChapter.chapterNumber}</span>{' '}
                of <span className="font-mono tabular-nums">{chapters.length}</span>{' '}
                <span aria-hidden="true">·</span> {activeChapter.visualMetaphorCue}
              </div>
              <h3 className="font-display text-2xl font-semibold text-slate-900 mt-1">
                {activeChapter.title}
              </h3>
            </div>
            <ChapterMoodMotif mood={activeChapter.sceneMood} />
          </div>

          {chapterIndex === 0 && (
            <p className="text-sm italic text-slate-600 border-b border-slate-100 pb-4">
              {data.openingHook}
            </p>
          )}

          {/* Narrative Prose */}
          <div className="max-w-2xl space-y-4 text-base text-slate-800 leading-[1.7] whitespace-pre-line">
            {activeChapter.narrative}
          </div>

          {/* ELI5 Concept Bridge Toggle */}
          <div className="border-t border-slate-100 pt-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-sky-800">
                <BookOpen className="w-4 h-4 text-sky-600" />
                <span>Behind the Metaphor (Real-World Bridge)</span>
              </div>
              <button
                type="button"
                onClick={() => setShowBridge((b) => !b)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                {showBridge ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{showBridge ? 'Hide' : 'Show'}</span>
              </button>
            </div>

            {showBridge && (
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="text-[11px] font-medium text-slate-500">In the Story</div>
                  <div className="text-sm font-semibold text-slate-900 mt-0.5">
                    {activeChapter.conceptBridge.storyElement}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-medium text-slate-500">Real Mechanism</div>
                  <div className="text-sm font-semibold text-sky-800 mt-0.5">
                    {activeChapter.conceptBridge.realConcept}
                  </div>
                </div>
                <p className="sm:col-span-2 text-sm text-slate-700 leading-relaxed pt-1 border-t border-slate-200/80">
                  {activeChapter.conceptBridge.ahaInsight}
                </p>
              </div>
            )}
          </div>

          {/* Interactive Story Choices */}
          <div className="border-t border-slate-100 pt-5 space-y-3">
            <h4 className="font-display text-base font-semibold text-slate-900">
              What does {data.protagonist} do next?
            </h4>
            <div className="space-y-2.5">
              {activeChapter.choices.map((choice) => {
                const isSelected = pickedChoice?.id === choice.id;
                return (
                  <button
                    key={choice.id}
                    type="button"
                    onClick={() => handleSelectChoice(choice)}
                    className={`w-full text-left p-4 rounded-lg border text-sm transition-colors flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'border-sky-600 bg-sky-50/70 text-slate-900 font-medium'
                        : 'border-slate-200 bg-white text-slate-800 hover:border-sky-400 hover:bg-sky-50/30'
                    }`}
                  >
                    <span>{choice.label}</span>
                    <ArrowRight
                      className={`w-4 h-4 shrink-0 ${
                        isSelected ? 'text-sky-600' : 'text-slate-400'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Choice Consequence & Continue */}
          {pickedChoice && (
            <div className="p-5 rounded-lg bg-sky-50/70 border border-sky-200 space-y-3">
              <p className="text-sm text-slate-900 leading-relaxed">
                {pickedChoice.outcomeNarrative}
              </p>
              <p className="text-xs text-sky-900 leading-relaxed">
                <span className="font-semibold">What this reveals:</span>{' '}
                {pickedChoice.conceptLesson}
              </p>
              <div className="pt-1 flex justify-end">
                <button
                  type="button"
                  onClick={handleAdvance}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
                >
                  <span>
                    {chapterIndex < chapters.length - 1
                      ? 'Turn Page to Next Chapter'
                      : 'Finish Adventure'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </article>
      </div>
    </div>
  );
}
