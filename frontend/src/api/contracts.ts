export type Point = {lat: number; lon: number};
export type Row = Record<string, any>;
export type ItemList<T = Row> = {items: T[]; nextCursor?: string | null};
export type Shelter = {
  shelterId: string;
  nsCode?: string;
  name: string;
  address: string;
  type?: string;
  district?: string;
  capacity: number | null;
  status: string;
  sourceKind: string;
  latestNightOccupancy?: number | null;
  latestNightDate?: string;
  coordinates?: Point & {quality: string};
  detailUrl?: string;
  sourceUrl?: string;
  sourceUpdatedAt?: string;
  retrievedAt?: string;
  observations?: Row[];
};
export type Mission = Row & {
  missionId: string;
  state: string;
  version: number;
  attentionReason?: string;
};
export type Plan = Row & {
  planId: string;
  epoch: number;
  assignments: Row[];
  unassigned: Row[];
  baselineMetrics: Row;
  proposedMetrics: Row;
  validUntil: string;
};
