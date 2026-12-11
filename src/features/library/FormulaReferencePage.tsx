import { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { FORMULA_ENTRIES } from '../../content/formulas';
import { KaTeXFormula } from '../../components/ui/FormulaSteps';
import { Button } from '../../components/ui/Primitives';

export function FormulaReferencePage() {
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState<string>('All');

  const categories = ['All', 'Averages', 'Spread', 'Grouped & Ogive', 'Tables & Graphs'];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return FORMULA_ENTRIES.filter((f) => {
      if (cat !== 'All' && f.category !== cat) return false;
      if (!q) return true;
      return (
        f.title.toLowerCase().includes(q) ||
        f.symbols.toLowerCase().includes(q) ||
        f.explanation.toLowerCase().includes(q)
      );
    });
  }, [search, cat]);

  return (
    <div className="p-4 sm:p-6 space-y-4 max-w-5xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-xl font-bold">Formula Reference</h1>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            Every formula rendered with KaTeX and paired with a worked example computed live by the statistics engine.
          </p>
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search formulas or symbols…"
          className="w-60 rounded border px-2.5 py-1.5 text-xs"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
        />
      </div>

      <div className="flex flex-wrap gap-1.5">
        {categories.map((c) => (
          <Button key={c} size="sm" variant={cat === c ? 'primary' : 'secondary'} onClick={() => setCat(c)}>
            {c}
          </Button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((entry) => {
          const ex = entry.computeExample();
          return (
            <div
              key={entry.id}
              className="rounded-xl border p-4 flex flex-col justify-between gap-3 text-xs"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold" style={{ color: 'var(--accent-primary)' }}>{entry.category}</span>
                </div>
                <h2 className="font-display font-bold text-base">{entry.title}</h2>
                <div className="rounded-lg border p-2.5 overflow-x-auto" style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-subtle)' }}>
                  <KaTeXFormula tex={entry.latex} block />
                </div>
                <p><strong>Symbols:</strong> <span style={{ color: 'var(--text-secondary)' }}>{entry.symbols}</span></p>
                <p style={{ color: 'var(--text-secondary)' }}>{entry.explanation}</p>
                <div className="rounded border p-2 font-mono-data" style={{ backgroundColor: 'var(--status-info-bg)', borderColor: 'var(--accent-primary)' }}>
                  <div className="font-sans font-bold">{ex.label}</div>
                  <div>{ex.substitution} = <strong>{ex.result}</strong></div>
                </div>
              </div>
              <Link to={entry.toolRoute}>
                <Button size="sm">
                  <span>Try in {entry.toolLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </Link>
            </div>
          );
        })}
      </div>
    </div>
  );
}
