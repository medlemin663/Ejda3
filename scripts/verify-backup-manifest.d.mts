export interface BackupManifestFile {
  path: string;
  sizeBytes: number;
  sha256: string;
}

export interface BackupManifest {
  createdAt: string;
  source: string;
  files: BackupManifestFile[];
}

export function validateManifest(manifest: BackupManifest): true;

export function verifyBackupManifest(
  manifest: BackupManifest,
  rootDirectory: string,
): Promise<{
  ok: boolean;
  source: string;
  createdAt: string;
  filesChecked: number;
  results: Array<{
    path: string;
    ok: boolean;
    reason?: string;
    sizeBytes?: number;
    checksumMatches?: boolean;
  }>;
}>;
