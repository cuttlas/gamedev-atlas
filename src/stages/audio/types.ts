import type { ConceptExplainer, KnobParamDef } from '../../engine/types';

export interface AudioConceptModule {
  id: string;
  shortName: string;
  category: string;
  color: string;
  stage: 'audio';
  params: KnobParamDef[];
  explainer: ConceptExplainer;
}
