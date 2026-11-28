import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),site=path.join(root,'dist/site');
const metadata=JSON.parse(await readFile(path.join(site,'release.json'),'utf8'));
const hash=data=>createHash('sha256').update(data).digest('hex');
for(const file of [metadata.html,metadata.zip]){
 const bytes=await readFile(path.join(site,file.file));assert.equal(bytes.length,file.bytes);assert.equal(hash(bytes),file.sha256);
 assert.equal(hash(await readFile(path.join(root,'offline',path.basename(file.file)))),file.sha256);
}
const landing=await readFile(path.join(site,'index.html'),'utf8');
assert.ok(landing.includes('play/'));assert.ok(landing.includes(metadata.html.file));assert.ok(landing.includes(metadata.zip.file));
const player=await readFile(path.join(site,'play/index.html'),'utf8');
const localResources=[...player.matchAll(/(?:src|href)="([^"#]+)"/g)].map(m=>m[1]);
for(const resource of localResources){assert.ok(!resource.startsWith('/'),'Player asset must work under a repository subpath');await readFile(path.join(site,'play',resource));}
const offline=await readFile(path.join(site,metadata.html.file),'utf8');
assert.ok(offline.includes('id="third-party-licenses"'));assert.ok(offline.includes('Apache License'));assert.ok(offline.includes('SIL OPEN FONT LICENSE'));
for(const name of ['LICENSE','ASSET_LICENSES.md','THIRD_PARTY_NOTICES.md','docs/THIRD_PARTY_LICENSES.txt'])await readFile(path.join(site,name));
const forbidden=['.env','.git','node_modules','pokemon-pinball-save-from-web.json','design-reference.png'];
async function walk(directory){for(const entry of await readdir(directory,{withFileTypes:true})){assert.ok(!forbidden.includes(entry.name),`Unexpected private/development file: ${entry.name}`);if(entry.isDirectory())await walk(path.join(directory,entry.name));}}
await walk(site);
console.log(JSON.stringify({version:metadata.version,playerResources:localResources.length,html:metadata.html,zip:metadata.zip,licenseNoticesEmbedded:true,privateFilesExcluded:true},null,2));
