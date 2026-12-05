import type { ConceptExplainer, KnobParamDef } from '../../engine/types';

export interface UiNetConceptModule {
  id: string;
  shortName: string;
  category: string;
  color: string;
  stage: 'ui-net';
  params: KnobParamDef[];
  explainer: ConceptExplainer;
}
