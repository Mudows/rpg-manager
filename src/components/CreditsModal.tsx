import React from 'react';
import { Award, Box, Code2, Cpu, ExternalLink, Heart, User, X } from 'lucide-react';

interface CreditsModalProps {
  onClose: () => void;
}

export const CreditsModal: React.FC<CreditsModalProps> = ({ onClose }) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[88vh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-[#141821] border border-amber-500/35 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-[#10131b]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-amber-500/15 text-amber-400">
              <Heart className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">Créditos & Agradecimentos</h2>
              <p className="text-[11px] text-slate-400">MesaRPG • Companion Presencial</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs text-slate-300">
          {/* Criador */}
          <section className="rounded-xl bg-[#0b0e14] border border-slate-800 p-4 space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5" /> Idealização & Game Design
            </div>
            <p className="text-sm font-bold text-white">Mudows (Criador do MesaRPG)</p>
            <p className="text-slate-400 leading-relaxed">
              Concepção do produto, direção de experiência para mesas presenciais local-first, curadoria de regras e design do fluxo entre Jogadores e Narrador.
            </p>
            <a
              href="https://github.com/Mudows/rpg-manager"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-amber-400 hover:text-amber-300 font-semibold pt-0.5"
            >
              github.com/Mudows/rpg-manager <ExternalLink className="w-3 h-3" />
            </a>
          </section>

          {/* Asset 3D */}
          <section className="rounded-xl bg-[#0b0e14] border border-slate-800 p-4 space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
              <Box className="w-3.5 h-3.5" /> Modelo 3D (Dado D6)
            </div>
            <p className="text-slate-200 leading-relaxed">
              &ldquo;Dado 6 Lados&rdquo; (
              <a
                href="https://skfb.ly/pCwWZ"
                target="_blank"
                rel="noreferrer"
                className="text-amber-400 underline hover:text-amber-300"
              >
                https://skfb.ly/pCwWZ
              </a>
              ) by <strong>EduRibeiro</strong> is licensed under{' '}
              <a
                href="http://creativecommons.org/licenses/by/4.0/"
                target="_blank"
                rel="noreferrer"
                className="text-amber-400 underline hover:text-amber-300"
              >
                Creative Commons Attribution (CC BY 4.0)
              </a>
              .
            </p>
          </section>

          {/* Sistema de RPG */}
          <section className="rounded-xl bg-[#0b0e14] border border-slate-800 p-4 space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5" /> Sistema de RPG
            </div>
            <p className="text-slate-200 leading-relaxed">
              <strong>Risus: The Anything RPG (v2.01)</strong> é marca registrada de <strong>S. John Ross</strong> (&copy; 1993–2013). Regras de consulta rápida adaptadas para uso pessoal e não-comercial em mesa.
            </p>
          </section>

          {/* Ferramentas & IA */}
          <section className="rounded-xl bg-[#0b0e14] border border-slate-800 p-4 space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5" /> Assistência de Desenvolvimento
            </div>
            <p className="text-slate-200 leading-relaxed">
              Desenvolvido com <strong>Google Antigravity</strong> (Google DeepMind) utilizando o modelo <strong>Gemini</strong> (modo <em>Medium</em>).
            </p>

            <div className="pt-2 border-t border-slate-800/80">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5 mb-2">
                <Code2 className="w-3.5 h-3.5 text-amber-400" /> Stack & Bibliotecas Open-Source
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  'React 19',
                  'TypeScript',
                  'Vite 6',
                  'Tailwind CSS 4',
                  'Three.js (WebGL / STLLoader)',
                  'Node.js',
                  'Express 5',
                  'WebSockets (ws)',
                  'React Markdown + remark-gfm',
                  'Lucide Icons',
                  'QRCode',
                ].map((tech) => (
                  <span
                    key={tech}
                    className="px-2 py-0.5 rounded-md bg-[#141821] border border-slate-800 text-[11px] text-slate-300"
                  >
                    {tech}
                  </span>
                ))}
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
