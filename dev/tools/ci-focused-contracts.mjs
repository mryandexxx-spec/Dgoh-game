// CI-OPT-G2: exact invocation contracts already owned by the focused runner.
// Source-level scripts and BOTH independent compiled formats are distinct.
export const CASES = Object.freeze({
  ci: [],
  pwa: [],
  storage: [
    'arch02b1-storage-acceptance',
    'arch02c-b1-checkpoint-acceptance',
    'arch02c-b2-transfer-acceptance',
    'arch02c-b3-b1c-b3-mandatory-boot-acceptance',
  ],
  clock: [
    'arch02d-b2-gameclock-daily-acceptance',
    'arch02d-b3-regen-clock-acceptance',
    'arch02d-b4-offline-clock-characterization',
  ],
  economy: ['econ01-energy-acceptance','econ01-daily-acceptance'],
  daily: ['arch02c-b5a-daily-claims-acceptance','arch02c-b5b-login-calendar-acceptance'],
  battle: [
    'arch02c-b4-b1-battle-commit-acceptance',
    'arch02c-b4-b2-entry-checkpoint-acceptance',
    'arch02c-b4-b3-reward-checkpoint-acceptance',
  ],
  conquest: [
    'arch02c-b4-b4a-conquest-claims-acceptance',
    'arch02c-b4-b4b1-conquest-disks-acceptance',
    'arch02c-b4-b4b2-conquest-economy-acceptance',
    'arch02d-b4b1-conquest-week-retention',
    'arch02d-b4b1b-archive-pressure',
  ],
  progression: [
    'arch02c-b6a-market-recycler-acceptance',
    'arch02c-b6b-upgrade-crafting-acceptance',
    'arch02c-b6c-feat-raid-acceptance',
  ],
  content: [],
  ui: [],
  render3d: [],
});
export const CONTENT_CASES = ['tests/arch01c2a-energy.mjs','tests/arch01c2b-node-open.mjs','tests/arch01c2c-nodes-digest.mjs'];
export const ARTIFACTS = ['dist/pwa/index.html','dist/artifact.html'];

const extraCompiled=[
  'legend-rules-acceptance','raid2-acceptance','find-live-sources','find-mode-sources',
  'find-runtime-model','battle-reentry-acceptance','atreides-command-browser',
  'battle-result-art-browser','squad-art-browser','hud01-resource-acceptance',
  'ui02-unified-header-acceptance','ui04-solari-asset-acceptance',
  'ui05-soostone-asset-acceptance','ui01-water-literjon-acceptance','ui01-candle-glowglobe-acceptance',
].map(id=>'tests/ci/'+id+'.mjs');
const sourceOnly=[
  'tests/ci/find-core.mjs','tests/ci/shield-vfx-acceptance.mjs','tests/ci/ui03-choam-art-acceptance.mjs',
  'tests/atreides-core.mjs','tests/atreides-preview.mjs',
  ...['baron-legend-contract','baron-legend-progress','baron-bh9-event','baron-bh9-encounters','baron-bh9-battle','baron-bh99-public-journey'].map(id=>'tests/'+id+'.mjs'),
];
const compiled=[...Object.values(CASES).flat().map(id=>'tests/ci/'+id+'.mjs'),...CONTENT_CASES,...extraCompiled,
  'tests/smoke/pkg10-lobby.mjs'];
if(new Set([...compiled,...sourceOnly]).size!==compiled.length+sourceOnly.length)throw Error('Duplicate focused owner');
export const FOCUSED_OWNERS=Object.freeze(Object.fromEntries([
  ...compiled.map(file=>['dev/'+file,'both-artifacts']),
  ...sourceOnly.map(file=>['dev/'+file,'source']),
]));
export function focusedOwner(file){return Object.hasOwn(FOCUSED_OWNERS,file)?FOCUSED_OWNERS[file]:null;}
export function directFocusedCommands(paths){
  return Object.keys(FOCUSED_OWNERS).filter(p=>paths.includes(p)).flatMap(p=>
    focusedOwner(p)==='source'?[[p.slice(4),[]]]:ARTIFACTS.map(a=>[p.slice(4),[a]]));
}
// A changed selection registry/proof is not allowed to self-certify via a
// two-command startup-only candidate run. Exercise representative contracts
// of every new route, in addition to the complete deterministic plan tests.
const bootstrapPaths=new Set(['dev/tools/ci-focused-contracts.mjs','dev/tools/ci-scoped-css-policy.mjs','dev/tools/ci-scoped-css-proof.mjs']);
export const impactBootstrap=paths=>paths.some(p=>bootstrapPaths.has(p));
export const BOOTSTRAP_DIRECT=Object.freeze(['dev/tests/ci/raid2-acceptance.mjs',
  'dev/tests/ci/find-core.mjs','dev/tests/ci/squad-art-browser.mjs','dev/tests/ci/battle-result-art-browser.mjs']);
export const BOOTSTRAP_ART=Object.freeze(['roster','expedition','combat']);
