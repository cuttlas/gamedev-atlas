import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CATEGORIES } from '../catalog/catalogData';
import { BUILT_AUDIO_CONCEPTS } from '../concepts/audio';
import { soundEngine } from '../engine/audio';
import type { PedalConfig } from '../engine/types';
import { AudioStudioStage } from '../stages/audio/AudioStudioStage';
import type { AudioConceptModule } from '../stages/audio/types';
import { Knob } from './Knob';

interface AudioStudioStudyViewProps {
  mod: AudioConceptModule;
  config: PedalConfig;
  muted: boolean;
  onBackToMenu: () => void;
  onSelectConcept: (id: string) => void;
  onToggleEnabled: () => void;
  onParamChange: (paramId: string, val: number) => void;
  onToggleMute: () => void;
}

export const AudioStudioStudyView: React.FC<AudioStudioStudyViewProps> = ({
  mod,
  config,
  muted,
  onBackToMenu,
  onSelectConcept,
  onToggleEnabled,
  onParamChange,
  onToggleMute,
}) => {
  const [xray, setXray] = useState(true);
  const [resetSignal, setResetSignal] = useState(0);
  const [readout, setReadout] = useState<string>('CLICK START AUDIO');
  const [copied, setCopied] = useState(false);

  const currentIdx = BUILT_AUDIO_CONCEPTS.findIndex((c) => c.id === mod.id);
  const prevConcept =
    BUILT_AUDIO_CONCEPTS[
      (currentIdx - 1 + BUILT_AUDIO_CONCEPTS.length) % BUILT_AUDIO_CONCEPTS.length
    ];
  const nextConcept =
    BUILT_AUDIO_CONCEPTS[(currentIdx + 1) % BUILT_AUDIO_CONCEPTS.length];

  const category = CATEGORIES.find((c) => c.id === mod.category);

  const handleCopyPrompt = () => {
    navigator.clipboard?.writeText(mod.explainer.promptTip).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="study-shell">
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
              W4 · {currentIdx + 1} / {BUILT_AUDIO_CONCEPTS.length} · {mod.shortName}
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
            className={`tool-toggle ${xray ? 'tool-toggle--active' : ''}`}
            onClick={() => {
              soundEngine.playStomp(!xray);
              setXray((v) => !v);
            }}
            title="Show acoustic X-Ray overlay"
          >
            <Eye size={14} />
            <span>X-Ray</span>
          </button>

          <button
            className="tool-toggle"
            onClick={() => setResetSignal((n) => n + 1)}
            title="Reset audio studio"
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

      <div className="study-body">
        <div className="study-stage-col">
          <div className="study-canvas-wrap">
            <AudioStudioStage
              conceptId={mod.id}
              enabled={config.enabled}
              params={config.params}
              xray={xray}
              muted={muted}
              resetSignal={resetSignal}
              onReadout={setReadout}
            />
          </div>

          <div
            className="study-control-bench"
            style={{ '--pedal-accent': mod.color } as React.CSSProperties}
          >
            <div className="bench-power-block">
              <button
                className={`bench-switch ${config.enabled ? 'bench-switch--on' : ''}`}
                onClick={() => {
                  soundEngine.playStomp(!config.enabled);
                  onToggleEnabled();
                }}
              >
                <span className={`bench-led ${config.enabled ? 'bench-led--lit' : ''}`} />
                <div className="bench-switch-text">
                  <span className="bench-switch-state">
                    {config.enabled ? 'ENABLED' : 'DISABLED'}
                  </span>
                  <span className="bench-switch-sub">
                    {config.enabled ? 'Click to compare dry/raw audio' : 'Click to turn effect ON'}
                  </span>
                </div>
              </button>
            </div>

            <div className="bench-knobs-block">
              <span className="bench-section-label">TUNE PARAMETERS</span>
              <div className="bench-knobs-row">
                {mod.params.map((p) => (
                  <Knob
                    key={p.id}
                    def={p}
                    value={config.params[p.id] ?? p.defaultValue}
                    accent={config.enabled ? mod.color : '#647099'}
                    onChange={(val) => onParamChange(p.id, val)}
                  />
                ))}
              </div>
            </div>

            <div className="bench-telemetry-block">
              <span className="bench-section-label">LIVE TELEMETRY</span>
              <div className={`bench-readout ${config.enabled ? 'bench-readout--live' : ''}`}>
                {readout}
              </div>
            </div>
          </div>
        </div>

        <aside className="study-guide-pane">
          <div className="guide-header">
            <span
              className="inspector-cat-pill"
              style={{ backgroundColor: mod.color }}
            >
              {category?.name ?? mod.category}
            </span>
            <span className="guide-stage-tag">World 04 · Spatial Audio Studio</span>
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
