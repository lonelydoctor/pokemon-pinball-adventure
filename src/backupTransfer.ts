import type {SaveData} from './types';
export const MAX_BACKUP_BYTES = 1024 * 1024;
// File.text cannot be aborted. A closed/replaced dialog invalidates its read before commit.
export class BackupImportSession {
  private revision = 0;
  cancel() { this.revision++; }
  async read(file: Pick<File, 'size' | 'text'>, commit: (raw: string) => string): Promise<string | null> {
    const revision = ++this.revision;
    if (file.size <= 0 || file.size > MAX_BACKUP_BYTES) throw new Error('请选择非空、且小于 1 MB 的 JSON 备份，当前存档未改变。');
    let raw: string;
    try { raw = await file.text(); }
    catch { if (revision !== this.revision) return null; throw new Error('备份文件读取失败，当前存档未改变。'); }
    if (revision !== this.revision) return null;
    return commit(raw);
  }
}
export function downloadBackup(save: SaveData) {
  const blob = new Blob([JSON.stringify(save, null, 2)], {type: 'application/json;charset=utf-8'});
  const url = URL.createObjectURL(blob), link = document.createElement('a');
  link.href = url; link.download = 'pokemon-pinball-save.json'; link.hidden = true;
  try { document.body.appendChild(link); link.click(); }
  finally { link.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 1000); }
}
