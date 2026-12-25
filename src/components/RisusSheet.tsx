import React, { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  ChevronDown,
  ChevronUp,
  Dices,
  Minus,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import type {
  CampaignSetting,
  CharacterSheet,
  RisusCliche,
  RisusSheetData,
  RisusTool,
} from '../types';
import {
  RISUS_CATALOG_CLICHES,
  RISUS_CATALOG_TOOLS,
  getSettingDef,
} from '../systems/risus';

interface RisusSheetProps {
  data: RisusSheetData;
  setting: CampaignSetting;
  readOnly?: boolean;
  playMode?: boolean; // Play Mode: can decrease/recover clichés up to maxDice & freely manage tools (silently logged to GM)
  transferTargets?: CharacterSheet[];
  onChange: (nextData: RisusSheetData) => void;
  onPlayModeUpdate?: (
    patch: { cliches?: RisusCliche[]; tools?: RisusTool[]; circumstantialBonus?: number },
    auditSummary?: string
  ) => void;
  onOpenRollWithCliche?: (clicheId: string) => void;
  onTransferTool?: (toolId: string, toCharacterId: string, note: string) => void;
}

export const RisusSheet: React.FC<RisusSheetProps> = ({
  data,
  setting,
  readOnly = false,
  playMode = false,
  transferTargets = [],
  onChange,
  onPlayModeUpdate,
  onOpenRollWithCliche,
  onTransferTool,
}) => {
  const settingDef = getSettingDef(setting);

  // Cliché catalog & custom form
  const [clicheQuery, setClicheQuery] = useState('');
  const [showAllSettingsCliches, setShowAllSettingsCliches] = useState(false);
  const [customClicheName, setCustomClicheName] = useState('');
  const [customClicheDice, setCustomClicheDice] = useState(2);

  // Tool catalog & custom form
  const [toolQuery, setToolQuery] = useState('');
  const [showAllSettingsTools, setShowAllSettingsTools] = useState(false);
  const [customToolName, setCustomToolName] = useState('');
  const [customToolBonus, setCustomToolBonus] = useState(1);

  // Optional Risus advanced extras (Lucky Shots, Hooks & Tales)
  const [showExtras, setShowExtras] = useState(false);

  // Tool Transfer Modal
  const [transferTool, setTransferTool] = useState<RisusTool | null>(null);
  const [transferTargetId, setTransferTargetId] = useState('');
  const [transferNote, setTransferNote] = useState('');

  const cliches = Array.isArray(data.cliches) ? data.cliches : [];
  const tools = Array.isArray(data.tools) ? data.tools : [];

  const totalMaxDice = useMemo(
    () => cliches.reduce((acc, c) => acc + (Number(c.maxDice) || 0), 0),
    [cliches]
  );
  const totalActiveDice = useMemo(
    () => cliches.reduce((acc, c) => acc + (Number(c.currentDice) || 0), 0),
    [cliches]
  );
  const hasDamaged = cliches.some((c) => c.currentDice < c.maxDice);

  const filteredClicheCatalog = useMemo(() => {
    const q = clicheQuery.trim().toLowerCase();
    return RISUS_CATALOG_CLICHES.filter((c) => {
      if (!showAllSettingsCliches && !c.settings.includes(setting)) return false;
      if (cliches.some((ex) => ex.name.toLowerCase() === c.name.toLowerCase())) return false;
      if (!q) return true;
      return c.name.toLowerCase().includes(q) || c.summary.toLowerCase().includes(q);
    });
  }, [clicheQuery, showAllSettingsCliches, setting, cliches]);

  const filteredToolCatalog = useMemo(() => {
    const q = toolQuery.trim().toLowerCase();
    return RISUS_CATALOG_TOOLS.filter((t) => {
      if (!showAllSettingsTools && !t.settings.includes(setting)) return false;
      if (!q) return true;
      return t.name.toLowerCase().includes(q) || t.summary.toLowerCase().includes(q);
    });
  }, [toolQuery, showAllSettingsTools, setting]);

  const lockStructure = readOnly || playMode;

  function update(patch: Partial<RisusSheetData>) {
    if (readOnly) return;
    onChange({ ...data, ...patch });
  }

  function updateClichesInPlayOrEdit(nextCliches: RisusCliche[]) {
    if (readOnly) return;
    if (playMode && onPlayModeUpdate) {
      onPlayModeUpdate({ cliches: nextCliches });
    } else {
      update({ cliches: nextCliches });
    }
  }

  function updateToolsInPlayOrEdit(nextTools: RisusTool[], auditSummary?: string) {
    if (readOnly) return;
    if (playMode && onPlayModeUpdate) {
      onPlayModeUpdate({ tools: nextTools }, auditSummary);
    } else {
      update({ tools: nextTools });
    }
  }

  function addCliche(name: string, dice: number) {
    if (!name.trim() || lockStructure) return;
    const clamped = Math.max(1, Math.min(6, dice));
    const next: RisusCliche = {
      id: `cl_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      name: name.trim(),
      maxDice: clamped,
      currentDice: clamped,
      primary: cliches.length === 0,
    };
    update({ cliches: [...cliches, next] });
  }

  function addTool(name: string, bonus: number) {
    if (!name.trim() || readOnly) return;
    const clampedBonus = Math.max(0, Math.min(6, bonus));
    const next: RisusTool = {
      id: `tool_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      name: name.trim(),
      bonus: clampedBonus,
    };
    updateToolsInPlayOrEdit(
      [...tools, next],
      `adicionou ferramenta "${next.name}" (+${clampedBonus}d)`
    );
  }

  const canTransfer = Boolean(onTransferTool && transferTargets.length > 0 && !readOnly);

  return (
    <div className="space-y-4">
      {/* 1. Nome e Descrição (conforme Risus - Ficha de Personagem.xlsx) */}
      <section className="rounded-2xl bg-[#141821] border border-slate-800/90 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
            Identidade do Personagem
          </h3>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 font-semibold">
            {settingDef.label}
          </span>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1">Nome</label>
            <input
              type="text"
              disabled={lockStructure}
              value={data.name || ''}
              onChange={(e) => update({ name: e.target.value })}
              placeholder="Nome do Personagem"
              className="w-full rounded-xl bg-[#0b0e14] border border-slate-700/80 px-3.5 py-2 text-sm font-bold text-white focus:outline-none focus:border-amber-500 disabled:opacity-75"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1">Descrição</label>
            <textarea
              rows={2}
              disabled={lockStructure}
              value={data.description || ''}
              onChange={(e) => update({ description: e.target.value })}
              placeholder="Breve descrição do personagem..."
              className="w-full rounded-xl bg-[#0b0e14] border border-slate-700/80 px-3.5 py-2 text-xs text-slate-200 placeholder-slate-600 focus:outline-none focus:border-amber-500 disabled:opacity-75"
            />
          </div>
        </div>
      </section>

      {/* 2. Resumo Automático + Bônus Circunstancial */}
      <section className="grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl bg-[#141821] border border-slate-800 p-3 text-center">
          <div className="text-[10px] font-bold uppercase text-slate-400">Dados Alocados</div>
          <div
            className={`text-xl font-black font-mono mt-0.5 ${
              totalMaxDice === 10 ? 'text-emerald-400' : 'text-amber-400'
            }`}
          >
            {totalMaxDice}d6
          </div>
          <div className="text-[10px] text-slate-500">Inicial padrão: 10d</div>
        </div>

        <div className="rounded-2xl bg-[#141821] border border-slate-800 p-3 text-center">
          <div className="text-[10px] font-bold uppercase text-slate-400">Ativos na Cena</div>
          <div className="text-xl font-black font-mono text-sky-400 mt-0.5">{totalActiveDice}d6</div>
          <div className="text-[10px] text-slate-500">Após danos/pumps</div>
        </div>

        <div className="rounded-2xl bg-[#141821] border border-slate-800 p-3 text-center flex flex-col items-center justify-center">
          <div className="text-[10px] font-bold uppercase text-slate-400">Bônus Circunst.</div>
          <div className="flex items-center gap-1 mt-1">
            <input
              type="number"
              disabled={readOnly}
              value={Number(data.circumstantialBonus ?? 0)}
              onChange={(e) => {
                const val = Number(e.target.value);
                if (playMode && onPlayModeUpdate) {
                  onPlayModeUpdate({ circumstantialBonus: val });
                } else {
                  update({ circumstantialBonus: val });
                }
              }}
              className="w-14 rounded-lg bg-[#0b0e14] border border-slate-700 py-0.5 text-center font-mono text-base font-black text-amber-300 focus:outline-none focus:border-amber-500"
              title="Dados bônus/penalidade circunstanciais definidos pelo Narrador"
            />
          </div>
        </div>
      </section>

      {/* 3. Clichês (Nome | Dados Atuais / Máx) */}
      <section className="rounded-2xl bg-[#141821] border border-slate-800/90 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">Clichês</h3>
            <p className="text-[11px] text-slate-500">
              1º Clichê = Primário. Clique em <strong className="text-amber-300">Rolar</strong> para testar ou use - / + para dano em disputas.
            </p>
          </div>
          {hasDamaged && !readOnly && (
            <button
              type="button"
              onClick={() =>
                updateClichesInPlayOrEdit(cliches.map((c) => ({ ...c, currentDice: c.maxDice })))
              }
              className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Recuperar Todos
            </button>
          )}
        </div>

        <div className="space-y-2">
          {cliches.length === 0 ? (
            <p className="text-xs text-slate-500 italic">Nenhum Clichê adicionado ainda.</p>
          ) : (
            cliches.map((c, idx) => (
              <div
                key={c.id}
                className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2 ${
                  c.currentDice === 0
                    ? 'bg-red-950/25 border-red-500/50'
                    : idx === 0
                    ? 'bg-[#0b0e14] border-amber-500/40'
                    : 'bg-[#0b0e14] border-slate-800'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-sm font-bold text-white">{c.name}</span>
                    {idx === 0 && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">
                        Primário
                      </span>
                    )}
                    {c.currentDice === 0 && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 font-bold">
                        Derrotado (0d)
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-slate-400 font-mono mt-0.5">
                    <span>
                      Atual: <strong className="text-amber-300">{c.currentDice}d6</strong>
                    </span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1">
                      Máx:
                      {!lockStructure ? (
                        <select
                          value={c.maxDice}
                          onChange={(e) => {
                            const nextMax = Number(e.target.value);
                            update({
                              cliches: cliches.map((x) =>
                                x.id === c.id
                                  ? {
                                      ...x,
                                      maxDice: nextMax,
                                      currentDice: Math.min(nextMax, x.currentDice === x.maxDice ? nextMax : x.currentDice),
                                    }
                                  : x
                              ),
                            });
                          }}
                          className="bg-slate-900 border border-slate-700 rounded px-1 text-slate-200"
                        >
                          {[1, 2, 3, 4, 5, 6].map((n) => (
                            <option key={n} value={n}>
                              {n}d6
                            </option>
                          ))}
                        </select>
                      ) : (
                        <strong>{c.maxDice}d6</strong>
                      )}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {!readOnly && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          updateClichesInPlayOrEdit(
                            cliches.map((x) =>
                              x.id === c.id ? { ...x, currentDice: Math.max(0, x.currentDice - 1) } : x
                            )
                          )
                        }
                        className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-red-300 flex items-center justify-center"
                        title="Perder 1 dado (dano em disputa / pump)"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={c.currentDice >= c.maxDice}
                        onClick={() =>
                          updateClichesInPlayOrEdit(
                            cliches.map((x) =>
                              x.id === c.id
                                ? { ...x, currentDice: Math.min(x.maxDice, x.currentDice + 1) }
                                : x
                            )
                          )
                        }
                        className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-35 text-emerald-300 flex items-center justify-center"
                        title="Recuperar 1 dado (até o máximo)"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}

                  {onOpenRollWithCliche && (
                    <button
                      type="button"
                      disabled={c.currentDice <= 0}
                      onClick={() => onOpenRollWithCliche(c.id)}
                      className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 disabled:opacity-40 border border-amber-500/40 text-amber-300 text-xs font-bold flex items-center gap-1"
                    >
                      <Dices className="w-3.5 h-3.5" /> Rolar
                    </button>
                  )}

                  {!lockStructure && (
                    <button
                      type="button"
                      onClick={() =>
                        update({ cliches: cliches.filter((x) => x.id !== c.id) })
                      }
                      className="p-1.5 text-slate-500 hover:text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Searchable Cliché Catalog (only in Edit Mode, hidden in Play Mode!) */}
        {!lockStructure && (
          <div className="rounded-xl bg-[#0b0e14] border border-slate-800 p-3 space-y-2.5">
            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative flex-1 min-w-[160px]">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={clicheQuery}
                  onChange={(e) => setClicheQuery(e.target.value)}
                  placeholder={`Pesquisar Clichês (${settingDef.label})...`}
                  className="w-full rounded-lg bg-[#141821] border border-slate-700 pl-8 pr-3 py-1.5 text-xs text-white focus:outline-none focus:border-amber-500"
                />
              </div>
              <label className="text-[11px] text-slate-400 flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showAllSettingsCliches}
                  onChange={(e) => setShowAllSettingsCliches(e.target.checked)}
                  className="accent-amber-500"
                />
                Todos cenários
              </label>
            </div>

            {filteredClicheCatalog.length > 0 && (
              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                {filteredClicheCatalog.slice(0, 10).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => addCliche(cat.name, cat.defaultDice)}
                    className="px-2.5 py-1 rounded-lg bg-slate-800/90 hover:bg-amber-500/20 border border-slate-700 hover:border-amber-500/40 text-xs text-slate-200 flex items-center gap-1"
                    title={cat.summary}
                  >
                    <Plus className="w-3 h-3 text-amber-400" />
                    {cat.name} ({cat.defaultDice}d)
                  </button>
                ))}
              </div>
            )}

            <div className="flex gap-2 pt-1.5 border-t border-slate-800/80">
              <input
                type="text"
                value={customClicheName}
                onChange={(e) => setCustomClicheName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && customClicheName.trim()) {
                    e.preventDefault();
                    addCliche(customClicheName, customClicheDice);
                    setCustomClicheName('');
                  }
                }}
                placeholder="Ou crie um Clichê próprio..."
                className="flex-1 rounded-lg bg-[#141821] border border-slate-700 px-3 py-1.5 text-xs text-white"
              />
              <select
                value={customClicheDice}
                onChange={(e) => setCustomClicheDice(Number(e.target.value))}
                className="rounded-lg bg-[#141821] border border-slate-700 px-2 py-1.5 text-xs text-white font-mono"
              >
                {[1, 2, 3, 4, 5, 6].map((d) => (
                  <option key={d} value={d}>
                    {d}d6
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  if (!customClicheName.trim()) return;
                  addCliche(customClicheName, customClicheDice);
                  setCustomClicheName('');
                }}
                className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
              >
                Adicionar
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 4. Ferramentas (Nome | Bônus — conforme Risus - Ficha de Personagem.xlsx) */}
      <section className="rounded-2xl bg-[#141821] border border-slate-800/90 p-4 space-y-3">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
            <Wrench className="w-3.5 h-3.5 text-amber-400" /> Ferramentas & Equipamentos (Bônus em Dados)
          </h3>
          <p className="text-[11px] text-slate-500">
            Ferramentas do Ofício têm bônus 0 (obrigatórias para não rolar metade dos dados). Equipamentos especiais somam +1d, +2d ou mais quando selecionados no teste!
          </p>
        </div>

        <div className="space-y-2">
          {tools.length === 0 ? (
            <p className="text-xs text-slate-500 italic">Nenhuma ferramenta cadastrada.</p>
          ) : (
            tools.map((t) => (
              <div
                key={t.id}
                className="rounded-xl bg-[#0b0e14] border border-slate-800 px-3 py-2.5 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-semibold text-slate-100 truncate">{t.name}</span>
                  <span
                    className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded ${
                      t.bonus > 0
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {t.bonus > 0 ? `+${t.bonus}d` : 'Ofício (+0)'}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {!readOnly && (
                    <select
                      value={t.bonus}
                      onChange={(e) => {
                        const nextBonus = Number(e.target.value);
                        updateToolsInPlayOrEdit(
                          tools.map((x) => (x.id === t.id ? { ...x, bonus: nextBonus } : x)),
                          `alterou bônus de "${t.name}" para +${nextBonus}d`
                        );
                      }}
                      className="rounded bg-slate-900 border border-slate-700 px-1.5 py-0.5 text-[11px] font-mono text-amber-300"
                      title="Bônus da Ferramenta"
                    >
                      {[0, 1, 2, 3, 4].map((b) => (
                        <option key={b} value={b}>
                          +{b}d
                        </option>
                      ))}
                    </select>
                  )}
                  {canTransfer && (
                    <button
                      type="button"
                      onClick={() => {
                        setTransferTargetId(transferTargets[0]?.id || '');
                        setTransferNote('');
                        setTransferTool(t);
                      }}
                      className="p-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 text-sky-300"
                      title="Transferir ferramenta para outro jogador"
                    >
                      <ArrowRightLeft className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() =>
                        updateToolsInPlayOrEdit(
                          tools.filter((x) => x.id !== t.id),
                          `removeu ferramenta "${t.name}"`
                        )
                      }
                      className="p-1.5 text-slate-500 hover:text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Searchable Tools Catalog + Custom Tool */}
        {!readOnly && (
          <div className="rounded-xl bg-[#0b0e14] border border-slate-800 p-3 space-y-2.5">
            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative flex-1 min-w-[160px]">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={toolQuery}
                  onChange={(e) => setToolQuery(e.target.value)}
                  placeholder={`Pesquisar Ferramentas (${settingDef.label})...`}
                  className="w-full rounded-lg bg-[#141821] border border-slate-700 pl-8 pr-3 py-1.5 text-xs text-white focus:outline-none focus:border-amber-500"
                />
              </div>
              <label className="text-[11px] text-slate-400 flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showAllSettingsTools}
                  onChange={(e) => setShowAllSettingsTools(e.target.checked)}
                  className="accent-amber-500"
                />
                Todos cenários
              </label>
            </div>

            {filteredToolCatalog.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-32 overflow-y-auto">
                {filteredToolCatalog.slice(0, 8).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => addTool(cat.name, cat.defaultBonus)}
                    className="text-left rounded-lg bg-[#141821] hover:bg-amber-500/15 border border-slate-800 hover:border-amber-500/40 px-2.5 py-1.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-200 truncate">{cat.name}</div>
                      <div className="text-[10px] text-slate-500 truncate">{cat.summary}</div>
                    </div>
                    <span className="text-[10px] font-mono font-bold text-amber-400 shrink-0">
                      +{cat.defaultBonus}d
                    </span>
                  </button>
                ))}
              </div>
            )}

            <div className="flex gap-2 pt-1.5 border-t border-slate-800/80">
              <input
                type="text"
                value={customToolName}
                onChange={(e) => setCustomToolName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && customToolName.trim()) {
                    e.preventDefault();
                    addTool(customToolName, customToolBonus);
                    setCustomToolName('');
                  }
                }}
                placeholder="Ou adicione uma Ferramenta personalizada..."
                className="flex-1 rounded-lg bg-[#141821] border border-slate-700 px-3 py-1.5 text-xs text-white"
              />
              <select
                value={customToolBonus}
                onChange={(e) => setCustomToolBonus(Number(e.target.value))}
                className="rounded-lg bg-[#141821] border border-slate-700 px-2 py-1.5 text-xs text-amber-300 font-mono"
              >
                {[0, 1, 2, 3, 4].map((b) => (
                  <option key={b} value={b}>
                    +{b}d
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  if (!customToolName.trim()) return;
                  addTool(customToolName, customToolBonus);
                  setCustomToolName('');
                }}
                className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
              >
                Adicionar
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 5. Opções Avançadas (Tiros de Sorte & Ganchos/Contos — Recolhível) */}
      <section className="rounded-2xl bg-[#141821] border border-slate-800/90 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowExtras((v) => !v)}
          className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400 hover:text-slate-200"
        >
          <span>Opções Avançadas (Tiros de Sorte, Ganchos & Contos)</span>
          {showExtras ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
        {showExtras && (
          <div className="px-4 pb-4 space-y-3 border-t border-slate-800 pt-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-slate-200">Tiros de Sorte (Lucky Shots)</div>
                <div className="text-[10px] text-slate-500">1 dado de Clichê = 3 Tiros de Sorte (reiniciam por sessão).</div>
              </div>
              <input
                type="number"
                min={0}
                max={12}
                disabled={readOnly}
                value={Number(data.luckyShots ?? 0)}
                onChange={(e) => update({ luckyShots: Math.max(0, Number(e.target.value)) })}
                className="w-16 rounded-lg bg-[#0b0e14] border border-slate-700 py-1 text-center font-mono text-sm font-bold text-amber-300"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">Ganchos & Contos</label>
              <textarea
                rows={3}
                disabled={readOnly}
                value={data.hooksAndTales || ''}
                onChange={(e) => update({ hooksAndTales: e.target.value })}
                placeholder="Descreva seu Gancho (fraqueza) ou Conto (biografia)..."
                className="w-full rounded-xl bg-[#0b0e14] border border-slate-700 px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        )}
      </section>

      {/* Tool Transfer Modal */}
      {transferTool && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setTransferTool(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-[#141821] border border-sky-500/40 p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <ArrowRightLeft className="w-4 h-4 text-sky-400" /> Transferir Ferramenta
              </h3>
              <button onClick={() => setTransferTool(null)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="rounded-xl bg-[#0b0e14] border border-slate-800 px-3 py-2 text-xs text-amber-300 font-semibold">
              {transferTool.name} {transferTool.bonus > 0 ? `(+${transferTool.bonus}d)` : ''}
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Enviar para qual personagem?</label>
              <select
                value={transferTargetId}
                onChange={(e) => setTransferTargetId(e.target.value)}
                className="w-full rounded-xl bg-[#0b0e14] border border-slate-700 px-3 py-2 text-sm text-white"
              >
                {transferTargets.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.ownerName})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Nota opcional</label>
              <input
                type="text"
                value={transferNote}
                onChange={(e) => setTransferNote(e.target.value)}
                placeholder="Ex: Emprestado para a cena..."
                className="w-full rounded-xl bg-[#0b0e14] border border-slate-700 px-3 py-2 text-xs text-white"
              />
            </div>
            <p className="text-[11px] text-slate-400">
              Registrado de forma privada nos logs dos dois jogadores e silenciosamente no log do Narrador.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setTransferTool(null)}
                className="flex-1 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!transferTargetId}
                onClick={() => {
                  onTransferTool?.(transferTool.id, transferTargetId, transferNote.trim());
                  setTransferTool(null);
                }}
                className="flex-1 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold"
              >
                Confirmar Envio
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
