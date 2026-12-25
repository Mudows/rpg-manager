import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { DiceRollPayload } from '../types';
import {
  getSharedDieEngine,
  getTargetQuaternionForFrontFace,
  renderDieFrameToCanvas,
} from '../lib/dice3dRenderer';

// Track which roll IDs have already played their animation in this browser session
const animatedRollIds = new Set<string>();

interface InlineDice3DRowProps {
  roll: DiceRollPayload;
  outcomeBadgeClass: string;
}

export const InlineDice3DRow: React.FC<InlineDice3DRowProps> = ({
  roll,
  outcomeBadgeClass,
}) => {
  const isFreshDigitalRoll =
    roll.inputMode === 'digital' &&
    roll.rawDice.length > 0 &&
    !animatedRollIds.has(roll.id) &&
    Date.now() - new Date(roll.timestamp).getTime() < 8000;

  const [isRolling, setIsRolling] = useState(isFreshDigitalRoll);
  const [snapshots, setSnapshots] = useState<Record<number, string> | null>(null);
  const [settledFlags, setSettledFlags] = useState<boolean[]>(() =>
    roll.rawDice.map(() => !isFreshDigitalRoll)
  );
  const canvasRefs = useRef<(HTMLCanvasElement | null)[]>([]);

  useEffect(() => {
    let cancelled = false;
    let rafId = 0;

    getSharedDieEngine()
      .then((engine) => {
        if (cancelled) return;
        setSnapshots(engine.staticSnapshots);

        if (!isFreshDigitalRoll) {
          setIsRolling(false);
          setSettledFlags(roll.rawDice.map(() => true));
          return;
        }

        animatedRollIds.add(roll.id);

        // Per-die animation state with staggered settle times (like dice.run!)
        const startTime = performance.now();
        const dieStates = roll.rawDice.map((face, idx) => ({
          face,
          quat: new THREE.Quaternion().setFromEuler(
            new THREE.Euler(
              Math.random() * Math.PI * 2,
              Math.random() * Math.PI * 2,
              Math.random() * Math.PI * 2
            )
          ),
          targetQuat: getTargetQuaternionForFrontFace(face),
          spinSpeed: new THREE.Vector3(
            (Math.random() > 0.5 ? 1 : -1) * (9 + Math.random() * 6),
            (Math.random() > 0.5 ? 1 : -1) * (9 + Math.random() * 6),
            (Math.random() > 0.5 ? 1 : -1) * (5 + Math.random() * 4)
          ),
          settleStartMs: 520 + idx * 170,
          settleEndMs: 880 + idx * 170,
          settled: false,
        }));

        let lastTime = startTime;

        const animate = (now: number) => {
          if (cancelled) return;
          const dt = Math.min(0.05, (now - lastTime) / 1000);
          lastTime = now;
          const elapsed = now - startTime;

          let allSettled = true;
          let changedSettled = false;

          dieStates.forEach((ds, idx) => {
            const canvas = canvasRefs.current[idx];
            if (elapsed < ds.settleStartMs) {
              allSettled = false;
              const dq = new THREE.Quaternion().setFromEuler(
                new THREE.Euler(ds.spinSpeed.x * dt, ds.spinSpeed.y * dt, ds.spinSpeed.z * dt)
              );
              ds.quat.premultiply(dq);
            } else if (elapsed < ds.settleEndMs) {
              allSettled = false;
              const t = (elapsed - ds.settleStartMs) / (ds.settleEndMs - ds.settleStartMs);
              // Ease-out slerp with a crisp settle
              ds.quat.slerp(ds.targetQuat, Math.min(1, dt * (10 + t * 20)));
            } else {
              ds.quat.copy(ds.targetQuat);
              if (!ds.settled) {
                ds.settled = true;
                changedSettled = true;
              }
            }

            if (canvas) {
              renderDieFrameToCanvas(engine, canvas, ds.quat);
            }
          });

          if (changedSettled) {
            setSettledFlags(dieStates.map((d) => d.settled));
          }

          if (allSettled) {
            setIsRolling(false);
            return;
          }

          rafId = requestAnimationFrame(animate);
        };

        rafId = requestAnimationFrame(animate);
      })
      .catch(() => {
        if (!cancelled) setIsRolling(false);
      });

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [roll.id]);

  return (
    <div className="space-y-2 pt-1">
      {/* Ordered horizontal row of 3D dice separated by '+' (dice.run style!) */}
      <div className="rounded-xl bg-[#0b0e14] border border-slate-800/90 px-3 py-2.5 flex items-center justify-center flex-wrap gap-y-2 gap-x-1.5">
        {roll.rawDice.map((face, idx) => {
          const settled = settledFlags[idx] ?? !isRolling;
          const staticSrc = snapshots?.[face];
          return (
            <React.Fragment key={idx}>
              {idx > 0 && (
                <span className="text-slate-500 font-mono font-bold text-sm select-none px-0.5">
                  +
                </span>
              )}
              <div
                className="relative w-12 h-12 sm:w-14 sm:h-14 flex items-center justify-center shrink-0"
                title={settled ? `Dado ${idx + 1}: ${face}` : 'Rolando...'}
              >
                {isRolling && !settled ? (
                  <canvas
                    ref={(el) => {
                      canvasRefs.current[idx] = el;
                    }}
                    width={112}
                    height={112}
                    className="w-full h-full"
                  />
                ) : staticSrc ? (
                  <img
                    src={staticSrc}
                    alt={`d6: ${face}`}
                    className="w-full h-full object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.45)]"
                  />
                ) : (
                  <span className="w-10 h-10 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center font-mono font-black text-base text-slate-100">
                    {isRolling ? '?' : face}
                  </span>
                )}
              </div>
            </React.Fragment>
          );
        })}

        {/* '= ?' while rolling -> '= Total' when settled */}
        <div className="flex items-center gap-1.5 pl-1.5 ml-0.5 border-l border-slate-800">
          <span className="text-slate-500 font-mono font-bold text-sm">=</span>
          <span
            className={`font-mono font-black text-xl min-w-[2rem] text-center transition-colors ${
              isRolling ? 'text-slate-500 animate-pulse' : 'text-amber-400'
            }`}
          >
            {isRolling ? '?' : roll.total}
          </span>
        </div>
      </div>

      {/* Outcome pill */}
      {!isRolling && roll.outcomeLabel && (
        <div className="flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center px-2.5 py-1 rounded-lg border text-xs font-bold ${outcomeBadgeClass}`}
          >
            {roll.outcomeLabel}
          </span>
        </div>
      )}
    </div>
  );
};
