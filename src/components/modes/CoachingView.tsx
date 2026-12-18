import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Eye,
  Lightbulb,
  Loader2,
  RotateCcw,
  Send,
} from 'lucide-react';
import type { CoachingData, CoachingEvaluation, SourceBrief } from '../../types/learning';
import { evaluateCoachingAttempt } from '../../lib/api';

interface CoachingViewProps {
  brief: SourceBrief;
  data: CoachingData;
}

export function CoachingView({ brief, data }: CoachingViewProps) {
  const drills = data.drills || [];
  const [activeIndex, setActiveIndex] = useState(0);
  const [attempts, setAttempts] = useState<Record<string, string>>({});
  const [revealedHints, setRevealedHints] = useState<Record<string, number>>({});
  const [evaluations, setEvaluations] = useState<Record<string, CoachingEvaluation>>({});
  const [showSolution, setShowSolution] = useState<Record<string, boolean>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const activeDrill = drills[activeIndex];
  if (!activeDrill) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-sm text-slate-600">
        No coaching drills were generated for this source. Try regenerating this mode.
      </div>
    );
  }

  const currentAttempt = attempts[activeDrill.id] ?? '';
  const hintCount = revealedHints[activeDrill.id] ?? 0;
  const currentEval = evaluations[activeDrill.id];
  const isSolutionOpen = showSolution[activeDrill.id] ?? false;

  const masteredCount = drills.filter(
    (d) => evaluations[d.id]?.status === 'mastered'
  ).length;

  const handleSubmit = async () => {
    if (!currentAttempt.trim() || submittingId) return;
    setSubmittingId(activeDrill.id);
    setSubmitError(null);
    try {
      const result = await evaluateCoachingAttempt(brief.title, activeDrill, currentAttempt);
      setEvaluations((prev) => ({ ...prev, [activeDrill.id]: result }));
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to evaluate attempt.');
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Rail: Practice Sequence */}
      <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
        <div className="border-b border-slate-100 pb-4">
          <div className="text-xs text-slate-500">
            Do &amp; Learn Coaching <span aria-hidden="true">·</span>{' '}
            <span className="tabular-nums">
              {masteredCount}/{drills.length} Mastered
            </span>
          </div>
          <h2 className="font-display text-lg font-semibold text-slate-900 mt-1">
            {data.coachPersona}
          </h2>
          <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{data.goal}</p>
        </div>

        <div className="space-y-2">
          {drills.map((drill, idx) => {
            const evalState = evaluations[drill.id]?.status;
            const isActive = idx === activeIndex;
            return (
              <button
                key={drill.id}
                type="button"
                onClick={() => {
                  setActiveIndex(idx);
                  setSubmitError(null);
                }}
                className={`w-full text-left p-3.5 rounded-lg border transition-colors flex items-start justify-between gap-3 ${
                  isActive
                    ? 'border-sky-600 bg-sky-50/70'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono tabular-nums">
                      0{drill.stepNumber || idx + 1}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {evalState === 'mastered'
                        ? 'Mastered'
                        : evalState === 'close'
                          ? 'In Review'
                          : evalState === 'needs_revision'
                            ? 'Needs Revision'
                            : isActive
                              ? 'Active Drill'
                              : 'Ready'}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-slate-900 mt-0.5 truncate">
                    {drill.title}
                  </div>
                </div>
                {evalState === 'mastered' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <ChevronRight
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      isActive ? 'text-sky-600' : 'text-slate-400'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Rubric Criteria for Current Drill */}
        <div className="border-t border-slate-100 pt-4">
          <h3 className="text-xs font-semibold text-slate-700 mb-2.5">
            Target Rubric for This Drill
          </h3>
          <ul className="space-y-2">
            {activeDrill.rubricCriteria.map((criterion, idx) => (
              <li
                key={idx}
                className="text-xs text-slate-600 leading-relaxed flex items-start gap-2"
              >
                <span className="font-mono text-slate-400 tabular-nums shrink-0">
                  {idx + 1}.
                </span>
                <span>{criterion}</span>
              </li>
            ))}
          </ul>
        </div>
      </aside>

      {/* Right Stage: Active Hands-On Workspace */}
      <div className="lg:col-span-8 space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <div className="text-xs text-slate-500">
                Drill <span className="font-mono tabular-nums">{activeIndex + 1}</span> of{' '}
                <span className="font-mono tabular-nums">{drills.length}</span>
              </div>
              <h3 className="font-display text-xl font-semibold text-slate-900 mt-0.5">
                {activeDrill.title}
              </h3>
            </div>

            {activeDrill.starterTemplate && (
              <button
                type="button"
                onClick={() =>
                  setAttempts((prev) => ({
                    ...prev,
                    [activeDrill.id]: activeDrill.starterTemplate,
                  }))
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Load Starter Scaffold</span>
              </button>
            )}
          </div>

          {/* Scenario & Task */}
          <div className="space-y-3">
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-xs font-semibold text-slate-700 mb-1">Scenario</div>
              <p className="text-sm text-slate-700 leading-relaxed">{activeDrill.scenario}</p>
            </div>
            <div>
              <div className="text-xs font-semibold text-sky-700 mb-1">Your Action Task</div>
              <p className="text-sm font-medium text-slate-900 leading-relaxed">
                {activeDrill.taskPrompt}
              </p>
            </div>
          </div>

          {/* Learner Attempt Workspace */}
          <div>
            <label
              htmlFor={`attempt-${activeDrill.id}`}
              className="block text-xs font-medium text-slate-600 mb-2"
            >
              Your Workspace
            </label>
            <textarea
              id={`attempt-${activeDrill.id}`}
              rows={6}
              value={currentAttempt}
              onChange={(e) =>
                setAttempts((prev) => ({ ...prev, [activeDrill.id]: e.target.value }))
              }
              placeholder="Write your solution, diagnosis, or step-by-step response here..."
              className="w-full px-4 py-3 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600 focus:bg-white transition-colors resize-y leading-relaxed"
            />
          </div>

          {/* Hints + Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              {activeDrill.scaffoldHints.length > hintCount && (
                <button
                  type="button"
                  onClick={() =>
                    setRevealedHints((prev) => ({
                      ...prev,
                      [activeDrill.id]: hintCount + 1,
                    }))
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
                  <span>
                    Reveal Hint ({hintCount}/{activeDrill.scaffoldHints.length})
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() =>
                  setShowSolution((prev) => ({
                    ...prev,
                    [activeDrill.id]: !isSolutionOpen,
                  }))
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Eye className="w-3.5 h-3.5 text-slate-500" />
                <span>{isSolutionOpen ? 'Hide Solution' : 'Compare Solution'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleSubmit}
              disabled={!currentAttempt.trim() || submittingId === activeDrill.id}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-sky-600 rounded-lg hover:bg-sky-700 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
            >
              {submittingId === activeDrill.id ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Reviewing Attempt...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>Check &amp; Get Coaching</span>
                </>
              )}
            </button>
          </div>

          {submitError && (
            <div
              role="alert"
              className="p-3.5 rounded-lg border border-red-200 bg-red-50 text-sm text-red-800"
            >
              {submitError}
            </div>
          )}

          {/* Revealed Hints */}
          {hintCount > 0 && (
            <div className="p-4 rounded-lg bg-amber-50/60 border border-amber-200 space-y-2">
              <div className="text-xs font-semibold text-amber-900">Coaching Hints</div>
              {activeDrill.scaffoldHints.slice(0, hintCount).map((hint, idx) => (
                <p key={idx} className="text-sm text-amber-950 leading-relaxed">
                  <span className="font-mono text-xs mr-1.5 tabular-nums">#{idx + 1}</span>
                  {hint}
                </p>
              ))}
            </div>
          )}

          {/* Model Solution */}
          {isSolutionOpen && (
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="text-xs font-semibold text-slate-700">Reference Solution</div>
              <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                {activeDrill.modelSolution}
              </p>
            </div>
          )}
        </div>

        {/* Live Coach Evaluation */}
        {currentEval && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2.5">
                {currentEval.status === 'mastered' ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                ) : (
                  <AlertCircle
                    className={`w-5 h-5 ${
                      currentEval.status === 'close' ? 'text-amber-600' : 'text-red-600'
                    }`}
                  />
                )}
                <span className="font-display text-lg font-semibold text-slate-900">
                  {currentEval.status === 'mastered'
                    ? 'Mastered — Ready for Next Drill'
                    : currentEval.status === 'close'
                      ? 'Close — Refine Key Details'
                      : 'Needs Revision — Try Another Pass'}
                </span>
              </div>

              {activeIndex < drills.length - 1 && (
                <button
                  type="button"
                  onClick={() => setActiveIndex(activeIndex + 1)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Next Drill</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <h4 className="text-xs font-semibold text-emerald-800 mb-2">
                  What Worked Well
                </h4>
                <ul className="space-y-1.5">
                  {currentEval.strengths.map((item, idx) => (
                    <li key={idx} className="text-sm text-slate-700 leading-relaxed">
                      • {item}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="text-xs font-semibold text-amber-900 mb-2">
                  Concepts to Sharpen
                </h4>
                {currentEval.gaps.length > 0 ? (
                  <ul className="space-y-1.5">
                    {currentEval.gaps.map((item, idx) => (
                      <li key={idx} className="text-sm text-slate-700 leading-relaxed">
                        • {item}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-slate-600">
                    All target rubric criteria were covered accurately.
                  </p>
                )}
              </div>
            </div>

            <div className="p-4 rounded-lg bg-sky-50/70 border border-sky-200 space-y-2">
              <div className="text-xs font-semibold text-sky-900">Coach Feedback</div>
              <p className="text-sm text-slate-800 leading-relaxed">
                {currentEval.actionableFeedback}
              </p>
              {currentEval.followUpChallenge && (
                <p className="text-xs text-sky-900 pt-1">
                  <span className="font-semibold">Stretch Question:</span>{' '}
                  {currentEval.followUpChallenge}
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
