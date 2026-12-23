import React, { useState } from 'react';
import { Edit3, Shuffle } from 'lucide-react';
import type { AdventureNote, CampaignSetting, CharacterSheet } from '../types';
import { createEmptyRisusSheetData, getSettingDef } from '../systems/risus';
import {
  buildRisusCharacterSheet,
  generateSettingAwareRisusData,
} from '../lib/risusGenerator';

interface CharacterCreatorCardProps {
  tableId: string;
  setting: CampaignSetting;
  gmNotes?: AdventureNote[];
  ownerId: string;
  ownerName: string;
  onCreated: (char: CharacterSheet) => void;
}

export const CharacterCreatorCard: React.FC<CharacterCreatorCardProps> = ({
  tableId,
  setting,
  gmNotes = [],
  ownerId,
  ownerName,
  onCreated,
}) => {
  const [mode, setMode] = useState<'manual' | 'random'>('manual');
  const [name, setName] = useState('');
  const settingDef = getSettingDef(setting);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (mode === 'manual') {
      const charName = name.trim() || ownerName;
      const data = createEmptyRisusSheetData(charName, setting);
      onCreated(buildRisusCharacterSheet(tableId, ownerId, ownerName, data));
      return;
    }

    const data = generateSettingAwareRisusData({
      setting,
      customName: name.trim() || undefined,
      gmNotes,
      totalDice: 10,
    });
    onCreated(buildRisusCharacterSheet(tableId, ownerId, ownerName, data));
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl bg-[#141821] border border-slate-800 p-5 sm:p-6 max-w-md mx-auto space-y-4 mt-4"
    >
      <div className="text-center space-y-1">
        <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300">
          Risus • {settingDef.label}
        </span>
        <h2 className="text-base font-bold text-white">Criar Personagem</h2>
        <p className="text-xs text-slate-400">
          Ficha fiel ao Risus (10 dados em Clichês + Ferramentas coerentes com o cenário).
        </p>
      </div>

      {/* 2 Modes: Manual & Random */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#0b0e14] border border-slate-800">
        <button
          type="button"
          onClick={() => setMode('manual')}
          className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
            mode === 'manual' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Edit3 className="w-3.5 h-3.5" /> Manual
        </button>
        <button
          type="button"
          onClick={() => setMode('random')}
          className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
            mode === 'random' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Shuffle className="w-3.5 h-3.5" /> Aleatório
        </button>
      </div>

      <div>
        <label className="block text-[11px] font-medium text-slate-400 mb-1">
          Nome do Personagem {mode === 'random' && '(opcional)'}
        </label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={mode === 'manual' ? 'Ex: Fernanda Luz' : 'Deixe vazio para gerar um nome do cenário'}
          autoFocus
          className="w-full rounded-xl bg-[#0b0e14] border border-slate-700 px-3.5 py-2.5 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-amber-500"
        />
      </div>

      <button
        type="submit"
        className="w-full rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold py-2.5 text-sm"
      >
        {mode === 'manual' ? 'Criar Ficha Manual (10d)' : `Gerar Aleatório (${settingDef.label})`}
      </button>
    </form>
  );
};
