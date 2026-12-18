export type LearningMode =
  | 'coaching'
  | 'tutoring'
  | 'experiential'
  | 'game'
  | 'story';

export type SourceInputType = 'topic' | 'text' | 'url' | 'file';

export interface CoreConcept {
  name: string;
  oneLiner: string;
}

export interface SourceBrief {
  id: string;
  title: string;
  domain: string;
  summary: string;
  coreConcepts: CoreConcept[];
  keyTakeaways: string[];
  sourceExcerpt: string;
  sourceUrl?: string;
  inputType: SourceInputType;
  createdAt: number;
}

/* Mode 1: Coaching (Do & Learn) */
export interface CoachingDrill {
  id: string;
  stepNumber: number;
  title: string;
  scenario: string;
  taskPrompt: string;
  starterTemplate: string;
  scaffoldHints: string[];
  rubricCriteria: string[];
  modelSolution: string;
}

export interface CoachingData {
  coachPersona: string;
  goal: string;
  drills: CoachingDrill[];
}

export interface CoachingEvaluation {
  status: 'mastered' | 'close' | 'needs_revision';
  strengths: string[];
  gaps: string[];
  actionableFeedback: string;
  followUpChallenge: string;
}

/* Mode 2: Tutoring (Concept-Led) */
export interface TutorModule {
  id: string;
  order: number;
  conceptTitle: string;
  mentalModel: string;
  explanation: string;
  keyEquationOrRule: string;
  workedExample: {
    context: string;
    stepByStep: string[];
    takeaway: string;
  };
  checkQuestion: {
    prompt: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  };
}

export interface TutoringData {
  curriculumTitle: string;
  prerequisiteCheck: string;
  modules: TutorModule[];
}

export interface TutorMessage {
  role: 'learner' | 'tutor';
  text: string;
}

/* Mode 3: Experiential (Interactive Simulation) */
export interface SimParameter {
  id: 'p1' | 'p2' | 'p3' | 'p4';
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  effectDescription: string;
}

export interface SimNode {
  id: string;
  label: string;
  role: string;
  unit: string;
  x: number; // 10-90 normalized percentage
  y: number; // 15-85 normalized percentage
  baseValue: number;
  p1Weight: number;
  p2Weight: number;
  p3Weight: number;
  p4Weight: number;
}

export interface SimEdge {
  from: string;
  to: string;
  label: string;
  flowDriver: 'p1' | 'p2' | 'p3' | 'p4';
  inverse: boolean;
}

export interface SimMetric {
  id: string;
  label: string;
  unit: string;
  min: number;
  max: number;
  nominalLow: number;
  nominalHigh: number;
  baseValue: number;
  p1Weight: number;
  p2Weight: number;
  p3Weight: number;
  p4Weight: number;
  insightLow: string;
  insightNominal: string;
  insightHigh: string;
}

export interface SimPreset {
  name: string;
  description: string;
  p1: number;
  p2: number;
  p3: number;
  p4: number;
}

export interface SimulationData {
  systemTitle: string;
  systemSubtitle: string;
  equationLabel: string;
  parameters: SimParameter[];
  nodes: SimNode[];
  edges: SimEdge[];
  outputMetrics: SimMetric[];
  curveConfig: {
    title: string;
    xAxisLabel: string;
    yAxisLabel: string;
    xMin: number;
    xMax: number;
    yMin: number;
    yMax: number;
    curveType: 'sigmoid' | 'inverse' | 'bell' | 'linear_saturation' | 'exponential_decay';
    activeXParameterId: 'p1' | 'p2' | 'p3' | 'p4';
    shiftParameterId: 'p1' | 'p2' | 'p3' | 'p4';
  };
  presets: SimPreset[];
}

/* Mode 4: Game-Based Learning */
export interface GameRound {
  id: string;
  roundNumber: number;
  mechanic: 'scenario_decision' | 'sequence_order' | 'concept_pair';
  difficulty: 'Warmup' | 'Core' | 'Boss';
  prompt: string;
  points: number;
  options?: string[];
  correctIndex?: number;
  itemsToOrder?: string[]; // Correct order is stored; UI shuffles deterministically
  pairs?: Array<{ term: string; match: string }>;
  learningReveal: string;
}

export interface GameData {
  gameTitle: string;
  premise: string;
  rounds: GameRound[];
}

/* Mode 5: ELI5 Story (Immersive Narrative Adventure) */
export interface StoryChoice {
  id: string;
  label: string;
  outcomeNarrative: string;
  conceptLesson: string;
  isOptimalPath: boolean;
  nextChapterId: string;
}

export interface StoryChapter {
  id: string;
  chapterNumber: number;
  title: string;
  sceneMood: 'curiosity' | 'tension' | 'discovery' | 'breakthrough' | 'triumph';
  visualMetaphorCue: string;
  narrative: string;
  conceptBridge: {
    storyElement: string;
    realConcept: string;
    ahaInsight: string;
  };
  choices: StoryChoice[];
}

export interface StoryData {
  storyTitle: string;
  worldSetting: string;
  protagonist: string;
  openingHook: string;
  chapters: StoryChapter[];
  epilogueLesson: string;
}

export interface ModePayloadMap {
  coaching?: CoachingData;
  tutoring?: TutoringData;
  experiential?: SimulationData;
  game?: GameData;
  story?: StoryData;
}

export interface SavedWorkspace {
  brief: SourceBrief;
  modes: ModePayloadMap;
  lastMode: LearningMode;
  updatedAt: number;
}
