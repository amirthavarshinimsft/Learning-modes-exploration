import { ArrowRight, Trash2 } from 'lucide-react';
import type { SavedWorkspace } from '../types/learning';
import { MODE_DEFINITIONS } from './SourceComposer';

interface SavedStudiosProps {
  workspaces: SavedWorkspace[];
  onOpen: (workspace: SavedWorkspace) => void;
  onDelete: (id: string) => void;
  onCreateNew: () => void;
}

export function SavedStudios({
  workspaces,
  onOpen,
  onDelete,
  onCreateNew,
}: SavedStudiosProps) {
  return (
    <section className="max-w-7xl mx-auto px-6 py-12 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="font-display text-3xl font-semibold text-slate-900">
            Saved Learning Studios
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Reopen any previous topic or data source across the modes you explored.
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateNew}
          className="px-4 py-2 text-sm font-medium text-white bg-sky-600 rounded-lg hover:bg-sky-700 transition-colors whitespace-nowrap shrink-0"
        >
          Build New Studio
        </button>
      </div>

      {workspaces.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <p className="font-display text-lg font-semibold text-slate-900">
            No saved studios yet
          </p>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Launch any topic, pasted notes, URL, or uploaded file and it will automatically be
            saved here for quick return.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {workspaces.map((ws) => {
            const generatedCount = Object.keys(ws.modes).length;
            const lastDef = MODE_DEFINITIONS.find((m) => m.id === ws.lastMode);
            const dateStr = new Date(ws.updatedAt).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
            });

            return (
              <div
                key={ws.brief.id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="truncate">
                      {ws.brief.domain} <span aria-hidden="true">·</span> {dateStr}
                    </span>
                    <span className="font-mono tabular-nums shrink-0">
                      {generatedCount}/5 modes
                    </span>
                  </div>
                  <h2 className="font-display text-lg font-semibold text-slate-900 mt-1.5">
                    {ws.brief.title}
                  </h2>
                  <p className="text-sm text-slate-600 mt-2 line-clamp-3 leading-relaxed">
                    {ws.brief.summary}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => onOpen(ws)}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-sky-700 hover:text-sky-800 transition-colors"
                  >
                    <span>Resume ({lastDef?.shortLabel || 'Studio'})</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onDelete(ws.brief.id)}
                    aria-label={`Delete ${ws.brief.title}`}
                    className="p-2 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
