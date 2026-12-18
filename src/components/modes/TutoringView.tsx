import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  HelpCircle,
  Loader2,
  MessageSquare,
  Send,
  XCircle,
} from 'lucide-react';
import type { SourceBrief, TutoringData, TutorMessage } from '../../types/learning';
import { askTutorQuestion } from '../../lib/api';

interface TutoringViewProps {
  brief: SourceBrief;
  data: TutoringData;
}

export function TutoringView({ brief, data }: TutoringViewProps) {
  const modules = data.modules || [];
  const [activeIndex, setActiveIndex] = useState(0);
  const [revealedSteps, setRevealedSteps] = useState<Record<string, number>>({});
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [chatByModule, setChatByModule] = useState<Record<string, TutorMessage[]>>({});
  const [questionInput, setQuestionInput] = useState('');
  const [isAsking, setIsAsking] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);

  const activeModule = modules[activeIndex];
  if (!activeModule) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-sm text-slate-600">
        No concept modules were generated for this source.
      </div>
    );
  }

  const visibleStepCount = revealedSteps[activeModule.id] ?? 1;
  const totalExampleSteps = activeModule.workedExample.stepByStep.length;
  const chosenOption = selectedAnswers[activeModule.id];
  const isAnswered = chosenOption !== undefined;
  const isCorrect = chosenOption === activeModule.checkQuestion.correctIndex;
  const messages = chatByModule[activeModule.id] || [];

  const completedCount = modules.filter(
    (m) => selectedAnswers[m.id] === m.checkQuestion.correctIndex
  ).length;

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = questionInput.trim();
    if (!q || isAsking) return;

    const updatedHistory: TutorMessage[] = [...messages, { role: 'learner', text: q }];
    setChatByModule((prev) => ({ ...prev, [activeModule.id]: updatedHistory }));
    setQuestionInput('');
    setIsAsking(true);
    setAskError(null);

    try {
      const reply = await askTutorQuestion({
        brief,
        moduleTitle: activeModule.conceptTitle,
        mentalModel: activeModule.mentalModel,
        explanation: activeModule.explanation,
        question: q,
        history: messages,
      });
      setChatByModule((prev) => ({
        ...prev,
        [activeModule.id]: [...updatedHistory, { role: 'tutor', text: reply }],
      }));
    } catch (err) {
      setAskError(err instanceof Error ? err.message : 'Unable to reach tutor.');
    } finally {
      setIsAsking(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Curriculum Header & Module Rail */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-xs text-slate-500">
              Concept-Led Tutoring <span aria-hidden="true">·</span>{' '}
              <span className="tabular-nums">
                {completedCount}/{modules.length} Concepts Checked
              </span>
            </div>
            <h2 className="font-display text-xl font-semibold text-slate-900 mt-1">
              {data.curriculumTitle}
            </h2>
            <p className="text-sm text-slate-600 mt-1">{data.prerequisiteCheck}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1">
          {modules.map((mod, idx) => {
            const active = idx === activeIndex;
            const passed = selectedAnswers[mod.id] === mod.checkQuestion.correctIndex;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => {
                  setActiveIndex(idx);
                  setAskError(null);
                }}
                className={`text-left p-3.5 rounded-lg border transition-colors ${
                  active
                    ? 'border-sky-600 bg-sky-50/70'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                  <span className="font-mono tabular-nums">Concept 0{mod.order || idx + 1}</span>
                  {passed && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                </div>
                <div className="text-sm font-semibold text-slate-900 line-clamp-1">
                  {mod.conceptTitle}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content + Socratic Q&A Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Concept Lesson + Worked Example + Check */}
        <div className="lg:col-span-8 space-y-6">
          <article className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
            <div>
              <span className="font-mono text-xs text-sky-700 tabular-nums">
                Module 0{activeModule.order || activeIndex + 1}
              </span>
              <h3 className="font-display text-2xl font-semibold text-slate-900 mt-1">
                {activeModule.conceptTitle}
              </h3>
            </div>

            {/* Mental Model */}
            <div className="p-4 rounded-lg bg-sky-50/70 border border-sky-200">
              <div className="text-xs font-semibold text-sky-900 mb-1">
                Core Mental Model
              </div>
              <p className="text-sm font-medium text-slate-900 leading-relaxed">
                {activeModule.mentalModel}
              </p>
            </div>

            {/* Explanation */}
            <div className="max-w-3xl space-y-3 text-[15px] text-slate-700 leading-relaxed whitespace-pre-line">
              {activeModule.explanation}
            </div>

            {/* Formal Rule / Equation */}
            {activeModule.keyEquationOrRule && (
              <div className="p-4 rounded-lg bg-slate-900 text-slate-50">
                <div className="text-xs text-slate-400 mb-1">Formal Rule / Relationship</div>
                <div className="font-mono text-sm leading-relaxed">
                  {activeModule.keyEquationOrRule}
                </div>
              </div>
            )}

            {/* Progressive Worked Example */}
            <div className="border-t border-slate-100 pt-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="font-display text-base font-semibold text-slate-900">
                    Worked Example
                  </h4>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {activeModule.workedExample.context}
                  </p>
                </div>
                {visibleStepCount < totalExampleSteps && (
                  <button
                    type="button"
                    onClick={() =>
                      setRevealedSteps((prev) => ({
                        ...prev,
                        [activeModule.id]: visibleStepCount + 1,
                      }))
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-sky-700 bg-sky-50 border border-sky-200 rounded-lg hover:bg-sky-100 transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>
                      Reveal Step {visibleStepCount + 1} of {totalExampleSteps}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <ol className="space-y-2.5">
                {activeModule.workedExample.stepByStep
                  .slice(0, visibleStepCount)
                  .map((step, idx) => (
                    <li
                      key={idx}
                      className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-800 leading-relaxed flex items-start gap-3"
                    >
                      <span className="font-mono text-xs font-semibold text-sky-700 tabular-nums mt-0.5">
                        Step {idx + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
              </ol>

              {visibleStepCount >= totalExampleSteps && (
                <p className="text-sm font-medium text-slate-800 pt-1">
                  <span className="text-sky-700">Takeaway:</span>{' '}
                  {activeModule.workedExample.takeaway}
                </p>
              )}
            </div>

            {/* Concept Check */}
            <div className="border-t border-slate-100 pt-5 space-y-4">
              <div className="flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-sky-600" />
                <h4 className="font-display text-base font-semibold text-slate-900">
                  Check Your Understanding
                </h4>
              </div>
              <p className="text-sm font-medium text-slate-900 leading-relaxed">
                {activeModule.checkQuestion.prompt}
              </p>

              <div className="space-y-2">
                {activeModule.checkQuestion.options.map((opt, idx) => {
                  const selected = chosenOption === idx;
                  const correct = idx === activeModule.checkQuestion.correctIndex;
                  let style =
                    'border-slate-200 bg-white text-slate-800 hover:border-slate-300';
                  if (isAnswered) {
                    if (correct) {
                      style = 'border-emerald-500 bg-emerald-50 text-emerald-950';
                    } else if (selected) {
                      style = 'border-red-400 bg-red-50 text-red-950';
                    } else {
                      style = 'border-slate-200 bg-slate-50 text-slate-500';
                    }
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() =>
                        setSelectedAnswers((prev) => ({ ...prev, [activeModule.id]: idx }))
                      }
                      className={`w-full text-left px-4 py-3 rounded-lg border text-sm transition-colors flex items-center justify-between gap-3 ${style}`}
                    >
                      <span>{opt}</span>
                      {isAnswered && correct && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      )}
                      {isAnswered && selected && !correct && (
                        <XCircle className="w-4 h-4 text-red-600 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {isAnswered && (
                <div
                  className={`p-4 rounded-lg border text-sm leading-relaxed ${
                    isCorrect
                      ? 'border-emerald-200 bg-emerald-50/60 text-emerald-950'
                      : 'border-amber-200 bg-amber-50/60 text-amber-950'
                  }`}
                >
                  <div className="font-semibold mb-1">
                    {isCorrect ? 'Correct Concept Mastery' : 'Not Quite — Look Closely'}
                  </div>
                  <p>{activeModule.checkQuestion.explanation}</p>
                  {activeIndex < modules.length - 1 && isCorrect && (
                    <button
                      type="button"
                      onClick={() => setActiveIndex(activeIndex + 1)}
                      className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
                    >
                      <span>Continue to Next Concept</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>
          </article>
        </div>

        {/* Right: Socratic AI Tutor Q&A */}
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4 lg:sticky lg:top-24">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <MessageSquare className="w-4 h-4 text-sky-600" />
            <div>
              <h4 className="font-display text-sm font-semibold text-slate-900">
                Ask Your Concept Tutor
              </h4>
              <p className="text-xs text-slate-500">
                Grounded in {activeModule.conceptTitle}
              </p>
            </div>
          </div>

          <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1">
            {messages.length === 0 ? (
              <div className="space-y-2">
                <p className="text-xs text-slate-500 leading-relaxed">
                  Curious why a rule works or want an analogy? Ask anything about this concept.
                </p>
                <div className="space-y-1.5">
                  {[
                    `Why does "${activeModule.conceptTitle}" matter in practice?`,
                    'What happens if a key assumption breaks?',
                  ].map((promptSuggestion) => (
                    <button
                      key={promptSuggestion}
                      type="button"
                      onClick={() => setQuestionInput(promptSuggestion)}
                      className="w-full text-left text-xs text-sky-700 bg-sky-50/60 hover:bg-sky-100/70 border border-sky-200 rounded-lg px-3 py-2 transition-colors"
                    >
                      {promptSuggestion}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`p-3 rounded-lg text-sm leading-relaxed ${
                    msg.role === 'learner'
                      ? 'bg-slate-900 text-white ml-4'
                      : 'bg-slate-50 border border-slate-200 text-slate-800 mr-2'
                  }`}
                >
                  <div className="text-[11px] opacity-70 mb-1">
                    {msg.role === 'learner' ? 'You' : 'Tutor'}
                  </div>
                  <p>{msg.text}</p>
                </div>
              ))
            )}
          </div>

          {askError && (
            <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              {askError}
            </div>
          )}

          <form onSubmit={handleAsk} className="flex items-center gap-2 pt-1">
            <input
              type="text"
              value={questionInput}
              onChange={(e) => setQuestionInput(e.target.value)}
              placeholder="Ask a why/what-if question..."
              className="flex-1 min-w-0 px-3 py-2 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600 focus:bg-white"
            />
            <button
              type="submit"
              disabled={!questionInput.trim() || isAsking}
              aria-label="Send question to tutor"
              className="p-2.5 text-white bg-sky-600 rounded-lg hover:bg-sky-700 disabled:bg-slate-300 transition-colors shrink-0"
            >
              {isAsking ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
}
