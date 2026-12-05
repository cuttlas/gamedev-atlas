import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Layers,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  CATALOG_CONCEPTS,
  CATEGORIES,
  type CatalogConcept,
  type StageId,
} from '../catalog/catalogData';
import { STAGES } from '../catalog/stageMeta';
import { BUILT_CONCEPT_MAP, BUILT_PLATFORMER_CONCEPTS } from '../concepts';
import { soundEngine } from '../engine/audio';
import { ConceptThumbnail } from './ConceptThumbnail';
import { HeroSceneBackdrop } from './HeroSceneBackdrop';

interface HomeMenuProps {
  exploredIds: string[];
  onSelectConcept: (conceptId: string) => void;
  onOpenSandbox: () => void;
}

export const HomeMenu: React.FC<HomeMenuProps> = ({
  exploredIds,
  onSelectConcept,
  onOpenSandbox,
}) => {
  const [catalogExpanded, setCatalogExpanded] = useState(false);
  const [query, setQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<StageId | 'all'>('all');
  const [previewConcept, setPreviewConcept] = useState<CatalogConcept | null>(null);
  const [copied, setCopied] = useState(false);

  const exploredSet = useMemo(() => new Set(exploredIds), [exploredIds]);
  const exploredBuiltCount = BUILT_PLATFORMER_CONCEPTS.filter((c) =>
    exploredSet.has(c.id)
  ).length;

  // Compute exact built / total counts per World (Stage)
  const worldStats = useMemo(() => {
    return STAGES.map((st, idx) => {
      const total = CATALOG_CONCEPTS.filter((c) => c.stage === st.id).length;
      const built = CATALOG_CONCEPTS.filter(
        (c) => c.stage === st.id && BUILT_CONCEPT_MAP.has(c.id)
      ).length;
      return {
        ...st,
        worldNum: `0${idx + 1}`,
        shortTitle: st.name.split('·')[1]?.trim() ?? st.name,
        total,
        built,
        pct: total > 0 ? Math.round((built / total) * 100) : 0,
      };
    });
  }, []);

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

  const handleWorldClick = (stageId: StageId) => {
    soundEngine.playStomp(true);
    if (catalogExpanded && stageFilter === stageId) {
      setCatalogExpanded(false);
    } else {
      setStageFilter(stageId);
      setCatalogExpanded(true);
    }
  };

  const handleCopyPlannedPrompt = (concept: CatalogConcept) => {
    const prompt = `Explain and implement "${concept.title}" in our game — include a dedicated micro-scene, parameter tuning knobs, and an ON/OFF comparison so we can feel the difference.`;
    navigator.clipboard?.writeText(prompt).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="home-shell">
      <div className="home-container">
        {/* Live Animated Game-World Hero Banner */}
        <header className="home-hero home-hero--live">
          <HeroSceneBackdrop />
          <div className="home-hero-content">
            <div className="home-eyebrow">
              PLAYABLE FIELD GUIDE · {BUILT_PLATFORMER_CONCEPTS.length} / {CATALOG_CONCEPTS.length}{' '}
              CONCEPTS PLAYABLE
            </div>
            <h1 className="home-title">GameDev Atlas</h1>
            <p className="home-subtitle">
              Pick one concept below to enter its dedicated playable scene, toggle it ON vs. OFF,
              tweak its parameters, and feel exactly what it does.
            </p>
          </div>

          <button
            className="sandbox-launch-btn home-hero-cta"
            onClick={() => {
              soundEngine.playPresetSnap();
              onOpenSandbox();
            }}
          >
            <Layers size={16} />
            <div className="sandbox-launch-text">
              <span>Full Sandbox Playground</span>
              <small>Combine all {BUILT_PLATFORMER_CONCEPTS.length} levers in one room</small>
            </div>
            <ArrowRight size={15} />
          </button>
        </header>

        {/* Section 1: Playable Lessons with Illustrated Cartridge Previews */}
        <section className="home-section">
          <div className="section-heading-row">
            <h2 className="section-heading">Playable Lessons · World 01</h2>
            <span className="progress-pill">
              <Check size={12} /> {exploredBuiltCount} / {BUILT_PLATFORMER_CONCEPTS.length} explored
            </span>
          </div>

          <div className="concept-card-grid">
            {BUILT_PLATFORMER_CONCEPTS.map((mod, idx) => {
              const cat = CATEGORIES.find((c) => c.id === mod.category);
              const isExplored = exploredSet.has(mod.id);
              return (
                <button
                  key={mod.id}
                  className={`lesson-card ${isExplored ? 'lesson-card--explored' : ''}`}
                  style={{ '--card-accent': mod.color } as React.CSSProperties}
                  onClick={() => {
                    soundEngine.playStomp(true);
                    onSelectConcept(mod.id);
                  }}
                >
                  <ConceptThumbnail conceptId={mod.id} accent={mod.color} />

                  <div className="lesson-card-body">
                    <div className="lesson-card-top">
                      <span className="lesson-index">0{idx + 1}</span>
                      <div className="lesson-badges">
                        {isExplored && (
                          <span className="explored-badge">
                            <Check size={10} /> Explored
                          </span>
                        )}
                        <span className="lesson-cat">{cat?.name ?? mod.category}</span>
                      </div>
                    </div>
                    <h3 className="lesson-title">{mod.shortName}</h3>
                    <p className="lesson-blurb">{mod.explainer.whatYouFeel}</p>
                    <div className="lesson-footer">
                      <span className="lesson-params">
                        {mod.params.map((p) => p.label).join(' · ')}
                      </span>
                      <span className="lesson-cta">
                        Study <ArrowRight size={13} />
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Section 2: 5-World Progress Strip + On-Demand 309-Concept Directory */}
        <section className="home-section">
          <div className="section-heading-row">
            <h2 className="section-heading">5 Worlds · The 309-Concept Roadmap</h2>
            <button
              className="roadmap-toggle-btn"
              onClick={() => {
                soundEngine.playStomp(!catalogExpanded);
                if (!catalogExpanded) setStageFilter('all');
                setCatalogExpanded((v) => !v);
              }}
            >
              <span>
                {catalogExpanded ? 'Hide Full Directory' : `Browse All ${CATALOG_CONCEPTS.length} Concepts`}
              </span>
              {catalogExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
          </div>

          {/* 5-World Select Strip */}
          <div className="worlds-grid">
            {worldStats.map((w) => {
              const isSelected = catalogExpanded && stageFilter === w.id;
              return (
                <button
                  key={w.id}
                  className={`world-card ${w.status === 'playable' ? 'world-card--live' : ''} ${isSelected ? 'world-card--active' : ''}`}
                  onClick={() => handleWorldClick(w.id)}
                >
                  <div className="world-card-top">
                    <span className="world-num">WORLD {w.worldNum}</span>
                    <span className={`world-status ${w.status === 'playable' ? 'world-status--live' : ''}`}>
                      {w.status === 'playable' ? 'PLAYABLE' : 'PLANNED'}
                    </span>
                  </div>
                  <div className="world-title">{w.shortTitle}</div>
                  <div className="world-tech">{w.tech}</div>
                  <div className="world-progress-row">
                    <div className="world-progress-track">
                      <div
                        className="world-progress-fill"
                        style={{ width: `${Math.max(w.built > 0 ? 10 : 0, w.pct)}%` }}
                      />
                    </div>
                    <span className="world-count">
                      {w.built}/{w.total}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Expandable 309-Concept Directory (cleanly hidden until clicked!) */}
          {catalogExpanded && (
            <div className="directory-drawer">
              <div className="home-roadmap-toolbar">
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
                    All Worlds
                  </button>
                  {worldStats.map((w) => (
                    <button
                      key={w.id}
                      className={`stage-pill ${stageFilter === w.id ? 'stage-pill--active' : ''}`}
                      onClick={() => setStageFilter(w.id)}
                    >
                      {w.shortTitle}
                    </button>
                  ))}
                </div>
              </div>

              {previewConcept && (
                <div className="planned-preview-banner">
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

              <div className="atlas-grid atlas-grid--inline">
                {grouped.map(({ cat, items }) => {
                  const catBuilt = items.filter((i) => BUILT_CONCEPT_MAP.has(i.id)).length;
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
                          const isBuilt = BUILT_CONCEPT_MAP.has(item.id);
                          const isPreview = previewConcept?.id === item.id;
                          return (
                            <button
                              key={item.id}
                              className={`atlas-cell ${isBuilt ? 'atlas-cell--built' : 'atlas-cell--planned'} ${isPreview ? 'atlas-cell--selected' : ''}`}
                              onClick={() => {
                                if (isBuilt) {
                                  soundEngine.playStomp(true);
                                  onSelectConcept(item.id);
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
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
