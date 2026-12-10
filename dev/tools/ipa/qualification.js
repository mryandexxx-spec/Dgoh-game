'use strict';
// Synthetic simulator ONLY. No test hooks are shipped in --player.
(() => {
  const marker='dune-ipa-q1-test-phase';
  const key='dune-goh-v1';
  const value=localStorage.getItem(marker);
  const phase=value==='restart'?'restart':value==='resume'?'resume':'first';
  const report={phase,tests:{},errors:{},origin:location.origin};
  const post=body=>window.webkit.messageHandlers.duneQualification.postMessage(body);
  const stage=s=>post({stage:phase+':'+s});
  function assert(x,msg){if(!x)throw Error(msg);}
  const delay=ms=>new Promise(r=>setTimeout(r,ms));
  async function until(fn,ms=90000){
    const end=Date.now()+ms;
    do {if(fn())return;await delay(200);}while(Date.now()<end);
    throw Error('timed out');
  }
  const raw=()=>localStorage.getItem(key);
  const checked=()=>loadSave.checkpoint.inspect();
  const active=()=>start.writerLifecycle().reason==='active' &&
    !start.writerLifecycle().blocked && loadSave.writer.state().status==='owned';
  async function test(name,fn){
    stage(name);
    try {await fn();report.tests[name]=true;}
    catch(e){report.tests[name]=false;report.errors[name]=String(e?.message||e);}
  }
  async function run(){
    await test('boot',async()=>{
      await until(()=>active()&&!!document.querySelector('.lobby'));
      assert(checked().primary.status==='ok','primary not verified');
      assert(location.origin==='capacitor://localhost' && isSecureContext,'wrong local origin');
      assert(innerWidth>innerHeight,'portrait orientation');
      assert(!document.querySelector('#save-writer-blocked'),'blocked writer');
      assert(document.querySelector('#appver')?.textContent?.startsWith('v192'),'wrong game version');
    });
    if(!report.tests.boot)throw Error('ordinary boot failed');
    await test('graphics',async()=>{
      assert(await loadB3(),'Babylon chunk failed');
      await until(()=>HAS3D && MODEL_DATA.leto && MODEL_DATA.paul && MODEL_DATA.duncan &&
        Object.keys(KTX2).length>0 && curHost()?.frames>0);
      assert(B3 && globalThis.__B3,'engine missing');
      const host=curHost();
      assert(host.engine.webGLVersion===2,'WebGL2 engine not active');
      // Observe the actual existing authored character texture decoder, not a
      // second rendering engine or a fabricated texture readiness flag.
      await until(()=>KTX2_ST===1 || KTX2_ST===-1,45000);
      assert(KTX2_ST===1,'actual KTX2 renderer fell back to JPEG');
      report.graphics={models:Object.keys(MODEL_DATA).sort(),ktx2Buffers:Object.keys(KTX2).length,ktx2Decoded:KTX2_ST===1,
        frames:host.frames,viewport:[innerWidth,innerHeight],version:document.querySelector('#appver').textContent};
    });
    await test('localResources',async()=>{
      const paths=[assetUrl('models/leto-meshy.dgm'),assetUrl('ktx2/decoder.js'),assetUrl('ktx2/msc_basis_transcoder.wasm')];
      assert(paths.every(Boolean),'missing canonical model/decoder map');
      for(const path of paths){
        const url=new URL(path,location.href);assert(url.protocol==='capacitor:'&&url.hostname==='localhost','remote dependency');
        const res=await fetch(url);assert(res.ok,'local resource failed '+path);
        const b=new Uint8Array(await res.arrayBuffer());assert(b.length>4,'empty resource');
        if(path.endsWith('.wasm'))assert(WebAssembly.validate(b),'invalid actual WASM decoder');
      }
      const remote=performance.getEntriesByType('resource').filter(x=>/^https?:/.test(x.name));
      assert(remote.length===0,'remote resource observed: '+remote.map(x=>x.name).join(','));
      assert(!navigator.serviceWorker?.controller,'unexpected service worker');
    });
    if(phase==='first'){
      await test('verifiedExport',()=>{
        metaClick({saveexp:1});
        const code=document.querySelector('#savecode')?.value;
        assert(code && decodeURIComponent(escape(atob(code)))===raw(),'export is not verified stored primary');
      });
      await test('protectedImport',async()=>{
        const before=raw(),candidate=JSON.parse(before);
        candidate.profile.nick='IPA-Q1-TEST';
        candidate.solari+=137;
        metaClick({saveimp:1});
        const input=document.querySelector('#savecode');assert(input,'import UI missing');
        input.value=btoa(unescape(encodeURIComponent(JSON.stringify(candidate))));
        metaClick({saveload:1});
        assert(raw()===before && document.querySelector('[data-saveconfirm]'),'code preview mutated or missing confirmation');
        // Cancel that preview by opening the normal import dialog again.
        // The synthetic File exercises the actual async JSON parser, ticket,
        // writer authority, preview and confirm path. The system file picker
        // itself remains a separate physical-device acceptance.
        metaClick({saveimp:1});
        const fileInput=document.querySelector('#savefile');
        assert(fileInput,'JSON input missing');
        const dt=new DataTransfer();
        dt.items.add(new File([JSON.stringify(candidate)],'synthetic-ipa-q1.json',{type:'application/json'}));
        fileInput.files=dt.files;
        assert(fileInput.files.length===1,'synthetic JSON file not attached');
        metaClick({savefileload:1});
        await until(()=>!!document.querySelector('[data-saveconfirm]'),10000);
        assert(raw()===before,'JSON preview mutated primary');
        metaClick({saveconfirm:1});
        if(start.writerLifecycle().reason!=='import-verified-reload' && document.querySelector('[data-saveconfirm]'))metaClick({saveconfirm:1});
        assert(start.writerLifecycle().reason==='import-verified-reload' && start.writerLifecycle().blocked,'old session not retired');
        const committed=JSON.parse(raw());
        assert(committed.profile.nick===candidate.profile.nick && committed.solari===candidate.solari,'import not committed');
        assert(JSON.parse(localStorage.getItem(key+'.backup')).raw===before,'predecessor not preserved');
        assert(!loadSave.writer.check().ok,'old writer still owns');
        report.expectedSolari=committed.solari;
        localStorage.setItem(marker,'restart');
      });
    }else{
      await test('retainedProgress',()=>{
        const saved=JSON.parse(raw());
        assert(saved.profile.nick==='IPA-Q1-TEST','imported account not restored');
        assert(S.profile.nick===saved.profile.nick && S.solari===saved.solari,'RAM differs from verified store');
        report.expectedSolari=saved.solari;
      });
      if(phase==='restart')localStorage.setItem(marker,'resume');
    }
    post(report);
  }
  run().catch(e=>{report.errors.fatal=String(e?.message||e);post(report);});
})();
