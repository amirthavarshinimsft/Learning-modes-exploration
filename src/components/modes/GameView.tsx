import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Clock,
  Heart,
  RotateCcw,
  Trophy,
  XCircle,
} from 'lucide-react';
import type { GameData, GameRound } from '../../types/learning';

interface GameViewProps {
  data: GameData;
}

function deterministicShuffle<T>(items: T[], seedOffset: number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = (i * 7 + seedOffset * 3 + 1) % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

interface RoundOutcome {
  roundId: string;
  correct: boolean;
  pointsEarned: number;
  reveal: string;
  prompt: string;
}

export function GameView({ data }: GameViewProps) {
  const rounds = data.rounds || [];
  const [roundIdx, setRoundIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [lives, setLives] = useState(3);
  const [timedMode, setTimedMode] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(30);
  const [outcomes, setOutcomes] = useState<RoundOutcome[]>([]);
  const [roundResult, setRoundResult] = useState<{
    correct: boolean;
    pointsEarned: number;
  } | null>(null);

  // Mechanic 1: scenario_decision
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);

  // Mechanic 2: sequence_order
  const [orderedItems, setOrderedItems] = useState<string[]>([]);

  // Mechanic 3: concept_pair
  const [selectedTerm, setSelectedTerm] = useState<string | null>(null);
  const [pairMatches, setPairMatches] = useState<Record<string, string>>({});

  const activeRound: GameRound | undefined = rounds[roundIdx];
  const isFinished = roundIdx >= rounds.length || lives <= 0;

  const shuffledMatches = useMemo(() => {
    if (!activeRound?.pairs) return [];
    return deterministicShuffle(
      activeRound.pairs.map((p) => p.match),
      roundIdx + 2
    );
  }, [activeRound, roundIdx]);

  useEffect(() => {
    if (!activeRound) return;
    setRoundResult(null);
    setSelectedChoice(null);
    setSelectedTerm(null);
    setPairMatches({});
    setSecondsLeft(30);

    if (activeRound.mechanic === 'sequence_order' && activeRound.itemsToOrder) {
      const shuffled = deterministicShuffle(activeRound.itemsToOrder, roundIdx + 3);
      // Ensure not already identical if >= 2 items
      if (
        shuffled.length >= 2 &&
        shuffled.every((v, i) => v === activeRound.itemsToOrder?.[i])
      ) {
        [shuffled[0], shuffled[1]] = [shuffled[1], shuffled[0]];
      }
      setOrderedItems(shuffled);
    } else {
      setOrderedItems([]);
    }
  }, [activeRound, roundIdx]);

  useEffect(() => {
    if (!timedMode || roundResult || isFinished) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [timedMode, roundResult, isFinished]);

  // Handle time expiration
  useEffect(() => {
    if (timedMode && secondsLeft === 0 && !roundResult && activeRound) {
      commitOutcome(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft, timedMode]);

  const commitOutcome = (correct: boolean) => {
    if (!activeRound || roundResult) return;
    const nextStreak = correct ? streak + 1 : 0;
    const multiplier = nextStreak >= 3 ? 2 : nextStreak === 2 ? 1.5 : 1;
    const earned = correct ? Math.round(activeRound.points * multiplier) : 0;

    setStreak(nextStreak);
    if (correct) {
      setScore((s) => s + earned);
    } else {
      setLives((l) => Math.max(0, l - 1));
    }

    setRoundResult({ correct, pointsEarned: earned });
    setOutcomes((prev) => [
      ...prev,
      {
        roundId: activeRound.id,
        correct,
        pointsEarned: earned,
        reveal: activeRound.learningReveal,
        prompt: activeRound.prompt,
      },
    ]);
  };

  const resetGame = () => {
    setRoundIdx(0);
    setScore(0);
    setStreak(0);
    setLives(3);
    setOutcomes([]);
    setRoundResult(null);
  };

  const moveItem = (index: number, dir: -1 | 1) => {
    if (roundResult) return;
    const target = index + dir;
    if (target < 0 || target >= orderedItems.length) return;
    const copy = [...orderedItems];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    setOrderedItems(copy);
  };

  if (rounds.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-sm text-slate-600">
        No game rounds were generated for this source.
      </div>
    );
  }

  if (isFinished) {
    const correctCount = outcomes.filter((o) => o.correct).length;
    const accuracy =
      outcomes.length > 0 ? Math.round((correctCount / outcomes.length) * 100) : 0;

    return (
      <div className="max-w-3xl mx-auto bg-white border border-slate-200 rounded-xl p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div>
            <div className="text-xs text-slate-500">
              Run Complete <span aria-hidden="true">·</span> {data.gameTitle}
            </div>
            <h2 className="font-display text-2xl font-semibold text-slate-900 mt-1">
              {lives > 0 ? 'Challenge Complete' : 'Out of Shields — Review & Retry'}
            </h2>
          </div>
          <button
            type="button"
            onClick={resetGame}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-sky-600 rounded-lg hover:bg-sky-700 transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Play Again</span>
          </button>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
            <div className="text-xs text-slate-500">Final Score</div>
            <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-1">
              {score}
            </div>
          </div>
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
            <div className="text-xs text-slate-500">Accuracy</div>
            <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-1">
              {accuracy}%
            </div>
          </div>
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
            <div className="text-xs text-slate-500">Rounds Cleared</div>
            <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums mt-1">
              {correctCount}/{outcomes.length}
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Concept Debrief
          </h3>
          {outcomes.map((o, idx) => (
            <div
              key={o.roundId + idx}
              className="p-4 rounded-lg border border-slate-200 bg-white space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-mono text-slate-500 tabular-nums">
                  Round 0{idx + 1}
                </span>
                <span
                  className={`inline-flex items-center gap-1 font-semibold ${
                    o.correct ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {o.correct ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Solved (+{o.pointsEarned})</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Missed</span>
                    </>
                  )}
                </span>
              </div>
              <p className="text-sm font-medium text-slate-900">{o.prompt}</p>
              <p className="text-xs text-slate-600 leading-relaxed">{o.reveal}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Game HUD */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs text-slate-500">
            Game-Based Learning <span aria-hidden="true">·</span> {activeRound.difficulty} Round
          </div>
          <h2 className="font-display text-xl font-semibold text-slate-900 mt-0.5">
            {data.gameTitle}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-5">
          <div className="flex items-center gap-1.5 text-sm">
            <Trophy className="w-4 h-4 text-sky-600" />
            <span className="font-mono font-semibold text-slate-900 tabular-nums">{score}</span>
            {streak >= 2 && (
              <span className="font-mono text-xs text-amber-700 tabular-nums">
                ({streak}x streak)
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 text-sm" aria-label={`${lives} shields left`}>
            <Heart className="w-4 h-4 text-red-600" />
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {lives}/3
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              setTimedMode((t) => !t);
              setSecondsLeft(30);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              timedMode
                ? 'border-sky-600 bg-sky-50 text-sky-800'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>
              {timedMode ? (
                <span className="font-mono tabular-nums">{secondsLeft}s</span>
              ) : (
                'Timer Off'
              )}
            </span>
          </button>
        </div>
      </div>

      {/* Round Progress Bar */}
      <div className="flex items-center gap-2">
        {rounds.map((r, idx) => (
          <div
            key={r.id}
            className={`h-1.5 flex-1 rounded-full transition-colors ${
              idx < roundIdx
                ? outcomes[idx]?.correct
                  ? 'bg-emerald-500'
                  : 'bg-red-400'
                : idx === roundIdx
                  ? 'bg-sky-600'
                  : 'bg-slate-200'
            }`}
          />
        ))}
      </div>

      {/* Active Round Stage */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            Round <span className="font-mono tabular-nums">{roundIdx + 1}</span> of{' '}
            <span className="font-mono tabular-nums">{rounds.length}</span>{' '}
            <span aria-hidden="true">·</span>{' '}
            {activeRound.mechanic === 'scenario_decision'
              ? 'Scenario Decision'
              : activeRound.mechanic === 'sequence_order'
                ? 'Sequence Builder'
                : 'Concept Linker'}
          </span>
          <span className="font-mono tabular-nums">+{activeRound.points} pts</span>
        </div>

        <h3 className="font-display text-lg font-semibold text-slate-900 leading-snug">
          {activeRound.prompt}
        </h3>

        {/* Mechanic A: Scenario Decision */}
        {activeRound.mechanic === 'scenario_decision' && activeRound.options && (
          <div className="space-y-2.5">
            {activeRound.options.map((opt, idx) => {
              const isSelected = selectedChoice === idx;
              const isCorrect = idx === activeRound.correctIndex;
              let cls =
                'border-slate-200 bg-white text-slate-800 hover:border-sky-400 hover:bg-sky-50/40';
              if (roundResult) {
                if (isCorrect) cls = 'border-emerald-500 bg-emerald-50 text-emerald-950';
                else if (isSelected) cls = 'border-red-400 bg-red-50 text-red-950';
                else cls = 'border-slate-200 bg-slate-50 text-slate-500';
              }
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={Boolean(roundResult)}
                  onClick={() => {
                    setSelectedChoice(idx);
                    commitOutcome(idx === activeRound.correctIndex);
                  }}
                  className={`w-full text-left px-4 py-3.5 rounded-lg border text-sm transition-colors flex items-center justify-between gap-3 ${cls}`}
                >
                  <span>{opt}</span>
                  {roundResult && isCorrect && (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  )}
                  {roundResult && isSelected && !isCorrect && (
                    <XCircle className="w-4 h-4 text-red-600 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Mechanic B: Sequence Builder */}
        {activeRound.mechanic === 'sequence_order' && (
          <div className="space-y-4">
            <p className="text-xs text-slate-500">
              Arrange the steps from first (top) to last (bottom), then lock in your sequence.
            </p>
            <div className="space-y-2">
              {orderedItems.map((item, idx) => {
                const expectedIndex = activeRound.itemsToOrder?.indexOf(item);
                const matchesCorrectSlot = roundResult && expectedIndex === idx;
                return (
                  <div
                    key={item}
                    className={`p-3.5 rounded-lg border flex items-center justify-between gap-3 ${
                      roundResult
                        ? matchesCorrectSlot
                          ? 'border-emerald-500 bg-emerald-50/70'
                          : 'border-red-300 bg-red-50/60'
                        : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono text-xs font-semibold text-slate-500 tabular-nums shrink-0">
                        0{idx + 1}
                      </span>
                      <span className="text-sm text-slate-900">{item}</span>
                    </div>
                    {!roundResult && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => moveItem(idx, -1)}
                          disabled={idx === 0}
                          aria-label="Move item up"
                          className="p-1.5 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveItem(idx, 1)}
                          disabled={idx === orderedItems.length - 1}
                          aria-label="Move item down"
                          className="p-1.5 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {!roundResult && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    const isExact = orderedItems.every(
                      (val, idx) => val === activeRound.itemsToOrder?.[idx]
                    );
                    commitOutcome(isExact);
                  }}
                  className="px-4 py-2 text-sm font-medium text-white bg-sky-600 rounded-lg hover:bg-sky-700 transition-colors"
                >
                  Lock In Sequence
                </button>
              </div>
            )}
          </div>
        )}

        {/* Mechanic C: Concept Pair */}
        {activeRound.mechanic === 'concept_pair' && activeRound.pairs && (
          <div className="space-y-4">
            <p className="text-xs text-slate-500">
              Select a concept on the left, then click its matching definition or effect on the right.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                {activeRound.pairs.map((pair, idx) => {
                  const isActive = selectedTerm === pair.term;
                  const pairedMatch = pairMatches[pair.term];
                  const isCorrect = roundResult && pairedMatch === pair.match;
                  return (
                    <button
                      key={pair.term}
                      type="button"
                      disabled={Boolean(roundResult)}
                      onClick={() => {
                        if (pairedMatch && !isActive) {
                          const next = { ...pairMatches };
                          delete next[pair.term];
                          setPairMatches(next);
                        }
                        setSelectedTerm(isActive ? null : pair.term);
                      }}
                      className={`w-full text-left p-3.5 rounded-lg border text-sm transition-colors flex items-center justify-between gap-2 ${
                        roundResult
                          ? isCorrect
                            ? 'border-emerald-500 bg-emerald-50'
                            : 'border-red-300 bg-red-50'
                          : isActive
                            ? 'border-sky-600 bg-sky-50'
                            : pairedMatch
                              ? 'border-slate-400 bg-slate-50'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <span className="font-medium text-slate-900">
                        <span className="font-mono text-xs text-slate-400 mr-2 tabular-nums">
                          {idx + 1}.
                        </span>
                        {pair.term}
                      </span>
                      {pairedMatch && (
                        <span className="text-xs text-sky-700 font-medium shrink-0">
                          Linked
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-2">
                {shuffledMatches.map((matchText) => {
                  const linkedTerm = Object.keys(pairMatches).find(
                    (k) => pairMatches[k] === matchText
                  );
                  const linkedIndex = linkedTerm
                    ? activeRound.pairs!.findIndex((p) => p.term === linkedTerm) + 1
                    : null;

                  return (
                    <button
                      key={matchText}
                      type="button"
                      disabled={Boolean(roundResult) || !selectedTerm}
                      onClick={() => {
                        if (!selectedTerm) return;
                        const cleaned: Record<string, string> = {};
                        for (const [k, v] of Object.entries(pairMatches)) {
                          if (v !== matchText) cleaned[k] = v;
                        }
                        cleaned[selectedTerm] = matchText;
                        setPairMatches(cleaned);
                        setSelectedTerm(null);
                      }}
                      className={`w-full text-left p-3.5 rounded-lg border text-sm transition-colors flex items-center justify-between gap-2 ${
                        linkedTerm
                          ? 'border-sky-400 bg-sky-50/60 text-slate-900'
                          : selectedTerm
                            ? 'border-slate-300 bg-white hover:border-sky-500 text-slate-800'
                            : 'border-slate-200 bg-slate-50 text-slate-700'
                      }`}
                    >
                      <span>{matchText}</span>
                      {linkedIndex !== null && (
                        <span className="font-mono text-xs font-semibold text-sky-700 tabular-nums shrink-0">
                          #{linkedIndex}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {!roundResult && (
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={Object.keys(pairMatches).length < activeRound.pairs.length}
                  onClick={() => {
                    const allCorrect = activeRound.pairs!.every(
                      (p) => pairMatches[p.term] === p.match
                    );
                    commitOutcome(allCorrect);
                  }}
                  className="px-4 py-2 text-sm font-medium text-white bg-sky-600 rounded-lg hover:bg-sky-700 disabled:bg-slate-300 transition-colors"
                >
                  Check All Pairs
                </button>
              </div>
            )}
          </div>
        )}

        {/* Round Result & Learning Reveal */}
        {roundResult && (
          <div
            className={`p-4 rounded-lg border space-y-3 ${
              roundResult.correct
                ? 'border-emerald-200 bg-emerald-50/70'
                : 'border-red-200 bg-red-50/70'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                {roundResult.correct ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Correct! +{roundResult.pointsEarned} points</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4 text-red-600" />
                    <span>Not quite — shield lost</span>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => setRoundIdx((i) => i + 1)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <span>{roundIdx < rounds.length - 1 ? 'Next Round' : 'Finish Run'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-sm text-slate-800 leading-relaxed">
              {activeRound.learningReveal}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
