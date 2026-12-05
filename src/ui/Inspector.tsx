import React, { useState } from 'react';
import { Check, Copy, Sparkles } from 'lucide-react';
import { CATEGORIES } from '../catalog/catalogData';
import type { PlatformerConceptModule } from '../stages/platformer/api';

interface InspectorProps {
  mod: PlatformerConceptModule<any>;
  isOn: boolean;
  isSolo: boolean;
  readout: string | null;
}

export const Inspector: React.FC<InspectorProps> = ({ mod, isOn, isSolo, readout }) => {
  const [copied, setCopied] = useState(false);
  const category = CATEGORIES.find((c) => c.id === mod.category);

  const handleCopy = () => {
    navigator.clipboard?.writeText(mod.explainer.promptTip).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <aside className="inspector-card">
      <div className="inspector-top">
        <span
          className="inspector-cat-pill"
          style={{ backgroundColor: mod.color }}
        >
          {category?.name ?? mod.category}
        </span>
        <span className="inspector-status">
          {isSolo ? 'SOLO FOCUS' : isOn ? 'ENGAGED' : 'BYPASSED'}
        </span>
      </div>

      <div className="inspector-title-row">
        <h2 className="inspector-title">{mod.shortName}</h2>
        {readout && (
          <span className="inspector-live-chip">{readout}</span>
        )}
      </div>

      <div className="inspector-section">
        <h4>What you feel</h4>
        <p>{mod.explainer.whatYouFeel}</p>
      </div>

      <div className="inspector-section">
        <h4>Why it works</h4>
        <p>{mod.explainer.whyItWorks}</p>
      </div>

      <div className="inspector-try">
        <h4>Try this now</h4>
        <p>{mod.explainer.tryThis}</p>
      </div>

      <div className="inspector-examples">
        {mod.explainer.examples.map((ex) => (
          <span key={ex} className="example-tag">
            {ex}
          </span>
        ))}
      </div>

      <div className="inspector-prompt">
        <div className="prompt-header">
          <span>
            <Sparkles size={12} /> Prompting Vocabulary
          </span>
          <button className="copy-btn" onClick={handleCopy}>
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
  );
};
