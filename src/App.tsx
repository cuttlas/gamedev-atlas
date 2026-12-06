import { useCallback, useState } from 'react';
import { BUILT_CONCEPT_MAP, BUILT_PLATFORMER_CONCEPTS } from './concepts';
import { BUILT_AUDIO_CONCEPTS, BUILT_AUDIO_MAP } from './concepts/audio';
import { BUILT_3D_CONCEPTS, BUILT_3D_MAP } from './concepts/diorama3d';
import { BUILT_PROFILER_CONCEPTS, BUILT_PROFILER_MAP } from './concepts/profiler';
import { BUILT_UINET_CONCEPTS, BUILT_UINET_MAP } from './concepts/uinet';
import { soundEngine } from './engine/audio';
import { createDefaultPedals } from './engine/presets';
import type { PedalConfig } from './engine/types';
import { AudioStudioStudyView } from './ui/AudioStudioStudyView';
import { ConceptStudyView } from './ui/ConceptStudyView';
import { Diorama3DStudyView } from './ui/Diorama3DStudyView';
import { HomeMenu } from './ui/HomeMenu';
import { ProfilerStudyView } from './ui/ProfilerStudyView';
import { UiNetStudyView } from './ui/UiNetStudyView';

type ViewMode =
  | { kind: 'menu' }
  | { kind: 'study'; conceptId: string };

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

  const [muted, setMuted] = useState(false);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.muted = next;
      return next;
    });
  }, []);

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

  // 1. Home Menu View
  if (view.kind === 'menu') {
    return (
      <HomeMenu
        exploredIds={exploredIds}
        onSelectConcept={openStudyConcept}
      />
    );
  }

  // 2. Dedicated Concept Study View (All 5 Worlds · 309 Concepts)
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

export default App;
