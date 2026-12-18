import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { GoogleGenAI } from '@google/genai';

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '15mb' }));

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function runWithRetry<T>(fn: () => Promise<T>, retries = 1): Promise<T> {
  try {
    return await fn();
  } catch (err: unknown) {
    const status = (err as { status?: number })?.status;
    if (retries > 0 && (status === 429 || status === 503 || status === 500 || !status)) {
      await new Promise((r) => setTimeout(r, 900));
      return runWithRetry(fn, retries - 1);
    }
    throw err;
  }
}

function parseJsonSafe<T>(raw: string | undefined, fallbackLabel: string): T {
  if (!raw) {
    throw new Error(`Model returned an empty response for ${fallbackLabel}.`);
  }
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    throw new Error(`Unable to parse structured learning payload for ${fallbackLabel}.`);
  }
}

function formatApiError(err: unknown): { status: number; message: string } {
  const anyErr = err as { status?: number; message?: string };
  const message = anyErr?.message || 'Unexpected error communicating with Gemini API.';
  if (message.includes('API_KEY_INVALID') || anyErr?.status === 403 || anyErr?.status === 401) {
    return {
      status: 403,
      message: 'Gemini API key is invalid or unauthorized. Please check Settings > Secrets.',
    };
  }
  if (anyErr?.status === 429 || message.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'Rate limit reached on the Gemini API. Please wait a moment and try again.',
    };
  }
  return {
    status: anyErr?.status && anyErr.status >= 400 && anyErr.status < 600 ? anyErr.status : 500,
    message,
  };
}

const BRIEF_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'Crisp editorial title for the learning studio.' },
    domain: { type: 'string', description: 'Subject domain, e.g. Biochemistry, Macroeconomics.' },
    summary: { type: 'string', description: '2-3 clear sentences summarizing the core material.' },
    coreConcepts: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          oneLiner: { type: 'string' },
        },
        required: ['name', 'oneLiner'],
      },
    },
    keyTakeaways: {
      type: 'array',
      items: { type: 'string' },
    },
    sourceExcerpt: {
      type: 'string',
      description: 'Dense 250-word factual synthesis of the topic/source to anchor downstream modes.',
    },
  },
  required: ['title', 'domain', 'summary', 'coreConcepts', 'keyTakeaways', 'sourceExcerpt'],
};

const MODE_SCHEMAS: Record<string, object> = {
  coaching: {
    type: 'object',
    properties: {
      coachPersona: { type: 'string' },
      goal: { type: 'string' },
      drills: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            stepNumber: { type: 'integer' },
            title: { type: 'string' },
            scenario: { type: 'string' },
            taskPrompt: { type: 'string' },
            starterTemplate: { type: 'string' },
            scaffoldHints: { type: 'array', items: { type: 'string' } },
            rubricCriteria: { type: 'array', items: { type: 'string' } },
            modelSolution: { type: 'string' },
          },
          required: [
            'id',
            'stepNumber',
            'title',
            'scenario',
            'taskPrompt',
            'starterTemplate',
            'scaffoldHints',
            'rubricCriteria',
            'modelSolution',
          ],
        },
      },
    },
    required: ['coachPersona', 'goal', 'drills'],
  },
  tutoring: {
    type: 'object',
    properties: {
      curriculumTitle: { type: 'string' },
      prerequisiteCheck: { type: 'string' },
      modules: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            order: { type: 'integer' },
            conceptTitle: { type: 'string' },
            mentalModel: { type: 'string' },
            explanation: { type: 'string' },
            keyEquationOrRule: { type: 'string' },
            workedExample: {
              type: 'object',
              properties: {
                context: { type: 'string' },
                stepByStep: { type: 'array', items: { type: 'string' } },
                takeaway: { type: 'string' },
              },
              required: ['context', 'stepByStep', 'takeaway'],
            },
            checkQuestion: {
              type: 'object',
              properties: {
                prompt: { type: 'string' },
                options: { type: 'array', items: { type: 'string' } },
                correctIndex: { type: 'integer' },
                explanation: { type: 'string' },
              },
              required: ['prompt', 'options', 'correctIndex', 'explanation'],
            },
          },
          required: [
            'id',
            'order',
            'conceptTitle',
            'mentalModel',
            'explanation',
            'keyEquationOrRule',
            'workedExample',
            'checkQuestion',
          ],
        },
      },
    },
    required: ['curriculumTitle', 'prerequisiteCheck', 'modules'],
  },
  experiential: {
    type: 'object',
    properties: {
      systemTitle: { type: 'string' },
      systemSubtitle: { type: 'string' },
      equationLabel: { type: 'string' },
      parameters: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string', enum: ['p1', 'p2', 'p3', 'p4'] },
            label: { type: 'string' },
            unit: { type: 'string' },
            min: { type: 'number' },
            max: { type: 'number' },
            step: { type: 'number' },
            defaultValue: { type: 'number' },
            effectDescription: { type: 'string' },
          },
          required: [
            'id',
            'label',
            'unit',
            'min',
            'max',
            'step',
            'defaultValue',
            'effectDescription',
          ],
        },
      },
      nodes: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            label: { type: 'string' },
            role: { type: 'string' },
            unit: { type: 'string' },
            x: { type: 'number' },
            y: { type: 'number' },
            baseValue: { type: 'number' },
            p1Weight: { type: 'number' },
            p2Weight: { type: 'number' },
            p3Weight: { type: 'number' },
            p4Weight: { type: 'number' },
          },
          required: [
            'id',
            'label',
            'role',
            'unit',
            'x',
            'y',
            'baseValue',
            'p1Weight',
            'p2Weight',
            'p3Weight',
            'p4Weight',
          ],
        },
      },
      edges: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            from: { type: 'string' },
            to: { type: 'string' },
            label: { type: 'string' },
            flowDriver: { type: 'string', enum: ['p1', 'p2', 'p3', 'p4'] },
            inverse: { type: 'boolean' },
          },
          required: ['from', 'to', 'label', 'flowDriver', 'inverse'],
        },
      },
      outputMetrics: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            label: { type: 'string' },
            unit: { type: 'string' },
            min: { type: 'number' },
            max: { type: 'number' },
            nominalLow: { type: 'number' },
            nominalHigh: { type: 'number' },
            baseValue: { type: 'number' },
            p1Weight: { type: 'number' },
            p2Weight: { type: 'number' },
            p3Weight: { type: 'number' },
            p4Weight: { type: 'number' },
            insightLow: { type: 'string' },
            insightNominal: { type: 'string' },
            insightHigh: { type: 'string' },
          },
          required: [
            'id',
            'label',
            'unit',
            'min',
            'max',
            'nominalLow',
            'nominalHigh',
            'baseValue',
            'p1Weight',
            'p2Weight',
            'p3Weight',
            'p4Weight',
            'insightLow',
            'insightNominal',
            'insightHigh',
          ],
        },
      },
      curveConfig: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          xAxisLabel: { type: 'string' },
          yAxisLabel: { type: 'string' },
          xMin: { type: 'number' },
          xMax: { type: 'number' },
          yMin: { type: 'number' },
          yMax: { type: 'number' },
          curveType: {
            type: 'string',
            enum: ['sigmoid', 'inverse', 'bell', 'linear_saturation', 'exponential_decay'],
          },
          activeXParameterId: { type: 'string', enum: ['p1', 'p2', 'p3', 'p4'] },
          shiftParameterId: { type: 'string', enum: ['p1', 'p2', 'p3', 'p4'] },
        },
        required: [
          'title',
          'xAxisLabel',
          'yAxisLabel',
          'xMin',
          'xMax',
          'yMin',
          'yMax',
          'curveType',
          'activeXParameterId',
          'shiftParameterId',
        ],
      },
      presets: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            description: { type: 'string' },
            p1: { type: 'number' },
            p2: { type: 'number' },
            p3: { type: 'number' },
            p4: { type: 'number' },
          },
          required: ['name', 'description', 'p1', 'p2', 'p3', 'p4'],
        },
      },
    },
    required: [
      'systemTitle',
      'systemSubtitle',
      'equationLabel',
      'parameters',
      'nodes',
      'edges',
      'outputMetrics',
      'curveConfig',
      'presets',
    ],
  },
  game: {
    type: 'object',
    properties: {
      gameTitle: { type: 'string' },
      premise: { type: 'string' },
      rounds: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            roundNumber: { type: 'integer' },
            mechanic: {
              type: 'string',
              enum: ['scenario_decision', 'sequence_order', 'concept_pair'],
            },
            difficulty: { type: 'string', enum: ['Warmup', 'Core', 'Boss'] },
            prompt: { type: 'string' },
            points: { type: 'integer' },
            options: { type: 'array', items: { type: 'string' } },
            correctIndex: { type: 'integer' },
            itemsToOrder: { type: 'array', items: { type: 'string' } },
            pairs: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  term: { type: 'string' },
                  match: { type: 'string' },
                },
                required: ['term', 'match'],
              },
            },
            learningReveal: { type: 'string' },
          },
          required: ['id', 'roundNumber', 'mechanic', 'difficulty', 'prompt', 'points', 'learningReveal'],
        },
      },
    },
    required: ['gameTitle', 'premise', 'rounds'],
  },
  story: {
    type: 'object',
    properties: {
      storyTitle: { type: 'string' },
      worldSetting: { type: 'string' },
      protagonist: { type: 'string' },
      openingHook: { type: 'string' },
      chapters: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            chapterNumber: { type: 'integer' },
            title: { type: 'string' },
            sceneMood: {
              type: 'string',
              enum: ['curiosity', 'tension', 'discovery', 'breakthrough', 'triumph'],
            },
            visualMetaphorCue: { type: 'string' },
            narrative: { type: 'string' },
            conceptBridge: {
              type: 'object',
              properties: {
                storyElement: { type: 'string' },
                realConcept: { type: 'string' },
                ahaInsight: { type: 'string' },
              },
              required: ['storyElement', 'realConcept', 'ahaInsight'],
            },
            choices: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  label: { type: 'string' },
                  outcomeNarrative: { type: 'string' },
                  conceptLesson: { type: 'string' },
                  isOptimalPath: { type: 'boolean' },
                  nextChapterId: { type: 'string' },
                },
                required: [
                  'id',
                  'label',
                  'outcomeNarrative',
                  'conceptLesson',
                  'isOptimalPath',
                  'nextChapterId',
                ],
              },
            },
          },
          required: [
            'id',
            'chapterNumber',
            'title',
            'sceneMood',
            'visualMetaphorCue',
            'narrative',
            'conceptBridge',
            'choices',
          ],
        },
      },
      epilogueLesson: { type: 'string' },
    },
    required: [
      'storyTitle',
      'worldSetting',
      'protagonist',
      'openingHook',
      'chapters',
      'epilogueLesson',
    ],
  },
};

function buildModePrompt(mode: string, brief: Record<string, unknown>): string {
  const contextBlock = `
SOURCE BRIEF:
Title: ${brief.title}
Domain: ${brief.domain}
Summary: ${brief.summary}
Core Concepts: ${JSON.stringify(brief.coreConcepts)}
Key Takeaways: ${JSON.stringify(brief.keyTakeaways)}
Factual Excerpt: ${brief.sourceExcerpt}
`;

  switch (mode) {
    case 'coaching':
      return `${contextBlock}
Design a "Coaching (Do & Learn)" experiential studio with 4 progressive hands-on practice drills.
Each drill must place the learner in a realistic action scenario where they apply the source concepts directly (drafting a diagnosis, writing a strategy, solving a trade-off, debugging a misconception, or designing a plan).
Include helpful starterTemplate (short scaffold), 2 progressive scaffoldHints, 3 clear rubricCriteria, and a rigorous modelSolution.
Keep prose concise, practical, and action-oriented.`;

    case 'tutoring':
      return `${contextBlock}
Design a "Tutoring (Concept-Led)" curriculum with 4 progressive concept modules that build from foundational intuition to mastery.
For each module:
- mentalModel: 1 vivid sentence giving the overarching intuition.
- explanation: 2 short, crystal-clear paragraphs teaching the concept before mechanics.
- keyEquationOrRule: A crisp formal rule, principle, or formula in plain notation.
- workedExample: A concrete context, 3-4 clear stepByStep walkthrough steps, and a 1-sentence takeaway.
- checkQuestion: A meaningful conceptual check (NOT rote trivia) with 4 options, valid 0-based correctIndex, and a crisp explanation.`;

    case 'experiential':
      return `${contextBlock}
Design an "Experiential Simulation" mathematical & visual system model representing how this topic behaves dynamically!
Strict numerical & topology rules:
1. Create exactly 4 controllable parameters with ids "p1", "p2", "p3", "p4", realistic min/max/step/defaultValue, and explicit units (e.g. "mmHg", "%", "ms", "$", "°C").
2. Create 4 or 5 interconnected nodes positioned cleanly on a 0-100 coordinate grid (keep x between 14 and 86, y between 20 and 80, well spaced horizontally left-to-right so edges flow cleanly without overlapping). Give each node a baseValue and weights (p1Weight..p4Weight are multipliers applied to normalized parameter deviation (val - default) / (max - min), so reasonable weights are between -40 and +40).
3. Create 4 to 6 directed edges connecting valid node ids from your nodes array (e.g. node 1 -> node 2 -> node 3 -> node 4), each with a short flow label, flowDriver ("p1"-"p4"), and inverse boolean.
4. Create exactly 3 outputMetrics with realistic min/max, nominalLow < nominalHigh inside [min, max], baseValue near the midpoint of [nominalLow, nominalHigh], and weights (-50 to +50 per normalized parameter shift) so moving sliders smoothly shifts metrics between Low, Nominal, and High states!
5. Configure curveConfig: pick activeXParameterId (X axis) and shiftParameterId (curve shifter, different from activeXParameterId), realistic axis bounds matching those parameters/metrics, and appropriate curveType.
6. Create 3 distinct presets ("Equilibrium / Baseline", "Stress / High Load", "Edge Case / Breakdown") with exact p1, p2, p3, p4 numbers inside each parameter's [min, max].`;

    case 'game':
      return `${contextBlock}
Turn this source material into a 7-round interactive learning game ("Game-Based Learning") where every round teaches a core mechanism through play.
Mix the 3 mechanics across the 7 rounds:
- Round 1 & 2: 'scenario_decision' (Warmup, 100 pts) — populate options (4 choices) and correctIndex (0-3).
- Round 3: 'concept_pair' (Core, 150 pts) — populate pairs (3 or 4 {term, match} objects with concise labels).
- Round 4: 'sequence_order' (Core, 150 pts) — populate itemsToOrder (4 short steps in the exact CORRECT chronological or causal order).
- Round 5: 'scenario_decision' (Core, 150 pts) — populate options (4 choices) and correctIndex.
- Round 6: 'concept_pair' (Boss, 200 pts) — populate pairs (4 {term, match} objects).
- Round 7: 'sequence_order' (Boss, 250 pts) — populate itemsToOrder (4 short steps in the exact CORRECT order).
Make sure every round has a sharp 1-2 sentence learningReveal explaining the principle.`;

    case 'story':
      return `${contextBlock}
Create an "ELI5 / ELIAF Immersive Narrative Adventure" ("storyTitle", "worldSetting", "protagonist", "openingHook", 5 interconnected chapters with ids "ch1", "ch2", "ch3", "ch4", "ch5", and "epilogueLesson").
How ELI5 Story works:
- Translate the complex concepts from the source into a warm, vivid, everyday-understandable story world (a clever analogy where a curious 5-year-old can grasp the dynamics intuitively, yet every metaphor maps accurately to the real mechanism!).
- Each chapter must have 2-3 short, engaging paragraphs of narrative, a clear conceptBridge ({storyElement, realConcept, ahaInsight}), and 2 meaningful choices.
- For chapters ch1..ch4, choices should set nextChapterId to the next chapter ("ch2", "ch3", "ch4", "ch5"). For ch5, choices should set nextChapterId to "end".
- Each choice has outcomeNarrative (what happens right away in the story) and conceptLesson (what that reveals about the real-world concept).`;

    default:
      throw new Error(`Unsupported learning mode: ${mode}`);
  }
}

app.post('/api/studio/synthesize', async (req: Request, res: Response) => {
  try {
    const { inputType, topic, rawText, url, fileName, fileMimeType, fileBase64 } = req.body as {
      inputType: 'topic' | 'text' | 'url' | 'file';
      topic?: string;
      rawText?: string;
      url?: string;
      fileName?: string;
      fileMimeType?: string;
      fileBase64?: string;
    };

    const ai = getGeminiClient();
    let groundedNotes = '';

    if (inputType === 'url' && url?.trim()) {
      const cleanUrl = url.trim();
      const urlExtraction = await runWithRetry(() =>
        ai.interactions.create({
          model: 'gemini-4-hydrogen',
          input: `Read and extract the key concepts, mechanics, facts, relationships, and examples from this URL: ${cleanUrl}`,
          tools: [{ type: 'url_context' }],
          store: false,
        })
      );
      groundedNotes = urlExtraction.output_text || '';
      if (!groundedNotes) {
        throw new Error('Could not extract readable content from that URL. Try pasting the text instead.');
      }
    }

    const synthesisInstruction =
      'You are an expert curriculum architect and experiential learning designer. Synthesize any provided topic, URL content, text, or document into a crisp, accurate SourceBrief JSON object.';

    let interactionInput: unknown;

    if (inputType === 'file' && fileBase64 && fileMimeType) {
      const blockType = fileMimeType.startsWith('image/') ? 'image' : 'document';
      interactionInput = [
        {
          type: blockType,
          mime_type: fileMimeType,
          data: fileBase64,
        },
        {
          type: 'text',
          text: `Analyze the attached file (${fileName || 'uploaded source'}) and build a complete SourceBrief JSON object capturing its core concepts, key takeaways, and a dense 250-word factual synthesis in sourceExcerpt.`,
        },
      ];
    } else {
      const sourceBody =
        inputType === 'url'
          ? `URL: ${url}\n\nExtracted Content:\n${groundedNotes.slice(0, 18000)}`
          : inputType === 'text'
            ? `Provided Source Material:\n${(rawText || '').slice(0, 20000)}`
            : `Topic / Learning Subject:\n${(topic || '').trim()}`;

      if (!sourceBody.trim() || sourceBody.endsWith(':\n')) {
        res.status(400).json({ error: 'Please provide a topic, text, URL, or file to build from.' });
        return;
      }

      interactionInput = `${sourceBody}\n\nSynthesize this into a structured SourceBrief JSON object.`;
    }

    const briefInteraction = await runWithRetry(() =>
      ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: interactionInput as string,
        system_instruction: synthesisInstruction,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: BRIEF_SCHEMA,
        },
        store: false,
      })
    );

    const parsed = parseJsonSafe<Record<string, unknown>>(
      briefInteraction.output_text,
      'SourceBrief'
    );

    res.json({
      brief: {
        id: `studio_${Date.now()}`,
        ...parsed,
        sourceUrl: inputType === 'url' ? url?.trim() : undefined,
        inputType,
        createdAt: Date.now(),
      },
    });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/studio/generate-mode', async (req: Request, res: Response) => {
  try {
    const { mode, brief } = req.body as {
      mode: string;
      brief: Record<string, unknown>;
    };

    if (!mode || !MODE_SCHEMAS[mode] || !brief) {
      res.status(400).json({ error: 'Valid learning mode and source brief are required.' });
      return;
    }

    const ai = getGeminiClient();
    const prompt = buildModePrompt(mode, brief);

    const interaction = await runWithRetry(() =>
      ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: prompt,
        system_instruction:
          'You are an interactive instructional designer. Return valid JSON strictly matching the requested schema with rich, accurate, domain-authentic educational content.',
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: MODE_SCHEMAS[mode],
        },
        store: false,
      })
    );

    const payload = parseJsonSafe(interaction.output_text, mode);
    res.json({ mode, data: payload });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/studio/coach-feedback', async (req: Request, res: Response) => {
  try {
    const { briefTitle, drill, attempt } = req.body as {
      briefTitle: string;
      drill: {
        title: string;
        scenario: string;
        taskPrompt: string;
        rubricCriteria: string[];
        modelSolution: string;
      };
      attempt: string;
    };

    if (!attempt?.trim()) {
      res.status(400).json({ error: 'Please write your attempt before requesting coaching feedback.' });
      return;
    }

    const ai = getGeminiClient();

    const feedbackSchema = {
      type: 'object',
      properties: {
        status: { type: 'string', enum: ['mastered', 'close', 'needs_revision'] },
        strengths: { type: 'array', items: { type: 'string' } },
        gaps: { type: 'array', items: { type: 'string' } },
        actionableFeedback: { type: 'string' },
        followUpChallenge: { type: 'string' },
      },
      required: ['status', 'strengths', 'gaps', 'actionableFeedback', 'followUpChallenge'],
    };

    const interaction = await runWithRetry(() =>
      ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: `Topic: ${briefTitle}
Drill: ${drill.title}
Scenario: ${drill.scenario}
Task: ${drill.taskPrompt}
Rubric Criteria: ${JSON.stringify(drill.rubricCriteria)}
Reference Model Solution: ${drill.modelSolution}

Learner's Attempt:
${attempt}

Evaluate the learner's attempt constructively as an expert do-and-learn coach.`,
        system_instruction:
          'You are a supportive, incisive hands-on coach. Identify what the learner nailed, pinpoint exact conceptual gaps against the rubric, and give one concrete action to sharpen their solution.',
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: feedbackSchema,
        },
        store: false,
      })
    );

    const evaluation = parseJsonSafe(interaction.output_text, 'coaching evaluation');
    res.json({ evaluation });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/studio/tutor-ask', async (req: Request, res: Response) => {
  try {
    const { brief, moduleTitle, mentalModel, explanation, question, history } = req.body as {
      brief: { title: string; sourceExcerpt: string };
      moduleTitle: string;
      mentalModel: string;
      explanation: string;
      question: string;
      history?: Array<{ role: 'learner' | 'tutor'; text: string }>;
    };

    if (!question?.trim()) {
      res.status(400).json({ error: 'Please enter a question for the tutor.' });
      return;
    }

    const ai = getGeminiClient();
    const historyBlock = (history || [])
      .slice(-6)
      .map((m) => `${m.role === 'learner' ? 'Learner' : 'Tutor'}: ${m.text}`)
      .join('\n');

    const interaction = await runWithRetry(() =>
      ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: `Subject: ${brief.title}
Source Context: ${brief.sourceExcerpt}
Current Concept Module: ${moduleTitle}
Mental Model: ${mentalModel}
Module Explanation: ${explanation}

Recent Conversation:
${historyBlock || '(First question)'}

Learner asks: ${question}`,
        system_instruction:
          'You are a concept-led Socratic tutor. Answer clearly in 2-4 crisp sentences grounded in the mental model and source context, and end with a quick thought-provoking check or intuition cue. Never use markdown code-comment prefixes.',
        store: false,
      })
    );

    res.json({ reply: interaction.output_text || 'Let us revisit the core mental model together.' });
  } catch (err) {
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Atelier Learn server running at http://localhost:${PORT}`);
  });
}

startServer();
