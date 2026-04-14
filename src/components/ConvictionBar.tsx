import React from 'react';
import { getConvictionLevel, getConvictionLabel } from '@/lib/formatters';

interface ConvictionBarProps {
  percent: number;
}

export default function ConvictionBar({ percent }: ConvictionBarProps) {
  const level = getConvictionLevel(percent);
  const label = getConvictionLabel(percent);

  const colorClasses = {
    low: 'conviction-low',
    med: 'conviction-med',
    high: 'conviction-high',
  };

  const textClasses = {
    low: 'text-muted-foreground',
    med: 'text-warning',
    high: 'text-primary',
  };

  const widthPercent = Math.min(percent * 10, 100);

  return (
    <div className="flex items-center gap-1.5">
      <div className="h-1.5 w-10 rounded-full surface-3 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${colorClasses[level]}`}
          style={{ width: `${widthPercent}%` }}
        />
      </div>
      <span className={`text-[9px] font-mono font-bold ${textClasses[level]}`}>
        {percent > 0 ? `${percent.toFixed(1)}%` : label}
      </span>
    </div>
  );
}
