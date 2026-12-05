import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Copy,
  Eye,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CATEGORIES } from '../catalog/catalogData';
import { BUILT_PLATFORMER_CONCEPTS } from '../concepts';
import { soundEngine } from '../engine/audio';
import type { PedalConfig } from '../engine/types';
import type { PlatformerConceptModule } from '../stages/platformer/api';
import { Knob } from './Knob';
import { StageCanvas } from './StageCanvas';

interface ConceptStudyViewProps {
  mod: PlatformerConceptModule<any>;
  config: PedalConfig;
  muted: boolean;
  onBackToMenu: () => void;
  onSelectConcept: (id: string) => void;
  onToggleEnabled: () => void;
  onParamChange: (paramId: string, val: number) => void;
  onToggleMute: () => void;
}

export const ConceptStudyView: React.FC<ConceptStudyViewProps> = ({
  mod,
  config,
  muted,
  onBackToMenu,
  onSelectConcept,
  onToggleEnabled,
  onParamChange,
  onToggleMute,
}) => {
  const [bypassAll, setBypassAll] = useState(false);
  const [xray, setXray] = useState(true);
  const [abTwin, setAbTwin] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const [readouts, setReadouts] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);

  const currentIdx = BUILT_PLATFORMER_CONCEPTS.findIndex((c) => c.id === mod.id);
  const prevConcept =
    BUILT_PLATFORMER_CONCEPTS[
      (currentIdx - 1 + BUILT_PLATFORMER_CONCEPTS.length) % BUILT_PLATFORMER_CONCEPTS.length
    ];
  const nextConcept =
    BUILT_PLATFORMER_CONCEPTS[(currentIdx + 1) % BUILT_PLATFORMER_CONCEPTS.length];

  const category = CATEGORIES.find((c) => c.id === mod.category);
  const effectivelyOn = !bypassAll && config.enabled;

  // Isolate ONLY this concept in the stage simulation (preserve default params for inactive concepts)
  const isolatedPedals = useMemo(() => {
    const map: Record<string, PedalConfig> = {};
    for (const c of BUILT_PLATFORMER_CONCEPTS) {
      if (c.id === mod.id) {
        map[c.id] = config;
      } else {
        const defaults: Record<string, number> = {};
        for (const p of c.params) defaults[p.id] = p.defaultValue;
        map[c.id] = { enabled: false, params: defaults };
      }
    }
    return map;
  }, [mod.id, config]);

  const handleCopyPrompt = () => {
    navigator.clipboard?.writeText(mod.explainer.promptTip).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const readout = readouts[mod.id] ?? null;

  return (
    <div className="study-shell">
      {/* Clean Study Topbar */}
      <header className="topbar">
        <div className="topbar-left">
          <button
            className="atlas-trigger"
            onClick={() => {
              soundEngine.playStomp(false);
              onBackToMenu();
            }}
          >
            <ArrowLeft size={15} />
            <span>All Concepts</span>
          </button>

          <div className="study-nav-stepper">
            <button
              className="stepper-btn"
              onClick={() => {
                soundEngine.playStomp(true);
                onSelectConcept(prevConcept.id);
              }}
              title={`Previous: ${prevConcept.shortName}`}
            >
              <ChevronLeft size={14} />
            </button>
            <span className="stepper-label">
              {currentIdx + 1} / {BUILT_PLATFORMER_CONCEPTS.length} · {mod.shortName}
            </span>
            <button
              className="stepper-btn"
              onClick={() => {
                soundEngine.playStomp(true);
                onSelectConcept(nextConcept.id);
              }}
              title={`Next: ${nextConcept.shortName}`}
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>

        <div className="topbar-right">
          <button
            className={`tool-toggle ${abTwin ? 'tool-toggle--active' : ''}`}
            onClick={() => {
              soundEngine.playStomp(!abTwin);
              setAbTwin((v) => !v);
            }}
            title="Compare Raw (left) vs Active (right) side-by-side"
          >
            <Columns2 size={14} />
            <span>A/B Twin</span>
          </button>

          <button
            className={`tool-toggle ${xray ? 'tool-toggle--active' : ''}`}
            onClick={() => {
              soundEngine.playStomp(!xray);
              setXray((v) => !v);
            }}
            title="Show debug X-Ray overlay (Shortcut: X)"
          >
            <Eye size={14} />
            <span>X-Ray</span>
          </button>

          <button
            className="tool-toggle"
            onClick={() => setResetSignal((n) => n + 1)}
            title="Reset scene (Shortcut: R)"
          >
            <RotateCcw size={14} />
            <span>Reset</span>
          </button>

          <button
            className="icon-btn"
            onClick={onToggleMute}
            title={muted ? 'Unmute audio' : 'Mute audio'}
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
        </div>
      </header>

      {/* Main 2-Column Focused Study Workspace */}
      <div className="study-body">
        {/* Left: Dedicated Scene + Single-Concept Control Bench */}
        <div className="study-stage-col">
          <div className="study-canvas-wrap">
            <StageCanvas
              sceneId={mod.id}
              pedals={isolatedPedals}
              soloId={null}
              bypassAll={bypassAll}
              xray={xray}
              abTwin={abTwin}
              activeLabel={`${mod.shortName.toUpperCase()} ON`}
              offWhisper={`${mod.shortName} is OFF — flip the switch below to feel the difference.`}
              resetSignal={resetSignal}
              onReadouts={setReadouts}
              onBypassChange={setBypassAll}
              onToggleXray={() => setXray((v) => !v)}
            />
          </div>

          {/* Focused Single-Concept Control Strip */}
          <div
            className="study-control-bench"
            style={{ '--pedal-accent': mod.color } as React.CSSProperties}
          >
            {/* Big unmistakable ON / OFF toggle */}
            <div className="bench-power-block">
              <button
                className={`bench-switch ${effectivelyOn ? 'bench-switch--on' : ''}`}
                onClick={() => {
                  soundEngine.playStomp(!config.enabled);
                  onToggleEnabled();
                }}
              >
                <span className={`bench-led ${effectivelyOn ? 'bench-led--lit' : ''}`} />
                <div className="bench-switch-text">
                  <span className="bench-switch-state">
                    {bypassAll ? 'BYPASSED (TAB)' : config.enabled ? 'ENABLED' : 'DISABLED'}
                  </span>
                  <span className="bench-switch-sub">
                    {config.enabled ? 'Click to test raw physics' : 'Click to turn concept ON'}
                  </span>
                </div>
              </button>
            </div>

            {/* Only this concept's tuning sliders */}
            <div className="bench-knobs-block">
              <span className="bench-section-label">TUNE PARAMETERS</span>
              <div className="bench-knobs-row">
                {mod.params.map((p) => (
                  <Knob
                    key={p.id}
                    def={p}
                    value={config.params[p.id] ?? p.defaultValue}
                    accent={effectivelyOn ? mod.color : '#647099'}
                    onChange={(val) => onParamChange(p.id, val)}
                  />
                ))}
              </div>
            </div>

            {/* Live telemetry readout */}
            <div className="bench-telemetry-block">
              <span className="bench-section-label">LIVE TELEMETRY</span>
              <div className={`bench-readout ${effectivelyOn ? 'bench-readout--live' : ''}`}>
                {effectivelyOn && readout ? readout : 'OFF'}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Spacious, Full-Height Cream Paper Study Guide */}
        <aside className="study-guide-pane">
          <div className="guide-header">
            <span
              className="inspector-cat-pill"
              style={{ backgroundColor: mod.color }}
            >
              {category?.name ?? mod.category}
            </span>
            <span className="guide-stage-tag">Stage 1 · Platformer</span>
          </div>

          <h1 className="guide-title">{mod.shortName}</h1>

          <div className="guide-try-card">
            <h3>Try this in the scene</h3>
            <p>{mod.explainer.tryThis}</p>
          </div>

          <div className="guide-block">
            <h3>What you feel</h3>
            <p>{mod.explainer.whatYouFeel}</p>
          </div>

          <div className="guide-block">
            <h3>Why it works</h3>
            <p>{mod.explainer.whyItWorks}</p>
          </div>

          <div className="guide-block">
            <h3>Where you’ve felt it</h3>
            <div className="guide-examples">
              {mod.explainer.examples.map((ex) => (
                <span key={ex} className="guide-example-pill">
                  {ex}
                </span>
              ))}
            </div>
          </div>

          <div className="guide-prompt-card">
            <div className="prompt-header">
              <span>
                <Sparkles size={13} /> How to prompt for this
              </span>
              <button className="copy-btn" onClick={handleCopyPrompt}>
                {copied ? (
                  <>
                    <Check size={12} /> Copied
                  </>
                ) : (
                  <>
                    <Copy size={12} /> Copy Prompt
                  </>
                )}
              </button>
            </div>
            <code>{mod.explainer.promptTip}</code>
          </div>
        </aside>
      </div>
    </div>
  );
};
