import React, { useMemo, useState } from 'react';
import { Check, Copy, Search, Sparkles, X } from 'lucide-react';
import {
  CATALOG_CONCEPTS,
  CATEGORIES,
  type CatalogConcept,
  type StageId,
} from '../catalog/catalogData';
import { STAGES } from '../catalog/stageMeta';
import { BUILT_CONCEPT_MAP } from '../concepts';
import { BUILT_AUDIO_MAP } from '../concepts/audio';
import { BUILT_3D_MAP } from '../concepts/diorama3d';
import { BUILT_PROFILER_MAP } from '../concepts/profiler';
import { BUILT_UINET_MAP } from '../concepts/uinet';

interface AtlasDrawerProps {
  open: boolean;
  onClose: () => void;
  onJumpToBuiltConcept: (conceptId: string) => void;
}

export const AtlasDrawer: React.FC<AtlasDrawerProps> = ({
  open,
  onClose,
  onJumpToBuiltConcept,
}) => {
  const [query, setQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<StageId | 'all'>('all');
  const [previewConcept, setPreviewConcept] = useState<CatalogConcept | null>(null);
  const [copied, setCopied] = useState(false);

  const isConceptBuilt = (id: string) =>
    BUILT_CONCEPT_MAP.has(id) ||
    BUILT_UINET_MAP.has(id) ||
    BUILT_3D_MAP.has(id) ||
    BUILT_AUDIO_MAP.has(id) ||
    BUILT_PROFILER_MAP.has(id);
  const builtCount =
    BUILT_CONCEPT_MAP.size +
    BUILT_UINET_MAP.size +
    BUILT_3D_MAP.size +
    BUILT_AUDIO_MAP.size +
    BUILT_PROFILER_MAP.size;

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CATEGORIES.filter((cat) => stageFilter === 'all' || cat.stage === stageFilter)
      .map((cat) => {
        const items = CATALOG_CONCEPTS.filter(
          (c) =>
            c.category === cat.id &&
            (!q || c.title.toLowerCase().includes(q) || cat.name.toLowerCase().includes(q))
        );
        return { cat, items };
      })
      .filter((g) => g.items.length > 0);
  }, [query, stageFilter]);

  if (!open) return null;

  const handleCopyPlannedPrompt = (concept: CatalogConcept) => {
    const prompt = `Explain and implement "${concept.title}" in our game — include clean parameter tuning knobs and a debug visualization so we can compare it ON vs OFF.`;
    navigator.clipboard?.writeText(prompt).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="atlas-backdrop" onClick={onClose}>
      <div className="atlas-modal" onClick={(e) => e.stopPropagation()}>
        <div className="atlas-header">
          <div>
            <div className="atlas-eyebrow">
              THE PERIODIC TABLE OF GAME DEV · {builtCount} / {CATALOG_CONCEPTS.length} PLAYABLE
            </div>
            <h2 className="atlas-title">GameDev Atlas — 16 Categories, 5 Shared Stages</h2>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close Atlas">
            <X size={18} />
          </button>
        </div>

        {/* Stage filter chips + search */}
        <div className="atlas-toolbar">
          <div className="atlas-search">
            <Search size={14} />
            <input
              type="text"
              placeholder="Search all 309 concepts (e.g. coyote, rollback, PBR, HRTF)..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div className="atlas-stage-pills">
            <button
              className={`stage-pill ${stageFilter === 'all' ? 'stage-pill--active' : ''}`}
              onClick={() => setStageFilter('all')}
            >
              All 5 Stages
            </button>
            {STAGES.map((st) => (
              <button
                key={st.id}
                className={`stage-pill ${stageFilter === st.id ? 'stage-pill--active' : ''}`}
                onClick={() => setStageFilter(st.id)}
              >
                {st.name.split('·')[1]?.trim() ?? st.name}
                {st.status === 'playable' ? (
                  <span className="pill-dot pill-dot--live" />
                ) : (
                  <span className="pill-dot" />
                )}
              </button>
            ))}
          </div>
        </div>

        {/* 16-category grid */}
        <div className="atlas-body">
          <div className="atlas-grid">
            {grouped.map(({ cat, items }) => {
              const catBuilt = items.filter((i) => isConceptBuilt(i.id)).length;
              return (
                <div
                  key={cat.id}
                  className="atlas-col"
                  style={{ '--cat-color': cat.color } as React.CSSProperties}
                >
                  <div className="atlas-col-header">
                    <span className="atlas-col-swatch" />
                    <span className="atlas-col-name">{cat.name}</span>
                    <span className="atlas-col-count">
                      {catBuilt}/{items.length}
                    </span>
                  </div>
                  <div className="atlas-cells">
                    {items.map((item) => {
                      const isBuilt = isConceptBuilt(item.id);
                      const isPreview = previewConcept?.id === item.id;
                      return (
                        <button
                          key={item.id}
                          className={`atlas-cell ${isBuilt ? 'atlas-cell--built' : 'atlas-cell--planned'} ${isPreview ? 'atlas-cell--selected' : ''}`}
                          onClick={() => {
                            if (isBuilt) {
                              onJumpToBuiltConcept(item.id);
                              onClose();
                            } else {
                              setPreviewConcept(item);
                            }
                          }}
                        >
                          <span className="atlas-cell-dot" />
                          <span className="atlas-cell-label">{item.title}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Preview footer for planned concepts */}
          {previewConcept && (
            <div className="atlas-preview-bar">
              <div>
                <div className="atlas-preview-meta">
                  PLANNED MODULE · TARGET:{' '}
                  {STAGES.find((s) => s.id === previewConcept.stage)?.name.toUpperCase()}
                </div>
                <div className="atlas-preview-title">{previewConcept.title}</div>
              </div>
              <div className="atlas-preview-actions">
                <button
                  className="preset-btn preset-btn--active"
                  onClick={() => handleCopyPlannedPrompt(previewConcept)}
                >
                  {copied ? (
                    <>
                      <Check size={13} /> Copied Prompt
                    </>
                  ) : (
                    <>
                      <Sparkles size={13} /> Copy Build Prompt
                    </>
                  )}
                </button>
                <button className="icon-btn" onClick={() => setPreviewConcept(null)}>
                  <X size={14} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
