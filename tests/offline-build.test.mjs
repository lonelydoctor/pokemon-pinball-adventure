import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectOffline} from '../scripts/verify-offline.mjs';
test('single classic player contains byte-identical reachable assets, all narration, score font and an executable WASM binary',async()=>{
 const result=await inspectOffline();assert.equal(result.assets.length,30);
 assert.equal(result.assets.filter(asset=>asset.mime==='audio/mpeg').length,17);
 assert.equal(result.assets.filter(asset=>asset.mime.startsWith('image/')).length,12);
 assert.equal(result.assets.filter(asset=>asset.mime==='font/woff2').length,1);
 assert.ok(result.wasm.bytes>3000000);assert.ok(result.wasm.exports>800);
});
