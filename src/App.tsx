import { useEffect, useState } from 'react';
import { Header } from './components/Header';
import { SourceComposer } from './components/SourceComposer';
import { WorkspaceView } from './components/WorkspaceView';
import { SavedStudios } from './components/SavedStudios';
import {
  generateModeExperience,
  synthesizeSource,
  type SynthesizePayload,
} from './lib/api';
import type { LearningMode, SavedWorkspace } from './types/learning';

const STORAGE_KEY = 'atelier_learn_workspaces_v1';

function loadSavedWorkspaces(): SavedWorkspace[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [savedWorkspaces, setSavedWorkspaces] = useState<SavedWorkspace[]>(() =>
    loadSavedWorkspaces()
  );
  const [activeWorkspace, setActiveWorkspace] = useState<SavedWorkspace | null>(null);
  const [view, setView] = useState<'composer' | 'workspace' | 'saved'>('composer');

  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [loadingStage, setLoadingStage] = useState('');
  const [composerError, setComposerError] = useState<string | null>(null);

  const [loadingMode, setLoadingMode] = useState<LearningMode | null>(null);
  const [modeError, setModeError] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedWorkspaces.slice(0, 12)));
    } catch {
      // Ignore storage quota errors silently
    }
  }, [savedWorkspaces]);

  const upsertWorkspace = (ws: SavedWorkspace) => {
    setActiveWorkspace(ws);
    setSavedWorkspaces((prev) => {
      const others = prev.filter((item) => item.brief.id !== ws.brief.id);
      return [ws, ...others].slice(0, 12);
    });
  };

  const handleLaunch = async (payload: SynthesizePayload, initialMode: LearningMode) => {
    setIsSynthesizing(true);
    setComposerError(null);
    setModeError(null);
    setLoadingStage('Synthesizing source...');

    try {
      const brief = await synthesizeSource(payload);
      setLoadingStage('Building interactive experience...');
      const modeData = await generateModeExperience(initialMode, brief);

      const newWorkspace: SavedWorkspace = {
        brief,
        modes: { [initialMode]: modeData },
        lastMode: initialMode,
        updatedAt: Date.now(),
      };

      upsertWorkspace(newWorkspace);
      setView('workspace');
    } catch (err) {
      setComposerError(
        err instanceof Error ? err.message : 'Unable to build learning studio.'
      );
    } finally {
      setIsSynthesizing(false);
      setLoadingStage('');
    }
  };

  const loadModeIntoWorkspace = async (
    workspace: SavedWorkspace,
    mode: LearningMode,
    forceRegenerate = false
  ) => {
    setModeError(null);
    if (!forceRegenerate && workspace.modes[mode]) {
      upsertWorkspace({
        ...workspace,
        lastMode: mode,
        updatedAt: Date.now(),
      });
      return;
    }

    const updatedWithSelection: SavedWorkspace = {
      ...workspace,
      lastMode: mode,
      updatedAt: Date.now(),
    };
    setActiveWorkspace(updatedWithSelection);
    setLoadingMode(mode);

    try {
      const modeData = await generateModeExperience(mode, workspace.brief);
      const completed: SavedWorkspace = {
        ...updatedWithSelection,
        modes: { ...workspace.modes, [mode]: modeData },
        updatedAt: Date.now(),
      };
      upsertWorkspace(completed);
    } catch (err) {
      setModeError(
        err instanceof Error ? err.message : 'Unable to generate this learning mode.'
      );
    } finally {
      setLoadingMode(null);
    }
  };

  const handleNavigate = (
    target: 'composer' | 'workspace' | 'saved' | 'examples' | 'modes'
  ) => {
    if (target === 'saved') {
      setView('saved');
      return;
    }
    if (target === 'workspace' && activeWorkspace) {
      setView('workspace');
      return;
    }
    if (target === 'examples' || target === 'modes') {
      setView('composer');
      window.setTimeout(() => {
        const el = document.getElementById(
          target === 'examples' ? 'examples-section' : 'modes-section'
        );
        el?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
      return;
    }
    setView('composer');
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Header
        activeSection={view}
        hasWorkspace={Boolean(activeWorkspace)}
        onNavigate={handleNavigate}
        onNewTopic={() => {
          setComposerError(null);
          setView('composer');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      <main className="flex-1">
        {view === 'composer' && (
          <SourceComposer
            isLoading={isSynthesizing}
            loadingStage={loadingStage}
            error={composerError}
            onLaunch={handleLaunch}
          />
        )}

        {view === 'workspace' && activeWorkspace && (
          <WorkspaceView
            brief={activeWorkspace.brief}
            activeMode={activeWorkspace.lastMode}
            modes={activeWorkspace.modes}
            loadingMode={loadingMode}
            modeError={modeError}
            onSelectMode={(mode) => loadModeIntoWorkspace(activeWorkspace, mode, false)}
            onRegenerateMode={(mode) => loadModeIntoWorkspace(activeWorkspace, mode, true)}
          />
        )}

        {view === 'saved' && (
          <SavedStudios
            workspaces={savedWorkspaces}
            onOpen={(ws) => {
              setActiveWorkspace(ws);
              setModeError(null);
              setView('workspace');
            }}
            onDelete={(id) => {
              setSavedWorkspaces((prev) => prev.filter((w) => w.brief.id !== id));
              if (activeWorkspace?.brief.id === id) {
                setActiveWorkspace(null);
              }
            }}
            onCreateNew={() => setView('composer')}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white py-6 mt-12">
        <div className="max-w-7xl mx-auto px-6 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>Atelier Learn — Experiential Learning Studio</span>
          <span>Coaching · Tutoring · Simulation · Game-Based · ELI5 Story</span>
        </div>
      </footer>
    </div>
  );
}
