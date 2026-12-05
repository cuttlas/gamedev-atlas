import React from 'react';
import { soundEngine } from '../engine/audio';
import type { PedalConfig } from '../engine/types';
import type { PlatformerConceptModule } from '../stages/platformer/api';
import { Knob } from './Knob';

interface PedalProps {
  mod: PlatformerConceptModule<any>;
  config: PedalConfig;
  selected: boolean;
  isSolo: boolean;
  anySolo: boolean;
  bypassAll: boolean;
  readout?: string | null;
  onSelect: () => void;
  onToggle: () => void;
  onSolo: () => void;
  onParamChange: (paramId: string, val: number) => void;
}

export const Pedal: React.FC<PedalProps> = ({
  mod,
  config,
  selected,
  isSolo,
  anySolo,
  bypassAll,
  readout,
  onSelect,
  onToggle,
  onSolo,
  onParamChange,
}) => {
  const effectivelyOn = !bypassAll && (anySolo ? isSolo : config.enabled);

  return (
    <div
      className={`pedal ${selected ? 'pedal--selected' : ''} ${effectivelyOn ? 'pedal--on' : 'pedal--off'}`}
      style={{ '--pedal-accent': mod.color } as React.CSSProperties}
      onClick={onSelect}
    >
      {/* Enamel header bar */}
      <div className="pedal-header">
        <span className={`pedal-led ${effectivelyOn ? 'pedal-led--lit' : ''}`} />
        <span className="pedal-name">{mod.shortName}</span>
        <div className="pedal-mixer" onClick={(e) => e.stopPropagation()}>
          <button
            className={`mixer-btn ${isSolo ? 'mixer-btn--solo' : ''}`}
            onClick={() => {
              soundEngine.playStomp(!isSolo);
              onSolo();
            }}
            title="Solo this pedal (Focus Mode)"
          >
            S
          </button>
          <button
            className={`mixer-btn ${!config.enabled ? 'mixer-btn--muted' : ''}`}
            onClick={() => {
              soundEngine.playStomp(!config.enabled);
              onToggle();
            }}
            title="Mute / Bypass this pedal"
          >
            M
          </button>
        </div>
      </div>

      {/* Sliders */}
      <div className="pedal-knobs">
        {mod.params.map((p) => (
          <Knob
            key={p.id}
            def={p}
            value={config.params[p.id] ?? p.defaultValue}
            accent={effectivelyOn ? mod.color : '#6B6258'}
            compact
            onChange={(val) => onParamChange(p.id, val)}
          />
        ))}
      </div>

      {/* Live readout strip */}
      <div className="pedal-readout">
        <span>{effectivelyOn && readout ? readout : bypassAll ? 'BYPASSED' : 'OFF'}</span>
      </div>

      {/* Physical stomp footswitch */}
      <button
        className={`pedal-stomp ${effectivelyOn ? 'pedal-stomp--engaged' : ''}`}
        onClick={(e) => {
          e.stopPropagation();
          soundEngine.playStomp(!config.enabled);
          onToggle();
        }}
        title="Click to stomp pedal ON / OFF"
      >
        <span className="stomp-ring">
          <span className="stomp-cap" />
        </span>
      </button>
    </div>
  );
};
