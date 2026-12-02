// CI-OPT-C/D: explicit live-browser contracts. File paths include direct
// consumers and shared/dynamic seams; do not infer ownership by filename alone.
// Shared boundaries retain every affected scenario. A new scenario is rejected
// until it is registered. Both artifacts and both iPhone sizes remain required.
export const ART_CASES=Object.freeze(['shared','roster','shop','archive','expedition','combat','utility']);
export const ART_RUNNER='dev/tests/ci/shop-art-browser.mjs';
export const ART_DIR='dev/tests/ci/shop-art/';
const sharedPaths=new Set([
 'dev/tools/ci-art-scenarios.mjs','dev/tools/ci-art-receipts.mjs', ART_RUNNER,
 'dev/tests/lib/serve.mjs','dev/tests/fixtures/saves/03-late.json',
 'dev/src/ui/events.js','dev/src/ui/router.js','dev/src/ui/common.js',
 'dev/src/ui/wiring.js','dev/src/ui/mouse.js','dev/src/ui/notifications.js',
 'dev/src/styles/index.css','dev/src/styles/base.css','dev/src/styles/landscape.css',
 'dev/src/styles/gfx-global-components.css','dev/src/styles/popups.css',
 'dev/src/styles/notifications.css','dev/src/core/format.js',
 'dev/src/core/state.js','dev/src/core/save.js','dev/src/core/store.js',
 'dev/src/boot.js','dev/src/main.js','dev/src/index.html',
 'dev/tools/build.mjs','dev/tools/split.config.mjs','dev/package.json','dev/package-lock.json',
]);
const domains=Object.freeze({
 shared:[
  'dev/src/ui/views/daily.js','dev/src/ui/calendar-icons.js','dev/src/ui/overlays/calendar.js',
  'dev/src/ui/views/feats.js','dev/src/ui/views/trials.js','dev/src/ui/overlays/info.js',
  'dev/src/styles/ui03-daily-calendar.css','dev/src/styles/ui02-unified-header.css',
 ],
 roster:[
  'dev/src/ui/views/squad.js','dev/src/ui/hero-card.js','dev/src/ui/hero-window.js',
  'dev/src/ui/skill-window.js','dev/src/ui/memory-screen.js','dev/src/ui/craft.js',
  'dev/src/ui/overlays/detail.js','dev/src/ui/overlays/info.js','dev/src/ui/portrait.js',
  'dev/src/styles/roster-art.css','dev/src/styles/roster.css','dev/src/styles/ui06-hero.css',
  'dev/src/styles/hero-card.css','dev/src/styles/hero-windows.css','dev/src/styles/hero.css',
  'dev/src/styles/stages3d.css','dev/src/render3d/scenes/hero.js',
  'dev/src/logic/progress.js','dev/src/logic/skill-up.js','dev/src/logic/relics.js',
 ],
 shop:[
  'dev/src/ui/views/shop.js','dev/src/ui/views/shop-catalog.js','dev/src/ui/views/conq.js',
  'dev/src/ui/recycler-screen.js','dev/src/ui/overlays/info.js',
  'dev/src/styles/shop-art.css','dev/src/styles/shops.css','dev/src/logic/gear.js',
  'dev/src/data/gear-recipes.js','dev/src/logic/conquest.js','dev/src/data/conquest-data.js',
  'dev/src/logic/economy.js','dev/src/logic/progress.js',
 ],
 archive:[
  'dev/src/ui/views/daily.js','dev/src/ui/overlays/calendar.js','dev/src/ui/calendar-icons.js',
  'dev/src/ui/views/feats.js','dev/src/ui/overlays/profile.js','dev/src/ui/rewards.js',
  'dev/src/ui/reward-tiles.js','dev/src/styles/ui03-daily-calendar.css',
  'dev/src/styles/ui04-profile.css','dev/src/styles/rewards.css','dev/src/styles/meta.css',
  'dev/src/logic/daily.js','dev/src/logic/economy.js','dev/src/logic/rewards.js',
 ],
 expedition:[
  'dev/src/ui/views/camp.js','dev/src/ui/views/campaign20.js','dev/src/ui/views/raid.js',
  'dev/src/ui/views/legend.js','dev/src/ui/views/baron-journey.js','dev/src/ui/views/story-events.js',
  'dev/src/ui/views/conq.js','dev/src/styles/campaign20.css','dev/src/styles/campaigns.css',
  'dev/src/styles/conquest-r11.css','dev/src/styles/conquest.css','dev/src/styles/map.css','dev/src/styles/raid-art.css',
  'dev/src/data/campaigns.js','dev/src/data/campaign-map-presets.js','dev/src/data/journeys.js',
  'dev/src/logic/campaign-gates.js','dev/src/logic/campaign-map.js','dev/src/logic/conquest.js',
  'dev/src/data/conquest-data.js','dev/src/logic/rewards.js','dev/src/logic/journey-gates.js',
 ],
 combat:[
  'dev/src/ui/battle/battle-ui.js','dev/src/ui/overlays/squad-select.js',
  'dev/src/ui/overlays/battle-settings.js','dev/src/ui/reward-tiles.js','dev/src/ui/rewards.js',
  'dev/src/styles/squad-art.css','dev/src/styles/battle-result-art.css','dev/src/styles/battle-fx.css',
  'dev/src/styles/battle.css','dev/src/styles/battle-side.css','dev/src/styles/battle3d.css',
  'dev/src/styles/gauges.css','dev/src/logic/rewards.js','dev/src/logic/economy.js',
  'dev/src/render3d/scenes/arena.js','dev/src/render3d/scenes/hero.js',
 ],
 utility:[
  'dev/src/ui/recycler-screen.js','dev/src/ui/views/shop.js','dev/src/ui/views/shop-catalog.js',
  'dev/src/ui/overlays/profile.js','dev/src/ui/overlays/info.js','dev/src/ui/views/rules.js',
  'dev/src/styles/shop-art.css','dev/src/styles/shops.css','dev/src/styles/ui04-profile.css',
  'dev/src/styles/meta.css','dev/src/styles/ui2-secondary.css','dev/src/logic/recycler.js',
  'dev/src/logic/gear.js','dev/src/logic/progress.js','dev/src/logic/economy.js',
 ],
});
export function artCasesForPaths(paths) {
 if(!Array.isArray(paths))throw Error('Art scenario paths required');
 const selected=new Set();
 for(const p of paths){
  if(p.startsWith(ART_DIR)){
   const id=p.slice(ART_DIR.length).replace(/\.mjs$/,'');
   if(!ART_CASES.includes(id)||p!==ART_DIR+id+'.mjs')throw Error('Unregistered art scenario: '+p);
   selected.add(id);continue;
  }
  if(sharedPaths.has(p)||p.startsWith('dev/assets/ui/shop/')||
     p.startsWith('dev/assets/font/')||p.startsWith('dev/src/assets/')){
    ART_CASES.forEach(id=>selected.add(id));continue;
  }
  for(const id of ART_CASES)if(domains[id].includes(p))selected.add(id);
  if(p.startsWith('dev/src/logic/battle/'))selected.add('combat');
  if(p.startsWith('dev/src/render3d/scenes/campaign-')||p.startsWith('dev/assets/ui/raid/'))selected.add('expedition');
 }
 return ART_CASES.filter(id=>selected.has(id));
}
export function parseArtCases(args) {
 if(args.length===0)return [...ART_CASES];
 if(args.length!==1||!args[0].startsWith('--cases='))throw Error('Expected --cases=case[,case]');
 const selected=args[0].slice(8).split(',');
 if(!selected.length||selected.some(id=>!ART_CASES.includes(id))||new Set(selected).size!==selected.length)
  throw Error('Invalid art scenario list: '+args[0]);
 return ART_CASES.filter(id=>selected.includes(id));
}
