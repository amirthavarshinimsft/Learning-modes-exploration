import type {
  CoachingData,
  CoachingDrill,
  CoachingEvaluation,
  GameData,
  LearningMode,
  SimulationData,
  SourceBrief,
  SourceInputType,
  StoryData,
  TutoringData,
  TutorMessage,
} from '../types/learning';

export interface SynthesizePayload {
  inputType: SourceInputType;
  topic?: string;
  rawText?: string;
  url?: string;
  fileName?: string;
  fileMimeType?: string;
  fileBase64?: string;
}

async function handleJsonResponse<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function synthesizeSource(payload: SynthesizePayload): Promise<SourceBrief> {
  const res = await fetch('/api/studio/synthesize', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await handleJsonResponse<{ brief: SourceBrief }>(res);
  return data.brief;
}

export type ModePayloadByKey = {
  coaching: CoachingData;
  tutoring: TutoringData;
  experiential: SimulationData;
  game: GameData;
  story: StoryData;
};

export async function generateModeExperience<M extends LearningMode>(
  mode: M,
  brief: SourceBrief
): Promise<ModePayloadByKey[M]> {
  const res = await fetch('/api/studio/generate-mode', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode, brief }),
  });
  const result = await handleJsonResponse<{ mode: M; data: ModePayloadByKey[M] }>(res);
  return result.data;
}

export async function evaluateCoachingAttempt(
  briefTitle: string,
  drill: CoachingDrill,
  attempt: string
): Promise<CoachingEvaluation> {
  const res = await fetch('/api/studio/coach-feedback', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ briefTitle, drill, attempt }),
  });
  const result = await handleJsonResponse<{ evaluation: CoachingEvaluation }>(res);
  return result.evaluation;
}

export async function askTutorQuestion(params: {
  brief: SourceBrief;
  moduleTitle: string;
  mentalModel: string;
  explanation: string;
  question: string;
  history: TutorMessage[];
}): Promise<string> {
  const res = await fetch('/api/studio/tutor-ask', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const result = await handleJsonResponse<{ reply: string }>(res);
  return result.reply;
}
