import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url));
process.chdir(root);
if (process.platform !== 'darwin') throw Error('Q0 requires macOS and Xcode');
if (fs.existsSync('ios')) throw Error('Q0 requires a fresh, isolated ios directory');
execFileSync('npx',['--no-install','cap','add','ios','--packagemanager','SPM'],{stdio:'inherit'});
const delegate = 'ios/App/App/AppDelegate.swift';
const scene = 'ios/App/App/SceneDelegate.swift';
const plist = 'ios/App/App/Info.plist';
const stock = 'window?.rootViewController = CAPBridgeViewController()';
const sceneSwift = fs.readFileSync(scene,'utf8');
if (sceneSwift.split(stock).length !== 2 ||
    !sceneSwift.includes('SceneDelegateProxy.shared.scene(scene, willConnectTo: session')) {
  throw Error('Unexpected Capacitor SceneDelegate; do not patch blindly');
}
// Capacitor 8.6.2 creates the actual root programmatically. Storyboard-only
// customization is ineffective. Use exactly one programmatic probe root.
fs.writeFileSync(scene,sceneSwift.replace(stock,'window?.rootViewController = DuneProbeViewController()'));
const plistJson = () => JSON.parse(execFileSync('/usr/bin/plutil',['-convert','json','-o','-',plist],{encoding:'utf8'}));
const info = plistJson();
const config = info.UIApplicationSceneManifest?.UISceneConfigurations?.UIWindowSceneSessionRoleApplication;
if (info.UIMainStoryboardFile !== 'Main' || config?.length !== 1 ||
    config[0].UISceneStoryboardFile !== 'Main' ||
    config[0].UISceneDelegateClassName !== '$(PRODUCT_MODULE_NAME).SceneDelegate') {
  throw Error('Unexpected Capacitor scene manifest; do not patch blindly');
}
execFileSync('/usr/libexec/PlistBuddy',['-c','Delete :UIMainStoryboardFile',plist]);
execFileSync('/usr/libexec/PlistBuddy',['-c','Delete :UIApplicationSceneManifest:UISceneConfigurations:UIWindowSceneSessionRoleApplication:0:UISceneStoryboardFile',plist]);
const fixed = plistJson();
if ('UIMainStoryboardFile' in fixed ||
    'UISceneStoryboardFile' in fixed.UIApplicationSceneManifest.UISceneConfigurations.UIWindowSceneSessionRoleApplication[0] ||
    fixed.UILaunchStoryboardName !== info.UILaunchStoryboardName) {
  throw Error('Scene manifest verification failed');
}
execFileSync('/usr/bin/plutil',['-lint',plist],{stdio:'inherit'});
console.log('Verified programmatic DuneProbeViewController root and single-scene manifest.');
const swift = fs.readFileSync(delegate,'utf8');
if (!swift.includes('import Capacitor') || swift.includes('DuneProbeViewController')) throw Error('Unexpected AppDelegate');
fs.writeFileSync(delegate,'import WebKit\n' + swift + '\n' + fs.readFileSync('ProbeViewController.swift','utf8'));
console.log('Prepared isolated Xcode probe; default Capacitor WebView configuration preserved.');
