interface HeaderProps {
  activeSection: 'composer' | 'workspace' | 'saved';
  hasWorkspace: boolean;
  onNavigate: (target: 'composer' | 'workspace' | 'saved' | 'examples' | 'modes') => void;
  onNewTopic: () => void;
}

export function Header({
  activeSection,
  hasWorkspace,
  onNavigate,
  onNewTopic,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text wordmark */}
        <button
          type="button"
          onClick={() => onNavigate(hasWorkspace ? 'workspace' : 'composer')}
          className="font-display text-xl font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0 hover:text-sky-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 rounded"
        >
          Atelier Learn
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
        >
          <button
            type="button"
            onClick={() => onNavigate(hasWorkspace ? 'workspace' : 'composer')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
              activeSection === 'workspace' || activeSection === 'composer'
                ? 'border-sky-600 text-slate-900'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Studio
          </button>
          <button
            type="button"
            onClick={() => onNavigate('modes')}
            className="whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:text-slate-900 transition-colors"
          >
            Modes
          </button>
          <button
            type="button"
            onClick={() => onNavigate('examples')}
            className="whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:text-slate-900 transition-colors"
          >
            Examples
          </button>
          <button
            type="button"
            onClick={() => onNavigate('saved')}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
              activeSection === 'saved'
                ? 'border-sky-600 text-slate-900'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Saved
          </button>
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onNewTopic}
            className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600"
          >
            New Topic
          </button>
        </div>
      </div>
    </header>
  );
}
