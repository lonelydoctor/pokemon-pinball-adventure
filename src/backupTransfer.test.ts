import {afterEach,describe,it,expect,vi} from 'vitest';
import {BackupImportSession,downloadBackup,MAX_BACKUP_BYTES} from './backupTransfer';
import {emptySave,parseBackup} from './save';
afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();vi.restoreAllMocks();});
describe('backup file selection, cancellation and actual download payload',()=>{
 it('reads an actual Blob and commits only the newest still-open selection',async()=>{
  const session=new BackupImportSession(),commit=vi.fn(raw=>parseBackup(raw).current);
  const blob=new Blob([JSON.stringify(emptySave())],{type:'application/json'});
  expect(await session.read(blob,commit)).toBe('forest');expect(commit).toHaveBeenCalledTimes(1);
  let resolve!:(value:string)=>void;const old={size:100,text:()=>new Promise<string>(done=>{resolve=done;})};
  const pending=session.read(old,commit);session.cancel();resolve(await blob.text());expect(await pending).toBeNull();expect(commit).toHaveBeenCalledTimes(1);
  const replaced=session.read(old,commit);expect(await session.read(blob,commit)).toBe('forest');resolve(await blob.text());expect(await replaced).toBeNull();expect(commit).toHaveBeenCalledTimes(2);
 });
 it('never commits failed reads, empty/oversized files or invalid content, and allows the next valid attempt',async()=>{
  const session=new BackupImportSession(),save=emptySave(),commit=vi.fn(raw=>{const backup=parseBackup(raw);save.current=backup.current;return 'ok';});
  const before=structuredClone(save);
  for(const file of [{size:0,text:async()=>''},{size:MAX_BACKUP_BYTES+1,text:async()=>''},{size:1,text:async()=>{throw new Error('disk');}}])await expect(session.read(file,commit)).rejects.toThrow('当前存档未改变');
  expect(commit).not.toHaveBeenCalled();await expect(session.read(new Blob(['{bad']),commit)).rejects.toThrow('当前存档未改变');expect(save).toEqual(before);
  expect(await session.read(new Blob([JSON.stringify(emptySave())]),commit)).toBe('ok');
 });
 it('creates a downloadable JSON Blob with the original key/version schema and releases its temporary URL',async()=>{
  vi.useFakeTimers();const save=emptySave();save.scores.forest=1300;let payload!:Blob;
  const link={href:'',download:'',hidden:false,click:vi.fn(),remove:vi.fn()},appendChild=vi.fn(),revoke=vi.fn();
  vi.stubGlobal('URL',{createObjectURL:vi.fn((blob:Blob)=>{payload=blob;return 'blob:backup-test';}),revokeObjectURL:revoke});
  vi.stubGlobal('document',{createElement:()=>link,body:{appendChild}});vi.stubGlobal('window',{setTimeout});
  downloadBackup(save);
  expect(payload.type).toBe('application/json;charset=utf-8');expect(parseBackup(await payload.text())).toEqual(save);
  expect(link.download).toBe('pokemon-pinball-save.json');expect(link.href).toBe('blob:backup-test');expect(appendChild).toHaveBeenCalledWith(link);expect(link.click).toHaveBeenCalledOnce();expect(link.remove).toHaveBeenCalledOnce();
  expect(revoke).not.toHaveBeenCalled();vi.advanceTimersByTime(1000);expect(revoke).toHaveBeenCalledWith('blob:backup-test');
 });
});
