import type { ConceptExplainer, KnobParamDef } from '../../engine/types';

export interface ProfilerConceptModule {
  id: string;
  shortName: string;
  category: string;
  color: string;
  stage: 'profiler';
  params: KnobParamDef[];
  explainer: ConceptExplainer;
}
