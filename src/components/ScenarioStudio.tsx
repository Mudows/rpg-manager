import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Globe,
  NotebookPen,
  Play,
  Users,
} from 'lucide-react';
import type {
  AdventureNote,
  CampaignSetting,
  NpcRecord,
  WorldScenario,
} from '../types';
import { CAMPAIGN_SETTINGS, getSettingDef } from '../systems/risus';
import { ObsidianNotesPanel } from './ObsidianNotesPanel';
import { NpcGeneratorPanel } from './NpcGeneratorPanel';

interface ScenarioStudioProps {
  scenario: WorldScenario;
  saving: boolean;
  onExit: () => void;
  onUpdateScenario: (updated: WorldScenario) => void;
  onCreateTableFromScenario: (scenario: WorldScenario) => void;
}

export const ScenarioStudio: React.FC<ScenarioStudioProps> = ({
  scenario,
  saving,
  onExit,
  onUpdateScenario,
  onCreateTableFromScenario,
}) => {
  const [tab, setTab] = useState<'notes' | 'npcs'>('notes');
  const [editingMeta, setEditingMeta] = useState(false);
  const [nameDraft, setNameDraft] = useState(scenario.name);
  const [descDraft, setDescDraft] = useState(scenario.description);
  const [settingDraft, setSettingDraft] = useState<CampaignSetting>(scenario.setting);

  function saveMeta(e: React.FormEvent) {
    e.preventDefault();
    if (!nameDraft.trim()) return;
    onUpdateScenario({
      ...scenario,
      name: nameDraft.trim(),
      description: descDraft.trim(),
      setting: settingDraft,
    });
    setEditingMeta(false);
  }

  function handleSaveNotes(notes: AdventureNote[]) {
    onUpdateScenario({ ...scenario, notes });
  }

  function handleSaveNpcs(npcs: NpcRecord[]) {
    onUpdateScenario({ ...scenario, npcs });
  }

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-[#0d0f14] text-slate-100 lg:overflow-hidden">
      {/* Top Studio Header */}
      <header className="sticky top-0 z-30 bg-[#10131b]/95 backdrop-blur-md border-b border-slate-800 px-4 sm:px-6 py-3 shrink-0">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onExit}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white shrink-0"
              title="Voltar ao Lobby"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="w-9 h-9 rounded-xl bg-indigo-500/15 border border-indigo-500/40 flex items-center justify-center text-indigo-300 shrink-0">
              <Globe className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base font-black text-white truncate">{scenario.name}</h1>
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-indigo-500/15 border border-indigo-500/35 text-indigo-300">
                  {getSettingDef(scenario.setting).label}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setNameDraft(scenario.name);
                    setDescDraft(scenario.description);
                    setSettingDraft(scenario.setting);
                    setEditingMeta((v) => !v);
                  }}
                  className="text-[11px] text-slate-400 hover:text-amber-300 underline"
                >
                  Editar detalhes
                </button>
              </div>
              <p className="text-[11px] text-slate-400 truncate">
                {scenario.description || 'Estúdio de Cenário • Notas e NPCs reutilizáveis em novas mesas'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 px-2.5 py-1 rounded-full bg-slate-900 border border-slate-800">
              <Check className={`w-3 h-3 ${saving ? 'text-amber-400 animate-pulse' : 'text-emerald-400'}`} />
              {saving ? 'Salvando...' : 'Salvo localmente'}
            </span>
            <button
              type="button"
              onClick={() => onCreateTableFromScenario(scenario)}
              className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-lg shadow-amber-500/15"
            >
              <Play className="w-3.5 h-3.5" /> Nova Mesa com este Cenário
            </button>
          </div>
        </div>

        {/* Inline Metadata Editor */}
        {editingMeta && (
          <form
            onSubmit={saveMeta}
            className="max-w-7xl mx-auto mt-3 pt-3 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
          >
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">Nome do Cenário</label>
              <input
                type="text"
                required
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                className="w-full rounded-lg bg-[#0b0e14] border border-slate-700 px-3 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">Gênero Base (Risus)</label>
              <select
                value={settingDraft}
                onChange={(e) => setSettingDraft(e.target.value as CampaignSetting)}
                className="w-full rounded-lg bg-[#0b0e14] border border-slate-700 px-3 py-1.5 text-xs text-white"
              >
                {CAMPAIGN_SETTINGS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex gap-2">
              <div className="flex-1">
                <label className="block text-[11px] font-semibold text-slate-400 mb-1">Resumo</label>
                <input
                  type="text"
                  value={descDraft}
                  onChange={(e) => setDescDraft(e.target.value)}
                  placeholder="Uma frase sobre o mundo..."
                  className="w-full rounded-lg bg-[#0b0e14] border border-slate-700 px-3 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              <button
                type="submit"
                className="self-end px-3.5 py-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white font-bold text-xs"
              >
                Salvar
              </button>
            </div>
          </form>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-4 flex flex-col min-h-0 gap-3">
        {/* Studio Tabs */}
        <div className="flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setTab('notes')}
              className={`px-4 py-2.5 text-xs font-bold flex items-center gap-1.5 border-b-2 transition-colors ${
                tab === 'notes'
                  ? 'border-indigo-400 text-indigo-300'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <NotebookPen className="w-4 h-4" /> Notas do Cenário ({scenario.notes.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('npcs')}
              className={`px-4 py-2.5 text-xs font-bold flex items-center gap-1.5 border-b-2 transition-colors ${
                tab === 'npcs'
                  ? 'border-indigo-400 text-indigo-300'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Users className="w-4 h-4" /> NPCs do Cenário ({scenario.npcs.length})
            </button>
          </div>

          <div className="hidden md:flex items-center gap-2 text-[11px] text-slate-500 pb-1">
            <span>Use <code className="text-amber-300">[[</code> para linkar notas e <code className="text-sky-300">@</code> para citar NPCs</span>
          </div>
        </div>

        {/* Tab Workspace */}
        <div className="flex-1 min-h-0 overflow-y-auto">
          {tab === 'notes' && (
            <ObsidianNotesPanel
              tableId={scenario.id}
              notes={scenario.notes}
              characters={[]}
              npcs={scenario.npcs}
              onSaveNotes={handleSaveNotes}
              defaultNewNoteFolder="Mundo"
            />
          )}

          {tab === 'npcs' && (
            <NpcGeneratorPanel
              tableId={scenario.id}
              setting={scenario.setting}
              gmNotes={scenario.notes}
              npcs={scenario.npcs}
              onSaveNpcs={handleSaveNpcs}
            />
          )}
        </div>
      </main>
    </div>
  );
};
