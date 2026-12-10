import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url));
const dev = path.resolve(root,'../..');
process.chdir(root);
const mode = process.argv[2];
assert.ok(['--qualification','--player'].includes(mode),'choose --qualification or --player explicitly');
const qa = mode === '--qualification';
assert.equal(process.platform,'darwin','macOS/Xcode required');
assert.ok(!fs.existsSync('ios'),'existing Xcode project preserved; prepare a fresh checkout for this candidate');
const appId = qa ? 'org.dunegoh.ipaqualification' : 'org.dunegoh.game';
const scratch = fs.mkdtempSync(path.join(process.env.RUNNER_TEMP || os.tmpdir(),'dune-native-build-'));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
function exact(s,a,b) {
  assert.equal(s.split(a).length,2,'unexpected template: '+a.slice(0,100));
  return s.replace(a,()=>b);
}
function getObject(text,name,pattern) {
  const match=pattern.exec(text);
  assert.ok(match,'missing canonical manifest '+name);
  return JSON.parse(match[1]);
}
function safeFile(dir,name) {
  assert.ok(typeof name==='string' && !name.includes('\\') && !name.startsWith('/') &&
    name.split('/').every(p=>p && p!=='.' && p!=='..'),'unsafe manifest path');
  const resolved=path.join(dir,name);
  assert.ok(fs.lstatSync(resolved).isFile(),'not a regular bundled file: '+name);
  return resolved;
}
try {
  // Canonical builder: no deploy, no edits to game sources or published PWA.
  execFileSync('npm',['run','build','--','--target','pwa','--out',scratch],{cwd:dev,stdio:'inherit',timeout:420000});
  const pwa=path.join(scratch,'pwa');
  const sw=fs.readFileSync(path.join(pwa,'sw.js'),'utf8');
  const shell=getObject(sw,'SHELL',/const SHELL = (\{[^}]*\});/);
  const assets=getObject(sw,'ASSETS',/const ASSETS = (\[[^\]]*\]);/);
  assert.ok(assets.length>0 && Object.keys(shell).length>0,'empty canonical manifests');
  assert.equal(new Set(assets).size,assets.length,'duplicate asset');
  const names=[...Object.keys(shell),...assets];
  assert.equal(new Set(names).size,names.length,'duplicate bundled path');
  for(const name of ['index.html','app.js','app.css','babylon3d.js'])assert.ok(name in shell,'missing '+name);
  for(const name of names) {
    const bytes=fs.readFileSync(safeFile(pwa,name));
    if(name in shell)assert.equal(sha(bytes).slice(0,16),shell[name],'shell hash mismatch: '+name);
    else {
      const match=/\.([0-9a-f]{8})\.[^./]+$/.exec(name);
      assert.ok(name.startsWith('assets/') && match,'unhashed asset path: '+name);
      assert.equal(sha(bytes).slice(0,8),match[1],'asset hash mismatch: '+name);
    }
  }
  for(const kind of [/\.dgm$/,/\.ktx2$/, /\/decoder\.[0-9a-f]{8}\.js$/, /\/msc_basis_transcoder\.[0-9a-f]{8}\.wasm$/])assert.ok(assets.some(x=>kind.test(x)),'required asset category missing: '+kind);
  fs.rmSync('www',{recursive:true,force:true});fs.mkdirSync('www');
  for(const name of [...names,...(fs.existsSync(path.join(pwa,'BABYLON-LICENSE.md'))?['BABYLON-LICENSE.md']:[])]) {
    const target=path.join('www',name);
    fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(safeFile(pwa,name),target);
  }
  const tail=fs.readFileSync(path.join(dev,'src/pwa/tail.html'),'utf8').trim();
  assert.ok(tail.includes("navigator.serviceWorker.register('sw.js')"),'unexpected PWA registration');
  const style=/^<style>[\s\S]*?<\/style>/.exec(tail)?.[0];
  assert.ok(style,'missing original tail style');
  const html=fs.readFileSync('www/index.html','utf8');
  const nativeTail=style+'\n<script src="native-shell.js"></script>'+
    (qa?'\n<script src="qualification.js"></script>':'');
  fs.writeFileSync('www/index.html',exact(html,tail,nativeTail));
  assert.ok(!fs.readFileSync('www/index.html','utf8').includes('serviceWorker.register'),'SW registration retained');
  fs.copyFileSync('native-shell.js','www/native-shell.js');
  if(qa)fs.copyFileSync('qualification.js','www/qualification.js');
  assert.ok(!fs.existsSync('www/sw.js'),'native service worker file unexpectedly copied');
  for(const name of names.filter(n=>n!=='index.html'))assert.equal(sha(fs.readFileSync(path.join('www',name))),sha(fs.readFileSync(path.join(pwa,name))),'native changed game resource: '+name);
  const receipt={mode,appId,version:JSON.parse(fs.readFileSync(path.join(dev,'version.json'),'utf8')).v,origin:'capacitor://localhost',
    canonicalGameSha256:sha(fs.readFileSync(path.join(pwa,'app.js'))),assetCount:assets.length,
    assetsBytes:assets.reduce((n,f)=>n+fs.statSync(path.join(pwa,f)).size,0),
    files:Object.fromEntries([...names,'native-shell.js',...(qa?['qualification.js']:[])].sort().map(n=>[n,sha(fs.readFileSync(path.join('www',n)))]))};
  fs.mkdirSync('evidence',{recursive:true});fs.writeFileSync('evidence/web-receipt.json',JSON.stringify(receipt,null,2));
  fs.writeFileSync('capacitor.config.json',JSON.stringify({appId,appName:qa?'Dune IPA Qualification':'Dune GoH',webDir:'www',server:{hostname:'localhost',iosScheme:'capacitor'},ios:{scrollEnabled:false}},null,2));
  execFileSync('npx',['--no-install','cap','add','ios','--packagemanager','SPM'],{stdio:'inherit',timeout:180000});
  const app='ios/App/App';
  const scene=path.join(app,'SceneDelegate.swift'),delegate=path.join(app,'AppDelegate.swift'),plist=path.join(app,'Info.plist');
  let sceneSwift=fs.readFileSync(scene,'utf8');
  sceneSwift=exact(sceneSwift,'window?.rootViewController = CAPBridgeViewController()', 'window?.rootViewController = '+(qa?'DuneQualificationViewController':'DuneNativeViewController')+'()');
  sceneSwift=exact(sceneSwift,'    var window: UIWindow?',`    var window: UIWindow?
    private var duneWasBackgrounded = false
    func sceneDidEnterBackground(_ scene: UIScene) {
        duneWasBackgrounded = true
        (window?.rootViewController as? DuneNativeViewController)?.duneSuspend()
    }
    func sceneDidBecomeActive(_ scene: UIScene) {
        guard duneWasBackgrounded else { return }
        duneWasBackgrounded = false
        (window?.rootViewController as? DuneNativeViewController)?.duneResume()
    }`);
  assert.ok(sceneSwift.includes('SceneDelegateProxy.shared.scene(scene, willConnectTo: session'),'upstream scene proxy missing');
  fs.writeFileSync(scene,sceneSwift);
  const stock=fs.readFileSync(delegate,'utf8');
  assert.ok(stock.includes('import Capacitor') && !stock.includes('DuneNativeViewController'),'unexpected delegate');
  fs.writeFileSync(delegate,'import WebKit\n'+stock+'\n'+fs.readFileSync('NativeViewController.swift','utf8')+
    (qa?'\n'+fs.readFileSync('QualificationViewController.swift','utf8'):''));
  const pb=(cmd)=>execFileSync('/usr/libexec/PlistBuddy',['-c',cmd,plist],{stdio:'inherit'});
  const info=JSON.parse(execFileSync('/usr/bin/plutil',['-convert','json','-o','-',plist],{encoding:'utf8'}));
  const sc=info.UIApplicationSceneManifest?.UISceneConfigurations?.UIWindowSceneSessionRoleApplication;
  assert.equal(info.UIMainStoryboardFile,'Main');assert.equal(sc?.length,1);assert.equal(sc[0].UISceneStoryboardFile,'Main');
  pb('Delete :UIMainStoryboardFile');
  pb('Delete :UIApplicationSceneManifest:UISceneConfigurations:UIWindowSceneSessionRoleApplication:0:UISceneStoryboardFile');
  for(const key of ['UISupportedInterfaceOrientations','UISupportedInterfaceOrientations~ipad']) {
    pb('Delete :'+key);pb('Add :'+key+' array');
    pb('Add :'+key+':0 string UIInterfaceOrientationLandscapeLeft');
    pb('Add :'+key+':1 string UIInterfaceOrientationLandscapeRight');
  }
  // Existing game icon is used as the app icon; no new art or remote asset.
  const iconDir=path.join(app,'Assets.xcassets','AppIcon.appiconset');
  const iconSource=path.join('www','icon-512.png');
  assert.ok(fs.existsSync(iconSource),'missing canonical game icon');
  const iconManifest=JSON.parse(fs.readFileSync(path.join(iconDir,'Contents.json'),'utf8'));
  const filenames=[...new Set(iconManifest.images.map(x=>x.filename).filter(Boolean))];
  for(const filename of filenames){
    const target=path.join(iconDir,filename);
    if(!fs.existsSync(target))throw Error('missing template icon '+filename);
    const dims=execFileSync('/usr/bin/sips',['-g','pixelWidth','-g','pixelHeight',target],{encoding:'utf8'});
    const w=Number(/pixelWidth:\s*(\d+)/.exec(dims)?.[1]),h=Number(/pixelHeight:\s*(\d+)/.exec(dims)?.[1]);
    assert.ok(w>0 && h>0);
    execFileSync('/usr/bin/sips',['-z',String(h),String(w),iconSource,'--out',target],{stdio:'ignore'});
  }
  execFileSync('/usr/bin/plutil',['-lint',plist],{stdio:'inherit'});
  for(const [name,hash] of Object.entries(receipt.files))assert.equal(sha(fs.readFileSync(safeFile(path.join(app,'public'),name))),hash,'Capacitor copied bytes mismatch: '+name);
  assert.ok(!fs.existsSync(path.join(app,'public','sw.js')),'SW leaked into Xcode resources');
  if(!qa)assert.ok(!fs.existsSync(path.join(app,'public','qualification.js')),'QA leaked into player project');
  console.log('DUNE IPA prepared:',JSON.stringify({mode,appId,version:receipt.version,assetCount:receipt.assetCount,assetsBytes:receipt.assetsBytes,canonicalGameSha256:receipt.canonicalGameSha256}));
} finally {fs.rmSync(scratch,{recursive:true,force:true});}
