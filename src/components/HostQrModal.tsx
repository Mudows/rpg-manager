import React, { useEffect, useState } from 'react';
import { Copy, Check, QrCode, Wifi, X } from 'lucide-react';
import QRCode from 'qrcode';

interface HostQrModalProps {
  tableName: string;
  tableCode: string;
  lanUrls: string[];
  onClose: () => void;
}

export const HostQrModal: React.FC<HostQrModalProps> = ({
  tableName,
  tableCode,
  lanUrls,
  onClose,
}) => {
  const [selectedUrl, setSelectedUrl] = useState(
    lanUrls[0] || window.location.origin
  );
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);

  const joinUrl = `${selectedUrl.replace(/\/$/, '')}/?join=${encodeURIComponent(tableCode)}`;

  useEffect(() => {
    QRCode.toDataURL(joinUrl, { width: 260, margin: 1 })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [joinUrl]);

  function copyLink() {
    navigator.clipboard.writeText(joinUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-[#141821] border border-slate-700/80 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-[#10131b]">
          <div className="flex items-center gap-2">
            <QrCode className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="text-sm font-bold text-white">Convidar Jogadores (Rede Local)</h2>
              <p className="text-[11px] text-slate-400">{tableName}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-center">
          <div className="inline-flex flex-col items-center gap-1 px-6 py-2.5 rounded-xl bg-amber-500/15 border border-amber-500/40">
            <span className="text-[10px] uppercase tracking-widest text-amber-300 font-bold">
              Código da Mesa
            </span>
            <span className="text-2xl font-black font-mono tracking-widest text-amber-400">
              {tableCode}
            </span>
          </div>

          {qrDataUrl && (
            <div className="flex justify-center">
              <div className="p-3 bg-white rounded-2xl shadow-lg">
                <img src={qrDataUrl} alt="QR Code da Mesa" className="w-52 h-52" />
              </div>
            </div>
          )}

          <p className="text-xs text-slate-300">
            Conecte os smartphones na <strong>mesma rede Wi-Fi / Hotspot</strong> e aponte a câmera para o QR Code acima.
          </p>

          {lanUrls.length > 1 && (
            <div className="text-left">
              <label className="text-[11px] text-slate-400 block mb-1">Endereço da Rede Local:</label>
              <select
                value={selectedUrl}
                onChange={(e) => setSelectedUrl(e.target.value)}
                className="w-full rounded-lg bg-[#0b0e14] border border-slate-700 px-2.5 py-1.5 text-xs font-mono text-white"
              >
                {lanUrls.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex items-center gap-2 rounded-xl bg-[#0b0e14] border border-slate-800 px-3 py-2 text-left">
            <Wifi className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="text-[11px] font-mono text-slate-300 truncate flex-1">{joinUrl}</span>
            <button
              type="button"
              onClick={copyLink}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-semibold flex items-center gap-1 shrink-0"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copiado' : 'Copiar'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
