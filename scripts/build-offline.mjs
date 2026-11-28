import {build} from 'vite';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

await import('./collect-licenses.mjs');
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const release=path.resolve(root,'offline');
const output=await build({
  root,mode:'production',publicDir:false,
  build:{write:false,outDir:undefined,assetsInlineLimit:Infinity,cssCodeSplit:false,
    rollupOptions:{input:path.join(root,'src/offline.jsx'),output:{format:'iife',inlineDynamicImports:true,name:'PokemonPinball',entryFileNames:'player.js'}},
  },
});
const bundles=Array.isArray(output)?output:[output];
const files=bundles.flatMap(bundle=>bundle.output);
const scripts=files.filter(file=>file.type==='chunk');
const styles=files.filter(file=>file.type==='asset'&&file.fileName.endsWith('.css'));
if(scripts.length!==1||scripts[0].imports.length||scripts[0].dynamicImports.length||files.length!==scripts.length+styles.length)throw new Error('Offline output must contain one closed IIFE plus inline CSS only');
const code=scripts[0].code.replace(/<\/script/gi,'<\\/script');
const css=styles.map(file=>String(file.source)).join('\n').replace(/<\/style/gi,'<\\/style');
const licenseText=(await Promise.all(['LICENSE','ASSET_LICENSES.md','docs/THIRD_PARTY_LICENSES.txt'].map(name=>readFile(path.join(root,name),'utf8')))).join('\n\n');
const escapedLicenses=licenseText.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const html=`<!doctype html>\n<html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>宝可梦 · 弹珠冒险</title><style>${css}</style></head><body><div id="root"></div><script>${code}</script><pre hidden id="third-party-licenses">${escapedLicenses}</pre></body></html>\n`;
await mkdir(release,{recursive:true});
const destination=path.join(release,'Pinball-Adventure.html');
await writeFile(destination,html);
console.log(`Offline single HTML: ${destination}\nBytes: ${Buffer.byteLength(html)}\nChunks: ${scripts.length}; styles embedded: ${styles.length}; external emitted assets: 0`);
