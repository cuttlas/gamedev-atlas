import type { ConceptExplainer, KnobParamDef } from '../../engine/types';

export interface Diorama3DConceptModule {
  id: string;
  shortName: string;
  category: string;
  color: string;
  stage: '3d-diorama';
  params: KnobParamDef[];
  explainer: ConceptExplainer;
}
