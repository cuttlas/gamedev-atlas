import React from 'react';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import { soundEngine } from '../engine/audio';
import type { KnobParamDef } from '../engine/types';

interface KnobProps {
  def: KnobParamDef;
  value: number;
  accent: string;
  compact?: boolean;
  onChange: (next: number) => void;
}

export const Knob: React.FC<KnobProps> = ({
  def,
  value,
  accent,
  compact = false,
  onChange,
}) => {
  const range = Math.max(0.0001, def.max - def.min);
  const pct = ((value - def.min) / range) * 100;
  const defaultPct = ((def.defaultValue - def.min) / range) * 100;
  const isModified = Math.abs(value - def.defaultValue) > 0.0001;

  const formatVal = (v: number) => {
    if (def.format) return def.format(v);
    const rounded = Number.isInteger(def.step) ? Math.round(v) : Number(v.toFixed(1));
    return `${rounded}${def.unit}`;
  };

  const commit = (raw: number) => {
    const clamped = Math.max(def.min, Math.min(def.max, raw));
    const stepped = Math.round(clamped / def.step) * def.step;
    const clean = Number(stepped.toFixed(4));
    if (clean !== value) {
      soundEngine.playKnobTick((clean - def.min) / range);
      onChange(clean);
    }
  };

  return (
    <div
      className={`param-slider ${compact ? 'param-slider--compact' : ''}`}
      style={{ '--slider-accent': accent } as React.CSSProperties}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="param-slider-top">
        <span className="param-slider-label">{def.label}</span>
        <div className="param-slider-right">
          <span className="param-slider-val">{formatVal(value)}</span>
          {!compact && isModified && (
            <button
              className="param-reset-btn"
              onClick={(e) => {
                commit(def.defaultValue);
                e.currentTarget.blur();
              }}
              title={`Reset to default (${formatVal(def.defaultValue)})`}
            >
              <RotateCcw size={11} />
            </button>
          )}
        </div>
      </div>

      <div className="param-slider-row">
        {!compact && (
          <button
            className="param-step-btn"
            onClick={(e) => {
              commit(value - def.step);
              e.currentTarget.blur();
            }}
            disabled={value <= def.min}
            aria-label={`Decrease ${def.label}`}
          >
            <Minus size={12} />
          </button>
        )}

        <div className="param-track-wrap">
          {/* Default value tick mark */}
          <span
            className="param-default-tick"
            style={{ left: `${defaultPct}%` }}
            title={`Default: ${formatVal(def.defaultValue)}`}
          />
          <input
            type="range"
            className="param-range-input"
            min={def.min}
            max={def.max}
            step={def.step}
            value={value}
            style={{
              background: `linear-gradient(to right, ${accent} 0%, ${accent} ${pct}%, #090c17 ${pct}%, #090c17 100%)`,
            }}
            onChange={(e) => commit(parseFloat(e.target.value))}
            onPointerUp={(e) => e.currentTarget.blur()}
            onKeyDown={(e) => {
              if (e.key.startsWith('Arrow') || e.code === 'Space') {
                e.preventDefault();
                e.currentTarget.blur();
              }
            }}
          />
        </div>

        {!compact && (
          <button
            className="param-step-btn"
            onClick={(e) => {
              commit(value + def.step);
              e.currentTarget.blur();
            }}
            disabled={value >= def.max}
            aria-label={`Increase ${def.label}`}
          >
            <Plus size={12} />
          </button>
        )}
      </div>
    </div>
  );
};
