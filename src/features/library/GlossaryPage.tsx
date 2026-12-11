import { useMemo, useState } from 'react';
import { GLOSSARY_TERMS } from '../../content/glossary';

export function GlossaryPage() {
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return GLOSSARY_TERMS;
    return GLOSSARY_TERMS.filter(
      (g) =>
        g.term.toLowerCase().includes(q) ||
        g.definition.toLowerCase().includes(q) ||
        g.example.toLowerCase().includes(q),
    );
  }, [search]);

  return (
    <div className="p-4 sm:p-6 space-y-4 max-w-5xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-xl font-bold">Statistical Glossary ({GLOSSARY_TERMS.length} Terms)</h1>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            Plain-language definitions, classroom examples and cross-referenced terms.
          </p>
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search terms…"
          className="w-60 rounded border px-2.5 py-1.5 text-xs"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        {filtered.map((g) => (
          <article
            key={g.term}
            className="rounded-xl border p-3.5 space-y-1.5"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
          >
            <h2 className="font-display font-bold text-sm" style={{ color: 'var(--accent-primary)' }}>
              {g.term}
            </h2>
            <p className="leading-relaxed" style={{ color: 'var(--text-primary)' }}>{g.definition}</p>
            <p style={{ color: 'var(--text-secondary)' }}>
              <strong>Example:</strong> {g.example}
            </p>
            {g.related.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-1">
                {g.related.map((rel) => (
                  <button
                    key={rel}
                    type="button"
                    onClick={() => setSearch(rel)}
                    className="rounded border px-2 py-0.5 text-[11px] cursor-pointer"
                    style={{ backgroundColor: 'var(--bg-surface-muted)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                  >
                    {rel}
                  </button>
                ))}
              </div>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
