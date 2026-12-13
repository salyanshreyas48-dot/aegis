/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

interface ScoreRingProps {
  score: number;
  isPreview?: boolean;
  isSenior?: boolean;
  size?: 'sm' | 'md' | 'lg';
  label?: string;
}

export const ScoreRing: React.FC<ScoreRingProps> = ({
  score,
  isPreview = false,
  isSenior = false,
  size = 'md',
  label,
}) => {
  const clamped = Math.max(0, Math.min(100, Math.round(Number(score) || 0)));

  const dimensions =
    size === 'sm'
      ? { box: 84, r: 34, stroke: 7, scoreText: 'text-lg', subText: 'text-[10px]' }
      : size === 'lg'
      ? { box: 132, r: 54, stroke: 10, scoreText: 'text-3xl', subText: 'text-xs' }
      : { box: 108, r: 44, stroke: 8, scoreText: isSenior ? 'text-2xl' : 'text-2xl', subText: 'text-[11px]' };

  const circumference = 2 * Math.PI * dimensions.r;
  const dashOffset = circumference - (clamped / 100) * circumference;

  const strokeClass = isPreview
    ? 'stroke-amber-500 dark:stroke-amber-400'
    : clamped >= 85
    ? 'stroke-emerald-600 dark:stroke-emerald-400'
    : clamped >= 65
    ? 'stroke-indigo-700 dark:stroke-indigo-400'
    : 'stroke-amber-600 dark:stroke-amber-400';

  const valueTextClass = isPreview
    ? 'text-amber-700 dark:text-amber-300'
    : clamped >= 85
    ? 'text-emerald-700 dark:text-emerald-300'
    : clamped >= 65
    ? 'text-indigo-700 dark:text-indigo-300'
    : 'text-amber-700 dark:text-amber-300';

  const center = dimensions.box / 2;

  return (
    <div className="inline-flex flex-col items-center gap-1.5 shrink-0">
      <div
        className="relative inline-flex items-center justify-center"
        style={{ width: dimensions.box, height: dimensions.box }}
        role="img"
        aria-label={`${label || (isPreview ? 'Preview score' : 'Score')}: ${clamped} out of 100`}
      >
        <svg
          width={dimensions.box}
          height={dimensions.box}
          viewBox={`0 0 ${dimensions.box} ${dimensions.box}`}
          className="-rotate-90"
          aria-hidden="true"
        >
          <circle
            cx={center}
            cy={center}
            r={dimensions.r}
            fill="none"
            strokeWidth={dimensions.stroke}
            className="stroke-slate-200 dark:stroke-slate-800"
          />
          <circle
            cx={center}
            cy={center}
            r={dimensions.r}
            fill="none"
            strokeWidth={dimensions.stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className={`${strokeClass} transition-[stroke-dashoffset] duration-700 ease-out`}
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center tabular-nums leading-none">
          <span className={`${dimensions.scoreText} font-extrabold ${valueTextClass}`}>
            {clamped}
          </span>
          <span className={`${dimensions.subText} font-semibold text-slate-500 dark:text-slate-400 mt-0.5`}>
            / 100
          </span>
        </div>
      </div>

      {label && (
        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 text-center">
          {label}
        </span>
      )}
    </div>
  );
};
