import React, { useCallback, useState } from 'react';
import { ArrowLeft, Columns2, Eye, Grid, Volume2, VolumeX } from 'lucide-react';
import { CATALOG_CONCEPTS } from './catalog/catalogData';
import { BUILT_CONCEPT_MAP, BUILT_PLATFORMER_CONCEPTS } from './concepts';
import { BUILT_AUDIO_CONCEPTS, BUILT_AUDIO_MAP } from './concepts/audio';
import { BUILT_3D_CONCEPTS, BUILT_3D_MAP } from './concepts/diorama3d';
import { BUILT_PROFILER_CONCEPTS, BUILT_PROFILER_MAP } from './concepts/profiler';
import { BUILT_UINET_CONCEPTS, BUILT_UINET_MAP } from './concepts/uinet';
import { soundEngine } from './engine/audio';
import { createDefaultPedals, PRESETS } from './engine/presets';
import type { PedalConfig } from './engine/types';
import { AtlasDrawer } from './ui/AtlasDrawer';
import { AudioStudioStudyView } from './ui/AudioStudioStudyView';
import { ConceptStudyView } from './ui/ConceptStudyView';
import { Diorama3DStudyView } from './ui/Diorama3DStudyView';
import { HomeMenu } from './ui/HomeMenu';
import { Inspector } from './ui/Inspector';
import { Pedal } from './ui/Pedal';
import { ProfilerStudyView } from './ui/ProfilerStudyView';
import { StageCanvas } from './ui/StageCanvas';
import { UiNetStudyView } from './ui/UiNetStudyView';

type ViewMode =
  | { kind: 'menu' }
  | { kind: 'study'; conceptId: string }
  | { kind: 'sandbox' };

export function App() {
  const [view, setView] = useState<ViewMode>({ kind: 'menu' });
  const [exploredIds, setExploredIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('gamedev-atlas-explored');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  // Study mode per-concept configs (default enabled for all 5 Worlds!)
  const [studyConfigs, setStudyConfigs] = useState<Record<string, PedalConfig>>(() => {
    const base = createDefaultPedals(BUILT_PLATFORMER_CONCEPTS.map((c) => c.id));
    for (const mod of [
      ...BUILT_UINET_CONCEPTS,
      ...BUILT_3D_CONCEPTS,
      ...BUILT_AUDIO_CONCEPTS,
      ...BUILT_PROFILER_CONCEPTS,
    ]) {
      const params: Record<string, number> = {};
      for (const p of mod.params) params[p.id] = p.defaultValue;
      base[mod.id] = { enabled: true, params };
    }
    return base;
  });

  // Separate Sandbox pedalboard state (starts Raw so you can stack levers yourself)
  const [pedals, setPedals] = useState<Record<string, PedalConfig>>(() =>
    createDefaultPedals([])
  );
  const [soloId, setSoloId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string>(BUILT_PLATFORMER_CONCEPTS[0].id);
  const [bypassAll, setBypassAll] = useState(false);
  const [xray, setXray] = useState(true);
  const [abTwin, setAbTwin] = useState(false);
  const [muted, setMuted] = useState(false);
  const [atlasOpen, setAtlasOpen] = useState(false);
  const [readouts, setReadouts] = useState<Record<string, string>>({});

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.muted = next;
      return next;
    });
  }, []);

  // --- Study View handlers ---
  const openStudyConcept = useCallback((conceptId: string) => {
    setView({ kind: 'study', conceptId });
    setExploredIds((prev) => {
      if (prev.includes(conceptId)) return prev;
      const next = [...prev, conceptId];
      try {
        localStorage.setItem('gamedev-atlas-explored', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const toggleStudyEnabled = useCallback((conceptId: string) => {
    setStudyConfigs((prev) => ({
      ...prev,
      [conceptId]: {
        ...prev[conceptId],
        enabled: !prev[conceptId].enabled,
      },
    }));
  }, []);

  const updateStudyParam = useCallback((conceptId: string, paramId: string, value: number) => {
    setStudyConfigs((prev) => ({
      ...prev,
      [conceptId]: {
        ...prev[conceptId],
        params: {
          ...prev[conceptId].params,
          [paramId]: value,
        },
      },
    }));
  }, []);

  // --- Sandbox View handlers ---
  const togglePedal = useCallback((id: string) => {
    setPedals((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        enabled: !prev[id].enabled,
      },
    }));
    setSelectedId(id);
    setSoloId((cur) => (cur === id ? null : cur));
  }, []);

  const toggleSolo = useCallback((id: string) => {
    setSoloId((cur) => (cur === id ? null : id));
    setSelectedId(id);
  }, []);

  const updateParam = useCallback((conceptId: string, paramId: string, value: number) => {
    setPedals((prev) => ({
      ...prev,
      [conceptId]: {
        ...prev[conceptId],
        params: {
          ...prev[conceptId].params,
          [paramId]: value,
        },
      },
    }));
    setSelectedId(conceptId);
  }, []);

  const applyPreset = useCallback((enabledIds: string[]) => {
    soundEngine.playPresetSnap();
    const enabledSet = new Set(enabledIds);
    setSoloId(null);
    setPedals((prev) => {
      const next: Record<string, PedalConfig> = {};
      for (const mod of BUILT_PLATFORMER_CONCEPTS) {
        next[mod.id] = {
          enabled: enabledSet.has(mod.id),
          params: prev[mod.id]?.params ?? createDefaultPedals()[mod.id].params,
        };
      }
      return next;
    });
  }, []);

  // 1. Initial Menu View
  if (view.kind === 'menu') {
    return (
      <HomeMenu
        exploredIds={exploredIds}
        onSelectConcept={openStudyConcept}
        onOpenSandbox={() => setView({ kind: 'sandbox' })}
      />
    );
  }

  // 2. Dedicated Concept Study View (All 5 Worlds!)
  if (view.kind === 'study') {
    const profilerMod = BUILT_PROFILER_MAP.get(view.conceptId);
    if (profilerMod) {
      const cfg = studyConfigs[profilerMod.id];
      return (
        <ProfilerStudyView
          mod={profilerMod}
          config={cfg}
          muted={muted}
          onBackToMenu={() => setView({ kind: 'menu' })}
          onSelectConcept={openStudyConcept}
          onToggleEnabled={() => toggleStudyEnabled(profilerMod.id)}
          onParamChange={(paramId, val) => updateStudyParam(profilerMod.id, paramId, val)}
          onToggleMute={toggleMute}
        />
      );
    }

    const audioMod = BUILT_AUDIO_MAP.get(view.conceptId);
    if (audioMod) {
      const cfg = studyConfigs[audioMod.id];
      return (
        <AudioStudioStudyView
          mod={audioMod}
          config={cfg}
          muted={muted}
          onBackToMenu={() => setView({ kind: 'menu' })}
          onSelectConcept={openStudyConcept}
          onToggleEnabled={() => toggleStudyEnabled(audioMod.id)}
          onParamChange={(paramId, val) => updateStudyParam(audioMod.id, paramId, val)}
          onToggleMute={toggleMute}
        />
      );
    }

    const mod3d = BUILT_3D_MAP.get(view.conceptId);
    if (mod3d) {
      const cfg = studyConfigs[mod3d.id];
      return (
        <Diorama3DStudyView
          mod={mod3d}
          config={cfg}
          muted={muted}
          onBackToMenu={() => setView({ kind: 'menu' })}
          onSelectConcept={openStudyConcept}
          onToggleEnabled={() => toggleStudyEnabled(mod3d.id)}
          onParamChange={(paramId, val) => updateStudyParam(mod3d.id, paramId, val)}
          onToggleMute={toggleMute}
        />
      );
    }

    const uinetMod = BUILT_UINET_MAP.get(view.conceptId);
    if (uinetMod) {
      const cfg = studyConfigs[uinetMod.id];
      return (
        <UiNetStudyView
          mod={uinetMod}
          config={cfg}
          muted={muted}
          onBackToMenu={() => setView({ kind: 'menu' })}
          onSelectConcept={openStudyConcept}
          onToggleEnabled={() => toggleStudyEnabled(uinetMod.id)}
          onParamChange={(paramId, val) => updateStudyParam(uinetMod.id, paramId, val)}
          onToggleMute={toggleMute}
        />
      );
    }

    const mod = BUILT_CONCEPT_MAP.get(view.conceptId) ?? BUILT_PLATFORMER_CONCEPTS[0];
    const cfg = studyConfigs[mod.id];
    return (
      <ConceptStudyView
        mod={mod}
        config={cfg}
        muted={muted}
        onBackToMenu={() => setView({ kind: 'menu' })}
        onSelectConcept={openStudyConcept}
        onToggleEnabled={() => toggleStudyEnabled(mod.id)}
        onParamChange={(paramId, val) => updateStudyParam(mod.id, paramId, val)}
        onToggleMute={toggleMute}
      />
    );
  }

  // 3. Separate Full Sandbox Playground (All Levers Together)
  const selectedMod =
    BUILT_CONCEPT_MAP.get(selectedId) ?? BUILT_PLATFORMER_CONCEPTS[0];
  const selectedIsOn =
    !bypassAll &&
    (soloId !== null ? soloId === selectedMod.id : Boolean(pedals[selectedMod.id]?.enabled));

  const activeEnabledIds = BUILT_PLATFORMER_CONCEPTS.filter((m) =>
    soloId !== null ? m.id === soloId : pedals[m.id]?.enabled
  ).map((m) => m.id);

  const isPresetActive = (ids: string[]) =>
    soloId === null &&
    ids.length === activeEnabledIds.length &&
    ids.every((id) => activeEnabledIds.includes(id));

  return (
    <div className="workbench-shell">
      <header className="topbar">
        <div className="topbar-left">
          <button
            className="atlas-trigger"
            onClick={() => {
              soundEngine.playStomp(false);
              setView({ kind: 'menu' });
            }}
          >
            <ArrowLeft size={15} />
            <span>Menu</span>
          </button>

          <button className="atlas-trigger" onClick={() => setAtlasOpen(true)}>
            <Grid size={15} />
            <span className="atlas-trigger-title">Atlas</span>
            <span className="atlas-trigger-count">
              {BUILT_PLATFORMER_CONCEPTS.length}/{CATALOG_CONCEPTS.length}
            </span>
          </button>

          <div className="stage-badge">
            <span className="stage-badge-dot" />
            <span>Full Sandbox · All 7 Levers</span>
          </div>
        </div>

        <div className="topbar-center">
          <span className="topbar-label">PRESETS</span>
          <div className="preset-group">
            {PRESETS.map((pr) => (
              <button
                key={pr.id}
                className={`preset-btn ${isPresetActive(pr.enabledIds) ? 'preset-btn--active' : ''}`}
                onClick={() => applyPreset(pr.enabledIds)}
                title={pr.description}
              >
                {pr.label}
              </button>
            ))}
          </div>
        </div>

        <div className="topbar-right">
          <button
            className={`tool-toggle ${abTwin ? 'tool-toggle--active' : ''}`}
            onClick={() => {
              soundEngine.playStomp(!abTwin);
              setAbTwin((v) => !v);
            }}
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
          >
            <Eye size={14} />
            <span>X-Ray</span>
          </button>

          <button
            className="icon-btn"
            onClick={toggleMute}
            title={muted ? 'Unmute audio' : 'Mute audio'}
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
        </div>
      </header>

      <main className="stage-area">
        <StageCanvas
          sceneId="sandbox"
          pedals={pedals}
          soloId={soloId}
          bypassAll={bypassAll}
          xray={xray}
          abTwin={abTwin}
          activeLabel="WITH PEDALS"
          offWhisper="Feels stiff? Stomp a pedal below or try the “Juicy” preset."
          onReadouts={setReadouts}
          onBypassChange={setBypassAll}
          onToggleXray={() => setXray((v) => !v)}
        />
      </main>

      <section className="deck-area">
        <div className="pedalboard-wrap">
          <div className="pedalboard-header">
            <span className="pedalboard-title">
              SIGNAL CHAIN · {activeEnabledIds.length} ACTIVE
              {soloId ? ` (SOLO: ${BUILT_CONCEPT_MAP.get(soloId)?.shortName.toUpperCase()})` : ''}
            </span>
            {soloId && (
              <button className="clear-solo-btn" onClick={() => setSoloId(null)}>
                Clear Solo → Stack Mode
              </button>
            )}
          </div>
          <div className="pedalboard-rail">
            {BUILT_PLATFORMER_CONCEPTS.map((mod) => (
              <Pedal
                key={mod.id}
                mod={mod}
                config={pedals[mod.id]}
                selected={selectedId === mod.id}
                isSolo={soloId === mod.id}
                anySolo={soloId !== null}
                bypassAll={bypassAll}
                readout={readouts[mod.id] ?? null}
                onSelect={() => setSelectedId(mod.id)}
                onToggle={() => togglePedal(mod.id)}
                onSolo={() => toggleSolo(mod.id)}
                onParamChange={(paramId, val) => updateParam(mod.id, paramId, val)}
              />
            ))}
          </div>
        </div>

        <Inspector
          mod={selectedMod}
          isOn={selectedIsOn}
          isSolo={soloId === selectedMod.id}
          readout={readouts[selectedMod.id] ?? null}
        />
      </section>

      <AtlasDrawer
        open={atlasOpen}
        onClose={() => setAtlasOpen(false)}
        onJumpToBuiltConcept={openStudyConcept}
      />
    </div>
  );
}

export default App;
