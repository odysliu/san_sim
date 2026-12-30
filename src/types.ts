export type GeneralStat = { initial: number; growth: number; level50: number; display: string };
export type SimInfo = {
  supported: boolean;
  engineName?: string | null;
  sourceName?: string;
  sourceId?: string;
  availableBingshu?: string[];
  sourceKind?: string;
  sourceQuality?: string;
  troopLimit?: string[];
  effectType?: string | null;
  effectTarget?: string | null;
  conflictsWith?: string[];
} | null;

export interface WikiData {
  meta: {
    title: string; generatedAt: string; snapshotDate: string; simSnapshotDate: string;
    dataVersion: string; counts: Record<string, any>;
    sourcePaths: Record<string, string>; licenseCaution: string;
  };
  sources: any[];
  generals: any[];
  tactics: any[];
  equipment: any[];
  advisors: any[];
  teams: any[];
  bingshu: any[];
  bonds: any[];
  simLineups: any[];
  scenarios: any[];
  formulaDoc: string;
  anchorsSummary: any[];
  lockedDuel: { baseline: any; teams: any[] };
  results: any | null;
  gameRuleReclassification?: any;
  headToHead: any[];
  dataQuality: any;
}

export interface AnnotationItem {
  id: number; entityType: string; entityId: string; field: string; fieldLabel: string;
  kind: 'error' | 'missing' | 'source' | 'question';
  author: string; body: string; valueSnapshot: string;
  createdAt: string;
  canDelete?: boolean;
}

export interface AnnotationDialogState {
  entityType: string; entityId: string; entityTitle?: string;
  field: string; fieldLabel: string; valueSnapshot?: string;
}
