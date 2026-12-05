export interface KnobParamDef {
  id: string;
  label: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  unit: string;
  detents?: number[];
  format?: (value: number) => string;
}

export interface ConceptExplainer {
  whatYouFeel: string;
  whyItWorks: string;
  tryThis: string;
  examples: string[];
  promptTip: string;
}

export interface PedalConfig {
  enabled: boolean;
  params: Record<string, number>;
}

export interface BoardState {
  pedals: Record<string, PedalConfig>;
  soloId: string | null;
  selectedId: string;
  bypassAll: boolean;
  xray: boolean;
  abTwin: boolean;
  mutedAudio: boolean;
}

export interface SimInput {
  left: boolean;
  right: boolean;
  jumpHeld: boolean;
  jumpJustPressed: boolean;
  attackJustPressed: boolean;
  resetJustPressed: boolean;
}
