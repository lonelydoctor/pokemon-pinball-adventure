import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parse} from '@babel/parser';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
export const offlinePath=path.resolve(root,'offline/Pinball-Adventure.html');
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
export async function inspectOffline(){
  const html=await readFile(offlinePath,'utf8');
  const scripts=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  assert.equal(scripts.length,1);assert.equal(scripts[0][1],'');
  assert.doesNotMatch(html,/<(?:link|img|audio|video|iframe|source)\b[^>]*(?:src|href)\s*=/i);
  const js=scripts[0][2],css=html.match(/<style>([\s\S]*?)<\/style>/)[1];
  new vm.Script(js,{filename:'offline-player-classic.js'});
  const ast=parse(js,{sourceType:'script'}),nodes=[],pending=[ast];
  while(pending.length){const node=pending.pop();if(!node||typeof node!=='object')continue;if(Array.isArray(node)){pending.push(...node);continue;}if(node.type)nodes.push(node);for(const [key,value]of Object.entries(node))if(!['loc','start','end','extra','comments','tokens'].includes(key)&&value&&typeof value==='object')pending.push(value);}
  assert.ok(!nodes.some(node=>['ImportDeclaration','ExportNamedDeclaration','ExportDefaultDeclaration','ImportExpression'].includes(node.type)||node.type==='CallExpression'&&node.callee.type==='Import'));
  for(const marker of ['EffectsPreview','effects-preview','StoryPreview','story-preview','forest-discovery','rocket-one-star','开发效果样例','开发剧情样例'])assert.ok(!html.includes(marker),`DEV leaked: ${marker}`);
  const constants=new Map(nodes.filter(node=>node.type==='VariableDeclarator'&&node.id.type==='Identifier'&&node.init?.type==='StringLiteral').map(node=>[node.id.name,node.init.value]));
  const registry=new Map(nodes.filter(node=>node.type==='ObjectProperty'&&node.key.type==='StringLiteral'&&node.key.value.startsWith('/assets/')).map(node=>[node.key.value,node.value.type==='StringLiteral'?node.value.value:constants.get(node.value.name)]));
  const registrySource=await readFile(path.join(root,'src/runtimeAssets.ts'),'utf8');
  const sources=[...registrySource.matchAll(/from '\.\.\/public(\/assets\/[^']+)\?url'/g)].map(match=>match[1]);
  const milestoneCues=['forest-discovered','forest-catch','lake-trained','lake-paired','mountain-scouted','mountain-challenge','rocket-qualified','rocket-multiball','rocket-capture'];
  const expectedAudio=[...['forest','lake','mountain','rocket'].flatMap(chapter=>[`${chapter}-intro`,`${chapter}-end`]),...milestoneCues].map(id=>`/assets/audio/${id}.mp3`);
  const expectedScenes=['lake','mountain','rocket'].map(chapter=>`/assets/scene-${chapter}.png`);
  assert.equal(registry.size,sources.length);assert.deepEqual(sources.filter(file=>file.endsWith('.mp3')).sort(),expectedAudio.sort());
  assert.ok(expectedScenes.every(scene=>sources.includes(scene)));
  const cssPaths=[...await readFile(path.join(root,'src/styles.css'),'utf8').then(source=>source.matchAll(/url\('\.\.\/public([^']+)'\)/g))].map(match=>match[1]);
  const cssUrls=[...css.matchAll(/url\((?:["'])?([^"')]+)(?:["'])?\)/g)].map(match=>match[1]);
  assert.equal(cssUrls.length,cssPaths.length);assert.ok(cssUrls.every(url=>url.startsWith('data:')));
  function decode(url){assert.ok(url?.startsWith('data:'),'Nonembedded runtime resource');const match=url.match(/^data:([^;,]+)(;base64)?,([\s\S]+)$/);assert.ok(match,'Unexpected data URI');return {mime:match[1],bytes:match[2]?Buffer.from(match[3],'base64'):Buffer.from(decodeURIComponent(match[3]))};}
  const assets=[];
  for(const source of [...sources,...cssPaths]){
    const expected=await readFile(path.join(root,'public',source));
    const candidates=sources.includes(source)?[registry.get(source)]:cssUrls;
    const found=candidates.map(decode).find(candidate=>hash(candidate.bytes)===hash(expected));
    assert.ok(found,`Missing or changed embedded bytes: ${source}`);
    assets.push({path:source,mime:found.mime,bytes:expected.length,sha256:hash(expected)});
  }
  const svg=decode(registry.get('/assets/adventure-badge.svg')).bytes.toString();assert.doesNotMatch(svg,/(?:href|src)\s*=["'](?:https?:|\/)/i);
  // The compat initializer consumes this inlined byte buffer, not its dormant fetch/streaming fallback.
  const wasmMatch=js.match(/["'](AGFzbQE[A-Za-z0-9+/=]+)["']/);assert.ok(wasmMatch,'Embedded Rapier WASM missing');
  const wasm=Buffer.from(wasmMatch[1],'base64');assert.ok(WebAssembly.validate(wasm));
  const module=await WebAssembly.compile(wasm),imports=WebAssembly.Module.imports(module),bindings={};
  for(const imported of imports){assert.equal(imported.kind,'function');bindings[imported.module]??={};bindings[imported.module][imported.name]=()=>0;}
  const instance=await WebAssembly.instantiate(module,bindings);assert.equal(typeof instance.exports.version,'function');
  // Execute the exact bundled physics initializer in Node. Only the React mount is replaced
  // in this in-memory probe copy; no browser/DOM/WebGL or delivered HTML is modified.
  const initializer=nodes.find(node=>node.type==='VariableDeclarator'&&node.init?.type==='ArrowFunctionExpression'&&node.end-node.start<100&&js.slice(node.start,node.end).includes('.init('));
  const physics=nodes.find(node=>node.type==='ClassDeclaration'&&['launch','addBall','step','dispose'].every(key=>node.body.body.some(method=>method.key?.name===key)));
  const audioClass=nodes.find(node=>node.type==='ClassDeclaration'&&['speak','contact','effect','update','start'].every(key=>node.body.body.some(method=>method.key?.name===key)));
  assert.ok(initializer&&physics&&audioClass,'Bundled production entry points not found');
  const construct=nodes.find(node=>node.type==='NewExpression'&&node.callee.name===physics.id.name);
  const mount=nodes.find(node=>node.type==='ExpressionStatement'&&node.end-node.start<250&&js.slice(node.start,node.end).includes('document.getElementById("root")'));
  assert.ok(construct?.arguments[0]?.type==='Identifier'&&mount,'Production mount/geometry not found');
  const instrumented=js.slice(0,mount.start)+`globalThis.__offlineProbe={initialize:${initializer.id.name},Physics:${physics.id.name},geometry:${construct.arguments[0].name},Audio:${audioClass.id.name}};`+js.slice(mount.end);
  let networkAttempts=0;const playedNarration=[];
  class MediaProbe{constructor(src){this.src=src;this.ended=false;playedNarration.push(src);}pause(){}play(){return Promise.resolve();}}
  const context=vm.createContext({console,Audio:MediaProbe,TextDecoder,TextEncoder,WebAssembly,atob,btoa,performance,fetch:()=>{networkAttempts++;throw new Error('Network prohibited in offline artifact probe');}});
  new vm.Script(instrumented).runInContext(context);
  await context.__offlineProbe.initialize();
  const table=new context.__offlineProbe.Physics(context.__offlineProbe.geometry);
  let bundledPhysics;
  try{
    table.addBall();table.launch(.85);for(let tick=0;tick<240;tick++)table.step(1/240);
    assert.ok(table.balls.length===1);assert.equal(networkAttempts,0);
    bundledPhysics={initialized:true,launchPower:.85,ticks:240,time:table.time,position:{...table.balls[0].body.translation()},colliders:table.world.colliders.len(),networkAttempts};
  }finally{table.dispose();}
  const audio=new context.__offlineProbe.Audio({music:0,sound:0,voice:.8,subtitles:true,reducedMotion:false});
  const narration=[];
  try{for(const chapter of ['forest','lake','mountain','rocket'])for(const ending of [false,true]){
    audio.speak(chapter,ending);const url=playedNarration.at(-1),assetPath=`/assets/audio/${chapter}-${ending?'end':'intro'}.mp3`;
    assert.equal(url,registry.get(assetPath));assert.equal(decode(url).mime,'audio/mpeg');narration.push(assetPath);
  }for(const cue of milestoneCues){audio.speakCue(cue);const url=playedNarration.at(-1),assetPath=`/assets/audio/${cue}.mp3`;assert.equal(url,registry.get(assetPath));assert.equal(decode(url).mime,'audio/mpeg');narration.push(assetPath);}}finally{audio.dispose();}
  assert.equal(playedNarration.length,expectedAudio.length);assert.equal(networkAttempts,0);
  return {artifact:offlinePath,bytes:Buffer.byteLength(html),sha256:hash(html),classicScriptCount:1,esmImports:0,externalHtmlResources:0,externalCssResources:0,emittedSidecarAssets:0,productionDevEntry:false,assets,wasm:{bytes:wasm.length,sha256:hash(wasm),valid:true,compiled:true,instantiatedWithStubbedHostImports:true,hostFunctionImports:imports.length,exports:Object.keys(instance.exports).length},bundledPhysics,bundledNarration:{resolvedByProductionSpeak:narration,allDataUris:true,networkAttempts,mediaAdapter:'Node source-capture adapter; no audio decode/playback claim'},scope:'Node artifact/resource probe; React mount replaced only in probe memory. Not browser, WebGL or file:// GUI validation'};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const result=await inspectOffline();
 const destination=process.argv[2];if(destination)await writeFile(destination,JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify(result,null,2));
}
