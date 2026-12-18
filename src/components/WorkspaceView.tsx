import { useState } from 'react';
import { ChevronDown, ChevronUp, Loader2, RefreshCw } from 'lucide-react';
import type { LearningMode, ModePayloadMap, SourceBrief } from '../types/learning';
import { MODE_DEFINITIONS } from './SourceComposer';
import { CoachingView } from './modes/CoachingView';
import { TutoringView } from './modes/TutoringView';
import { ExperientialView } from './modes/ExperientialView';
import { GameView } from './modes/GameView';
import { StoryView } from './modes/StoryView';

interface WorkspaceViewProps {
  brief: SourceBrief;
  activeMode: LearningMode;
  modes: ModePayloadMap;
  loadingMode: LearningMode | null;
  modeError: string | null;
  onSelectMode: (mode: LearningMode) => void;
  onRegenerateMode: (mode: LearningMode) => void;
}

export function WorkspaceView({
  brief,
  activeMode,
  modes,
  loadingMode,
  modeError,
  onSelectMode,
  onRegenerateMode,
}: WorkspaceViewProps) {
  const [showBriefDetails, setShowBriefDetails] = useState(false);

  const isLoadingCurrent = loadingMode === activeMode;
  const activePayload = modes[activeMode];

  return (
    <div className="max-w-7xl mx-auto px-6 py-8 space-y-6">
      {/* Source Brief Summary Header */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="text-xs text-slate-500">
              {brief.domain} <span aria-hidden="true">·</span>{' '}
              <span className="tabular-nums">{brief.coreConcepts.length} Core Concepts</span>
              {brief.sourceUrl && (
                <>
                  {' '}
                  <span aria-hidden="true">·</span>{' '}
                  <a
                    href={brief.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sky-700 hover:underline"
                  >
                    Source Link
                  </a>
                </>
              )}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 mt-1 text-balance">
              {brief.title}
            </h1>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">{brief.summary}</p>
          </div>

          <button
            type="button"
            onClick={() => setShowBriefDetails((s) => !s)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <span>{showBriefDetails ? 'Hide Source Brief' : 'Inspect Source Brief'}</span>
            {showBriefDetails ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        {showBriefDetails && (
          <div className="border-t border-slate-100 pt-4 grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-2.5">
              <h2 className="text-xs font-semibold text-slate-700">Core Concepts Extracted</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {brief.coreConcepts.map((c) => (
                  <div
                    key={c.name}
                    className="p-3 rounded-lg bg-slate-50 border border-slate-200"
                  >
                    <div className="text-xs font-semibold text-slate-900">{c.name}</div>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                      {c.oneLiner}
                    </p>
                  </div>
                ))}
              </div>
            </div>
            <div className="lg:col-span-5 space-y-2.5">
              <h2 className="text-xs font-semibold text-slate-700">Key Takeaways</h2>
              <ul className="space-y-2">
                {brief.keyTakeaways.map((t, idx) => (
                  <li key={idx} className="text-xs text-slate-700 leading-relaxed">
                    • {t}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {/* 5-Mode Switcher Toolbar */}
        <div className="border-t border-slate-100 pt-4 flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Experiential learning modes"
            className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg"
          >
            {MODE_DEFINITIONS.map((m) => {
              const Icon = m.icon;
              const isActive = activeMode === m.id;
              const isReady = Boolean(modes[m.id]);
              return (
                <button
                  key={m.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => onSelectMode(m.id)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-sky-600' : 'text-slate-500'}`} />
                  <span>{m.label}</span>
                  {!isReady && !isActive && (
                    <span className="text-[10px] text-slate-400">· Build</span>
                  )}
                </button>
              );
            })}
          </div>

          {activePayload && !isLoadingCurrent && (
            <button
              type="button"
              onClick={() => onRegenerateMode(activeMode)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Regenerate Mode</span>
            </button>
          )}
        </div>
      </section>

      {/* Active Mode Content Area */}
      {modeError && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4"
        >
          <p className="text-sm text-red-800">{modeError}</p>
          <button
            type="button"
            onClick={() => onRegenerateMode(activeMode)}
            className="px-3.5 py-2 text-xs font-medium text-white bg-red-700 rounded-lg hover:bg-red-800 transition-colors"
          >
            Try Again
          </button>
        </div>
      )}

      {isLoadingCurrent && (
        <div className="bg-white border border-slate-200 rounded-xl p-12 flex flex-col items-center justify-center text-center space-y-3">
          <Loader2 className="w-7 h-7 text-sky-600 animate-spin" />
          <div className="font-display text-lg font-semibold text-slate-900">
            Building{' '}
            {MODE_DEFINITIONS.find((m) => m.id === activeMode)?.label || 'Learning'} Experience
          </div>
          <p className="text-sm text-slate-600 max-w-md">
            Structuring interactive activities, controls, and feedback tailored to{' '}
            <span className="font-medium text-slate-800">{brief.title}</span>.
          </p>
        </div>
      )}

      {!isLoadingCurrent && activePayload && (
        <div>
          {activeMode === 'coaching' && modes.coaching && (
            <CoachingView brief={brief} data={modes.coaching} />
          )}
          {activeMode === 'tutoring' && modes.tutoring && (
            <TutoringView brief={brief} data={modes.tutoring} />
          )}
          {activeMode === 'experiential' && modes.experiential && (
            <ExperientialView data={modes.experiential} />
          )}
          {activeMode === 'game' && modes.game && <GameView data={modes.game} />}
          {activeMode === 'story' && modes.story && <StoryView data={modes.story} />}
        </div>
      )}
    </div>
  );
}
