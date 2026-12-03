import rawSnapshot from '@atlas-snapshot';
import snapshotsHistory from '../../data/public/snapshots.json';
import analysisReport from '../../data/public/analysis-report.json';
import type { AtlasSnapshot } from '../types/architecture';

export const atlasSnapshot: AtlasSnapshot = rawSnapshot as unknown as AtlasSnapshot;

export interface SnapshotVersionEntry {
  id: string;
  generatedAt: string;
  repositories: {
    id: string;
    name: string;
    commitHash: string;
    branch: string;
    fileCount: number;
  }[];
  counts: {
    nodes: number;
    edges: number;
    endpoints: number;
    tables: number;
    events: number;
    workflows: number;
  };
}

export const snapshotVersions: SnapshotVersionEntry[] =
  snapshotsHistory as unknown as SnapshotVersionEntry[];

export const snapshotReport = analysisReport;

export function getAtlasEdition(): 'public' | 'local' {
  return typeof __ATLAS_EDITION__ !== 'undefined' ? __ATLAS_EDITION__ : atlasSnapshot.edition;
}
