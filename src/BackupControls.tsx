import {useEffect,useRef,useState} from 'react';
import type {SaveData} from './types';
import {BackupImportSession,downloadBackup} from './backupTransfer';

export function BackupControls({snapshot,importSave}:{snapshot:()=>SaveData;importSave:(raw:string)=>string}) {
  const transfer=useRef(new BackupImportSession()),mounted=useRef(false);
  const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;transfer.current.cancel();};},[]);
  const load=async(file:File)=>{
    setBusy(true);setMessage('正在读取备份…');
    try{const result=await transfer.current.read(file,importSave);if(mounted.current&&result!==null)setMessage(result);}
    catch(error){if(mounted.current)setMessage(error instanceof Error?error.message:'导入失败，当前存档未改变。');}
    finally{if(mounted.current)setBusy(false);}
  };
  return <section className="backup-controls" aria-labelledby="backup-title">
    <h3 id="backup-title">存档备份与迁移</h3>
    <p>导出已完成章节、最高分和设置；章内球局不备份。导入会合并进度与最高分，并从备份章节第一球重开。</p>
    <p>网页、离线文件、不同浏览器或文件路径的存档不保证共享，请用备份迁移。</p>
    <div className="backup-actions"><button type="button" onClick={()=>{try{downloadBackup(snapshot());setMessage('已请求下载 pokemon-pinball-save.json，请保留该文件。');}catch{setMessage('无法下载备份，请检查浏览器下载权限后重试。');}}}>导出 JSON 备份</button>
    <label>导入 JSON 备份<input aria-label="选择 JSON 存档备份" type="file" accept=".json,application/json" disabled={busy} onChange={event=>{const file=event.target.files?.[0];event.target.value='';if(file)void load(file);}}/></label></div>
    {message&&<p className="backup-message" role="status" aria-live="polite">{message}</p>}
  </section>;
}
