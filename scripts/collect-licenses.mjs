import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const packages=['react','react-dom','scheduler','three','@dimforge/rapier3d-compat','@phosphor-icons/react','dseg'];
const sections=[],rows=[];
for(const name of packages){
 const directory=path.join(root,'node_modules',name),metadata=JSON.parse(await readFile(path.join(directory,'package.json'),'utf8'));
 let license;
 for(const filename of ['LICENSE','LICENSE.txt','LICENSE.md','DSEG-LICENSE.txt']){
  try{license=await readFile(path.join(directory,filename),'utf8');break;}catch(error){if(error.code!=='ENOENT')throw error;}
 }
 if(!license)throw new Error(`Missing license text for ${name}`);
 sections.push(`${name} ${metadata.version} (${metadata.license})\n${'='.repeat(72)}\n${license.trim()}`);
 rows.push(`| ${name} | ${metadata.version} | ${metadata.license} |`);
}
await mkdir(path.join(root,'docs'),{recursive:true});
await writeFile(path.join(root,'docs/THIRD_PARTY_LICENSES.txt'),sections.join('\n\n')+'\n');
await writeFile(path.join(root,'THIRD_PARTY_NOTICES.md'),`# Third-party notices\n\nOriginal project code is licensed under MIT. These bundled libraries and the score font keep their own licenses. Their full license texts are preserved in [docs/THIRD_PARTY_LICENSES.txt](docs/THIRD_PARTY_LICENSES.txt) and embedded in the standalone HTML.\n\n| Package | Build version | License |\n| --- | --- | --- |\n${rows.join('\n')}\n\nThe DSEG font also retains its original notice in public/assets/fonts/LICENSE.txt. The font is not relicensed under MIT. Artwork, characters, narration and trademarks are covered separately in [ASSET_LICENSES.md](ASSET_LICENSES.md).\n\nBuild tooling is installed through the locked npm dependency tree and keeps the licenses included with each package.\n`);
console.log(`Preserved ${packages.length} runtime/font license texts.`);
