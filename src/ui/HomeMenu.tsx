import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, Search, X } from 'lucide-react';
import { CATALOG_CONCEPTS, CATEGORIES, type StageId } from '../catalog/catalogData';
import { BUILT_PLATFORMER_CONCEPTS } from '../concepts';
import { BUILT_AUDIO_CONCEPTS } from '../concepts/audio';
import { BUILT_3D_CONCEPTS } from '../concepts/diorama3d';
import { BUILT_PROFILER_CONCEPTS } from '../concepts/profiler';
import { BUILT_UINET_CONCEPTS } from '../concepts/uinet';
import { soundEngine } from '../engine/audio';
import { ConceptThumbnail } from './ConceptThumbnail';
import { HeroSceneBackdrop } from './HeroSceneBackdrop';

interface HomeMenuProps {
  exploredIds: string[];
  onSelectConcept: (conceptId: string) => void;
}

export const HomeMenu: React.FC<HomeMenuProps> = ({
  exploredIds,
  onSelectConcept,
}) => {
  const [activeWorldTab, setActiveWorldTab] = useState<StageId>('platformer');
  const [cardQuery, setCardQuery] = useState('');
  const [searchAllWorlds, setSearchAllWorlds] = useState(true);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (document.activeElement as HTMLElement | null)?.tagName;
      if (e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape' && document.activeElement === searchInputRef.current) {
        setCardQuery('');
        searchInputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const exploredSet = useMemo(() => new Set(exploredIds), [exploredIds]);
  const totalBuiltCount =
    BUILT_PLATFORMER_CONCEPTS.length +
    BUILT_UINET_CONCEPTS.length +
    BUILT_3D_CONCEPTS.length +
    BUILT_AUDIO_CONCEPTS.length +
    BUILT_PROFILER_CONCEPTS.length;

  const allPlayableWithWorld = useMemo(
    () => [
      ...BUILT_PLATFORMER_CONCEPTS.map((mod) => ({ mod, worldCode: 'W01', stageId: 'platformer' as StageId })),
      ...BUILT_UINET_CONCEPTS.map((mod) => ({ mod, worldCode: 'W02', stageId: 'ui-net' as StageId })),
      ...BUILT_3D_CONCEPTS.map((mod) => ({ mod, worldCode: 'W03', stageId: '3d-diorama' as StageId })),
      ...BUILT_AUDIO_CONCEPTS.map((mod) => ({ mod, worldCode: 'W04', stageId: 'audio' as StageId })),
      ...BUILT_PROFILER_CONCEPTS.map((mod) => ({ mod, worldCode: 'W05', stageId: 'profiler' as StageId })),
    ],
    []
  );

  const worldConcepts = useMemo(
    () => allPlayableWithWorld.filter((item) => item.stageId === activeWorldTab),
    [allPlayableWithWorld, activeWorldTab]
  );

  const trimmedCardQuery = cardQuery.trim().toLowerCase();
  const isSearching = trimmedCardQuery.length > 0;

  const filteredConcepts = useMemo(() => {
    const pool = isSearching && searchAllWorlds ? allPlayableWithWorld : worldConcepts;
    if (!trimmedCardQuery) return pool;
    return pool.filter(({ mod, worldCode }) => {
      const cat = CATEGORIES.find((c) => c.id === mod.category);
      const haystack = [
        mod.id,
        mod.shortName,
        cat?.name ?? mod.category,
        worldCode,
        mod.explainer.whatYouFeel,
        mod.params.map((p) => p.label).join(' '),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(trimmedCardQuery);
    });
  }, [allPlayableWithWorld, worldConcepts, isSearching, searchAllWorlds, trimmedCardQuery]);

  const exploredInActiveWorld = worldConcepts.filter(({ mod }) =>
    exploredSet.has(mod.id)
  ).length;

  return (
    <div className="home-shell">
      <div className="home-container">
        {/* Live Animated Game-World Hero Banner */}
        <header className="home-hero home-hero--live">
          <HeroSceneBackdrop />
          <div className="home-hero-content">
            <div className="home-eyebrow">
              PLAYABLE FIELD GUIDE · {totalBuiltCount} / {CATALOG_CONCEPTS.length}{' '}
              CONCEPTS PLAYABLE
            </div>
            <h1 className="home-title">GameDev Atlas</h1>
            <p className="home-subtitle">
              Pick one concept below to enter its dedicated playable scene, toggle it ON vs. OFF,
              tweak its parameters, and feel exactly what it does.
            </p>
          </div>
        </header>

        {/* Playable Lessons across all 5 Worlds */}
        <section className="home-section">
          <div className="section-heading-row">
            <div className="world-tabs">
              <button
                className={`world-tab ${activeWorldTab === 'platformer' ? 'world-tab--active' : ''}`}
                onClick={() => {
                  soundEngine.playStomp(true);
                  setActiveWorldTab('platformer');
                }}
              >
                <span className="world-tab-num">W01</span>
                <span>2D Platformer</span>
                <span className="world-tab-count">{BUILT_PLATFORMER_CONCEPTS.length}</span>
              </button>
              <button
                className={`world-tab ${activeWorldTab === 'ui-net' ? 'world-tab--active' : ''}`}
                onClick={() => {
                  soundEngine.playStomp(true);
                  setActiveWorldTab('ui-net');
                }}
              >
                <span className="world-tab-num">W02</span>
                <span>UI &amp; Network Lab</span>
                <span className="world-tab-count">{BUILT_UINET_CONCEPTS.length}</span>
              </button>
              <button
                className={`world-tab ${activeWorldTab === '3d-diorama' ? 'world-tab--active' : ''}`}
                onClick={() => {
                  soundEngine.playStomp(true);
                  setActiveWorldTab('3d-diorama');
                }}
              >
                <span className="world-tab-num">W03</span>
                <span>3D Shader Diorama</span>
                <span className="world-tab-count">{BUILT_3D_CONCEPTS.length}</span>
              </button>
              <button
                className={`world-tab ${activeWorldTab === 'audio' ? 'world-tab--active' : ''}`}
                onClick={() => {
                  soundEngine.playStomp(true);
                  setActiveWorldTab('audio');
                }}
              >
                <span className="world-tab-num">W04</span>
                <span>Spatial Audio</span>
                <span className="world-tab-count">{BUILT_AUDIO_CONCEPTS.length}</span>
              </button>
              <button
                className={`world-tab ${activeWorldTab === 'profiler' ? 'world-tab--active' : ''}`}
                onClick={() => {
                  soundEngine.playStomp(true);
                  setActiveWorldTab('profiler');
                }}
              >
                <span className="world-tab-num">W05</span>
                <span>Profiler Lab</span>
                <span className="world-tab-count">{BUILT_PROFILER_CONCEPTS.length}</span>
              </button>
            </div>

            <span className="progress-pill">
              <Check size={12} /> {exploredInActiveWorld} / {worldConcepts.length} explored
            </span>
          </div>

          <div className="home-filter-bar">
            <div className="atlas-search home-filter-search">
              <Search size={14} />
              <input
                ref={searchInputRef}
                type="text"
                placeholder={`Filter ${searchAllWorlds ? `all ${totalBuiltCount} playable concepts` : `${worldConcepts.length} concepts in this world`} (e.g. coyote, rollback, SSR, caustics)...`}
                value={cardQuery}
                onChange={(e) => setCardQuery(e.target.value)}
              />
              {isSearching ? (
                <button
                  type="button"
                  className="home-filter-clear"
                  onClick={() => setCardQuery('')}
                  title="Clear search (Esc)"
                >
                  <X size={13} />
                </button>
              ) : (
                <kbd className="home-filter-kbd">/</kbd>
              )}
            </div>

            <div className="home-filter-scope">
              <button
                type="button"
                className={`stage-pill ${searchAllWorlds ? 'stage-pill--active' : ''}`}
                onClick={() => setSearchAllWorlds(true)}
              >
                All Worlds
              </button>
              <button
                type="button"
                className={`stage-pill ${!searchAllWorlds ? 'stage-pill--active' : ''}`}
                onClick={() => setSearchAllWorlds(false)}
              >
                This World
              </button>
            </div>

            {isSearching && (
              <span className="home-filter-count">
                {filteredConcepts.length} match{filteredConcepts.length === 1 ? '' : 'es'}
              </span>
            )}
          </div>

          {filteredConcepts.length === 0 ? (
            <div className="home-filter-empty">
              <span>No playable concepts match “{cardQuery.trim()}”.</span>
              <button
                type="button"
                className="stage-pill stage-pill--active"
                onClick={() => setCardQuery('')}
              >
                Clear Filter
              </button>
            </div>
          ) : (
            <div className="concept-card-grid">
              {filteredConcepts.map(({ mod, worldCode }, idx) => {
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
                        <span className="lesson-index">
                          {isSearching && searchAllWorlds
                            ? worldCode
                            : String(idx + 1).padStart(2, '0')}
                        </span>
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
          )}
        </section>
      </div>
    </div>
  );
};
