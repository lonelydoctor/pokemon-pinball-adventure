import {readFile,writeFile,mkdir,cp,rm,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {deflateRawSync} from 'node:zlib';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const pkg=JSON.parse(await readFile(path.join(root,'package.json'),'utf8'));
const offline=path.join(root,'offline'),site=path.join(root,'dist/site');
const filename='Pinball-Adventure.html',zipname=`Pokemon-Pinball-Adventure-v${pkg.version}.zip`;
const read=name=>readFile(path.join(root,name));
const hash=data=>createHash('sha256').update(data).digest('hex');
const crcTable=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
const crc32=data=>{let n=0xffffffff;for(const b of data)n=crcTable[(n^b)&255]^(n>>>8);return (n^0xffffffff)>>>0;};
// Standard ZIP records keep local builds portable without an external zip binary.
function zip(entries){
 const local=[],central=[];let offset=0;
 for(const [name,data]of entries){
  const label=Buffer.from(name),compressed=deflateRawSync(data,{level:9}),checksum=crc32(data);
  const header=Buffer.alloc(30);header.writeUInt32LE(0x04034b50);header.writeUInt16LE(20,4);header.writeUInt16LE(0x800,6);header.writeUInt16LE(8,8);header.writeUInt16LE(33,12);header.writeUInt32LE(checksum,14);header.writeUInt32LE(compressed.length,18);header.writeUInt32LE(data.length,22);header.writeUInt16LE(label.length,26);
  local.push(header,label,compressed);
  const record=Buffer.alloc(46);record.writeUInt32LE(0x02014b50);record.writeUInt16LE(20,4);record.writeUInt16LE(20,6);record.writeUInt16LE(0x800,8);record.writeUInt16LE(8,10);record.writeUInt16LE(33,14);record.writeUInt32LE(checksum,16);record.writeUInt32LE(compressed.length,20);record.writeUInt32LE(data.length,24);record.writeUInt16LE(label.length,28);record.writeUInt32LE(offset,42);central.push(record,label);
  offset+=header.length+label.length+compressed.length;
 }
 const directory=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10);end.writeUInt32LE(directory.length,12);end.writeUInt32LE(offset,16);
 return Buffer.concat([...local,directory,end]);
}
const entries=await Promise.all([
 [`offline/${filename}`,filename],['LICENSE','LICENSE'],['ASSET_LICENSES.md','ASSET_LICENSES.md'],['THIRD_PARTY_NOTICES.md','THIRD_PARTY_NOTICES.md'],['docs/THIRD_PARTY_LICENSES.txt','docs/THIRD_PARTY_LICENSES.txt'],['docs/OFFLINE_README.txt','README.txt'],['public/assets/SOURCES.md','ASSET_SOURCES.md']
].map(async([source,name])=>[name,await read(source)]));
const bundle=zip(entries);await writeFile(path.join(offline,zipname),bundle);
const html=await read(`offline/${filename}`),checksums=`${hash(html)}  ${filename}\n${hash(bundle)}  ${zipname}\n`;
await writeFile(path.join(offline,'SHA256SUMS'),checksums);
await rm(site,{recursive:true,force:true});await mkdir(site,{recursive:true});
await cp(path.join(root,'dist/client'),path.join(site,'play'),{recursive:true});
await cp(path.join(root,'site'),site,{recursive:true});
const landing=await readFile(path.join(site,'index.html'),'utf8');await writeFile(path.join(site,'index.html'),landing.replaceAll('__VERSION__',pkg.version));
await cp(offline,path.join(site,'downloads'),{recursive:true});
for(const name of ['LICENSE','ASSET_LICENSES.md','THIRD_PARTY_NOTICES.md'])await cp(path.join(root,name),path.join(site,name));
await mkdir(path.join(site,'docs'),{recursive:true});await cp(path.join(root,'docs/THIRD_PARTY_LICENSES.txt'),path.join(site,'docs/THIRD_PARTY_LICENSES.txt'));
try{await stat(path.join(root,'docs/preview.png'));await cp(path.join(root,'docs/preview.png'),path.join(site,'preview.png'));}catch(error){if(error.code!=='ENOENT')throw error;}
await writeFile(path.join(site,'.nojekyll'),'');
await writeFile(path.join(site,'release.json'),JSON.stringify({version:pkg.version,html:{file:`downloads/${filename}`,bytes:html.length,sha256:hash(html)},zip:{file:`downloads/${zipname}`,bytes:bundle.length,sha256:hash(bundle)}},null,2)+'\n');
console.log(`Prepared GitHub Pages demo and downloads: ${site}\nOffline HTML: ${html.length} bytes; ZIP: ${bundle.length} bytes`);
