import React, { useMemo, useState } from 'react';
import { BookOpen, Search, X } from 'lucide-react';
import { RISUS_RULES_CARDS } from '../systems/risus';

interface RulesModalProps {
  onClose: () => void;
  initialQuery?: string;
}

export const RulesModal: React.FC<RulesModalProps> = ({ onClose, initialQuery = '' }) => {
  const [query, setQuery] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState<string>('Todas');

  const categories = useMemo(() => {
    const set = new Set(RISUS_RULES_CARDS.map((c) => c.category));
    return ['Todas', ...Array.from(set)];
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return RISUS_RULES_CARDS.filter((card) => {
      if (selectedCategory !== 'Todas' && card.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        card.title.toLowerCase().includes(q) ||
        card.summary.toLowerCase().includes(q) ||
        card.bullets.some((b) => b.toLowerCase().includes(q)) ||
        card.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [query, selectedCategory]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-2xl max-h-[88vh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-[#141821] border border-slate-700/80 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-[#10131b]">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="text-sm font-bold text-white">Regras Rápidas — Risus v2.01</h2>
              <p className="text-[11px] text-slate-400">Consulta instantânea em modal sem perder sua tela</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            aria-label="Fechar regras"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-slate-800 space-y-2.5 bg-[#12161f]">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar regra, evolução, alvo, clichê inadequado, pump..."
              autoFocus
              className="w-full rounded-xl bg-[#0b0e14] border border-slate-700 pl-9 pr-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
            />
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                  selectedCategory === cat
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5">
          {filtered.length === 0 ? (
            <div className="text-center py-10 text-slate-500 text-sm">
              Nenhum cartão de regra encontrado para "{query}".
            </div>
          ) : (
            filtered.map((card) => (
              <div
                key={card.id}
                className="rounded-xl bg-[#0e1118] border border-slate-800 p-4 space-y-2.5"
              >
                <div>
                  <span className="text-[10px] uppercase tracking-wider font-bold text-amber-400">
                    {card.category}
                  </span>
                  <h3 className="text-sm font-bold text-slate-100">{card.title}</h3>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{card.summary}</p>
                <ul className="space-y-1 text-xs text-slate-300 list-disc pl-4">
                  {card.bullets.map((b, i) => (
                    <li key={i}>{b}</li>
                  ))}
                </ul>
                {card.table && (
                  <div className="overflow-x-auto pt-1">
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-slate-700 text-slate-400 text-left">
                          {card.table.headers.map((h, i) => (
                            <th key={i} className="py-1.5 pr-3 font-semibold">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {card.table.rows.map((row, rIdx) => (
                          <tr key={rIdx} className="border-b border-slate-800/60 text-slate-200">
                            {row.map((cell, cIdx) => (
                              <td key={cIdx} className="py-1.5 pr-3">
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
