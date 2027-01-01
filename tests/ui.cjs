const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
async function fillField(page,selector,value) {
 const fill=page.fill.bind(page);
 await fill(selector,value);
 await page.waitForTimeout(180);
}
async function fillLinkField(page,value) {
 await fillField(page,'#links',value);
}
async function seedStateOnNextNavigation(page,state,key) {
 const raw=JSON.stringify(state);
 await page.addInitScript(()=>document.addEventListener('DOMContentLoaded',()=>{const details=document.getElementById('commandDetails');if(details)details.open=true;}));
 await page.addInitScript(({raw,key})=>{
  if(sessionStorage.getItem(key)==='1')return;
  localStorage.removeItem('builder.draft');localStorage.removeItem('builder.draft.backup');
  localStorage.setItem('builder.state',raw);
  localStorage.setItem('builder.state.backup',raw);
  sessionStorage.setItem(key,'1');
 },{raw,key});
}
async function reloadWithState(page,state,key) {
 await seedStateOnNextNavigation(page,state,key);
 await page.reload();
}
async function readStoredState(page) {
 return page.evaluate(()=>{
  const read=key=>{try{return JSON.parse(localStorage.getItem(key)||'null');}catch(e){return null;}};
  const bases=[read('builder.state'),read('builder.state.backup')].filter(value=>value&&Array.isArray(value.history));
  const base=bases.sort((a,b)=>(b.storageRevision||0)-(a.storageRevision||0))[0] || {};
  const drafts=[read('builder.draft'),read('builder.draft.backup')].filter(Boolean);
  const draft=drafts.sort((a,b)=>(b.storageRevision||0)-(a.storageRevision||0))[0];
  return draft && (draft.storageRevision||0)>(base.storageRevision||0)
    ? {...base,...draft,history:base.history||[],notesDailyHistory:base.notesDailyHistory||[]}
    : base;
 });
}
async function seedPrimaryStateOnNextNavigation(page,state,key) {
 const raw=JSON.stringify(state);
 await page.addInitScript(({raw,key})=>{
  if(sessionStorage.getItem(key)==='1')return;
  localStorage.removeItem('builder.state.backup');
  localStorage.removeItem('builder.draft');localStorage.removeItem('builder.draft.backup');
  localStorage.setItem('builder.state',raw);
  sessionStorage.setItem(key,'1');
 },{raw,key});
 await page.reload();
}
(async()=>{
 const server=http.createServer((req,res)=>{
  const name=req.url==='/'?'index.html':req.url.slice(1);
  if(!['index.html','engine.js','app.js','app-version.js','styles.css','notes-ui.js'].includes(name)){res.writeHead(404);res.end();return;}
  res.setHeader('Content-Type',name.endsWith('.js')?'application/javascript':name.endsWith('.css')?'text/css':'text/html');
  if(name==='app-version.js') res.end('window.APP_VERSION='+JSON.stringify(fs.readFileSync(path.join(root,'.github/release-version'),'utf8').trim())+';');
  else res.end(fs.readFileSync(path.join(root,name)));
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch();
 const context=await browser.newContext({viewport:{width:390,height:844},permissions:['clipboard-read','clipboard-write']});
 const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  const url='http://127.0.0.1:'+server.address().port;
  await page.addInitScript(()=>{const key='__preview_first_document',alreadyOpened=sessionStorage.getItem(key)==='1';sessionStorage.setItem(key,'1');if(alreadyOpened)document.addEventListener('DOMContentLoaded',()=>{const d=document.getElementById('commandDetails');if(d)d.open=true;});});
  await page.goto(url);
  assert.deepEqual(await page.locator('#engines button[data-value] small').evaluateAll(nodes=>nodes.map(n=>n.textContent)),['Nightly · Reels','0xvd · Story']);
  assert.equal(await page.locator('#copyAction').inputValue(),'clipboard');assert.equal(await page.locator('#copyAction option').count(),2);assert.equal(await page.locator('#cuts .cut').count(),0);
  // Real input changes trigger the app's debounced persistence path.
  await fillLinkField(page,'reel/persistencefixture');
  await page.waitForTimeout(260);
  assert.equal(await page.locator('#commandDetails').evaluate(el=>el.open),false);
  assert.equal(await page.locator('#output').textContent(),'','Closed command preview must not receive per-edit DOM updates.');
  await page.locator('#commandDetails').evaluate(el=>{el.open=true;});
  assert.match(await page.locator('#output').textContent(),/--no-playlist/);
  await fillLinkField(page,'');
  const bootDebug=await page.evaluate(()=>{
   const read=key=>{try{return JSON.parse(localStorage.getItem(key)||'null');}catch(e){return null;}};
   return {
    primary:read('builder.state'),backup:read('builder.state.backup'),
    linksValue:document.getElementById('links').value,
    modesHandler:typeof document.getElementById('modes').onclick,
    linksHandler:typeof document.getElementById('links').oninput,
    settingsPanel:!!document.getElementById('settingsPanel'),
    scripts:Array.from(document.scripts).map(script=>script.src.split('/').pop()),
    readyState:document.readyState
   };
  });
  console.log('APP_BOOT_DEBUG',JSON.stringify({bootDebug,pageErrors:errors}));
  assert.ok(bootDebug.primary,'App state did not persist after editing the links field.');
  const fixtureBaseState=await readStoredState(page);

  const splitStorage=await page.evaluate(()=>({
   archive:JSON.parse(localStorage.getItem('builder.state')||'null'),
   draft:JSON.parse(localStorage.getItem('builder.draft')||'null'),
   draftBackup:JSON.parse(localStorage.getItem('builder.draft.backup')||'null')
  }));
  assert.ok(splitStorage.archive&&splitStorage.draft&&splitStorage.draftBackup,'archive and two independent draft copies are stored');
  assert.equal(Object.prototype.hasOwnProperty.call(splitStorage.draft,'history'),false);
  assert.equal(Object.prototype.hasOwnProperty.call(splitStorage.draft,'notesDailyHistory'),false);
  // A corrupt primary draft must recover from the independent backup without replacing the archive.
  const recoveryContext=await browser.newContext({viewport:{width:390,height:844}});
  const recoveryPage=await recoveryContext.newPage();
  const recoveryBase={...fixtureBaseState,storageRevision:100};
  const recoveryDraft={...fixtureBaseState,storageRevision:101,links:'reel/recovered-from-draft',history:undefined,notesDailyHistory:undefined};
  await recoveryPage.addInitScript(({base,draft})=>{
   localStorage.setItem('builder.state',JSON.stringify(base));localStorage.setItem('builder.state.backup',JSON.stringify(base));
   localStorage.setItem('builder.draft','broken draft');localStorage.setItem('builder.draft.backup',JSON.stringify(draft));
  },{base:recoveryBase,draft:recoveryDraft});
  await recoveryPage.goto(url);
  assert.match(await recoveryPage.inputValue('#links'),/recovered-from-draft/);
  const recoveredState=await readStoredState(recoveryPage);
  assert.deepEqual(recoveredState.history,recoveryBase.history);
  assert.deepEqual(recoveredState.notesDailyHistory,recoveryBase.notesDailyHistory);
  await recoveryContext.close();

  const compactContext=await browser.newContext({viewport:{width:390,height:844},permissions:['clipboard-read','clipboard-write']});
  const compactPage=await compactContext.newPage();
  const compactFixture=JSON.parse(JSON.stringify(fixtureBaseState));
  compactFixture.history=[{date:new Date().toISOString(),count:1,urls:['reel/HistorySnapshot123'],mode:'av',engine:'normal',command:'legacy duplicated command',snapshot:{schema:3,settings:compactFixture.settings,links:'reel/HistorySnapshot123',cuts:[],selection:{only:'',after:'',before:''}}}];
  await seedStateOnNextNavigation(compactPage,compactFixture,'fixture-history-compaction');
  await compactPage.goto(url);
  const compactedState=await readStoredState(compactPage);
  assert.equal(Object.prototype.hasOwnProperty.call(compactedState.history[0],'command'),false);
  assert.ok(compactedState.history[0].snapshot);
  await compactPage.click('#historyBtn');await compactPage.locator('.history-day > summary').first().click();
  await compactPage.locator('.history-item summary').first().click();
  await compactPage.locator('.history-item').first().getByRole('button',{name:'Kopyala',exact:true}).click();
  const rebuiltHistoryCommand=await compactPage.evaluate(()=>navigator.clipboard.readText());
  assert.match(rebuiltHistoryCommand,/reel\/HistorySnapshot123/);assert.match(rebuiltHistoryCommand,/--no-playlist/);
  await compactContext.close();

  const previewContext=await browser.newContext({viewport:{width:390,height:844}});
  const previewPage=await previewContext.newPage();
  const previewErrors=[];previewPage.on('pageerror',e=>previewErrors.push(e.message));
  // Large command histories render in bounded pages without dropping records.
  const largeHistoryState=JSON.parse(JSON.stringify(fixtureBaseState));
  largeHistoryState.history=Array.from({length:125},(_,i)=>({
   date:new Date(Date.UTC(2026,9,29,12,0,i)).toISOString(),
   count:i+1,mode:'av',engine:'normal',command:'history-'+i,urls:[]
  }));
  await seedStateOnNextNavigation(previewPage,largeHistoryState,'fixture-large-history');
  await previewPage.goto(url);
  await previewPage.click('#historyBtn');
  const historyDebug=await previewPage.evaluate(()=>{
   const read=key=>{try{return JSON.parse(localStorage.getItem(key)||'null');}catch(e){return null;}};
   const button=document.getElementById('historyBtn');
   return {url:location.href,primary:read('builder.state')?.history?.length,backup:read('builder.state.backup')?.history?.length,
    panelHidden:document.getElementById('historyPanel').hidden,historyButtonHandler:typeof button.onclick,
    historyExpanded:button.getAttribute('aria-expanded'),status:document.getElementById('status').textContent,
    historyText:document.getElementById('history').textContent.slice(0,120)};
  });
  console.log('HISTORY_FIXTURE_DEBUG',JSON.stringify({...historyDebug,pageErrors:previewErrors}));
  assert.deepEqual(previewErrors,[]);
  assert.equal(await previewPage.locator('.history-item').count(),50);
  assert.equal(await previewPage.locator('#historyMore').count(),1);
  await previewPage.click('#historyMore');
  assert.equal(await previewPage.locator('.history-item').count(),100);
  await previewPage.click('#historyMore');
  assert.equal(await previewPage.locator('.history-item').count(),125);
  assert.equal(await previewPage.locator('#historyMore').count(),0);
  await previewContext.close();
  // UI labels must not start a text selection; editable content stays native.
  await page.locator('h2').first().dblclick();
  assert.equal(await page.evaluate(()=>getSelection().toString()),'');
  for(const selector of ['button','summary','h2','.muted'])
    assert.ok((await page.locator(selector).evaluateAll(nodes=>nodes.map(el=>getComputedStyle(el).userSelect))).every(value=>value==='none'));
  for(const selector of ['input','textarea','pre'])
    assert.ok((await page.locator(selector).evaluateAll(nodes=>nodes.map(el=>getComputedStyle(el).userSelect))).every(value=>value==='text'));
  for(const selector of ['button','summary','input','textarea'])
    assert.ok((await page.locator(selector).evaluateAll(nodes=>nodes.map(el=>getComputedStyle(el).webkitTapHighlightColor))).every(value=>value==='rgba(0, 0, 0, 0)'));

  const removalContext=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const removal=await removalContext.newPage();
  await seedStateOnNextNavigation(removal,{
   schema:3,settings:{engine:'normal',mode:'av',extraCommands:''},links:'',cuts:[],history:[],
   notes:'stories/saved.notes/999 V',notesReels:'',notesStories:'stories/saved.notes/999 V',
   activeNotesTab:'stories',notesDailyHistory:[{date:'2026-10-28',notes:'stories/archive/998 S'}],
   selection:{only:'',after:'',before:''},newLink:''
  },'fixture-removal-state');
  await removal.goto(url);
  for(const width of [320,390,650]) {
    await removal.setViewportSize({width,height:844});
    const preview=await removal.locator('#links').evaluate(el=>{el.scrollTop=1000;return {top:el.scrollTop,fits:el.scrollHeight<=el.clientHeight,overflow:getComputedStyle(el).overflowY};});
    assert.deepEqual(preview,{top:0,fits:true,overflow:'hidden'});
  }
  await removal.setViewportSize({width:390,height:844});
  await fillLinkField(removal,'stories/example/123/\nreel/ABC/\np/POST/\nhttps://instagram.com/stories/example/123?utm_source=x');
  assert.equal(await removal.locator('#linkList .link-row').count(),3);
  await removal.locator('#linkList .link-row button').first().tap();
  assert.equal(await removal.locator('#linkList .link-row').count(),2);
  assert.doesNotMatch(await removal.inputValue('#links'),/example\/123/);
  assert.match(await removal.textContent('#output'),/reel\/ABC/);assert.doesNotMatch(await removal.textContent('#output'),/example\/123/);
  await removal.reload();
  assert.equal(await removal.locator('#linkList .link-row').count(),2);
  assert.equal((await readStoredState(removal)).notes,'stories/saved.notes/999 V');
  assert.equal((await readStoredState(removal)).notesDailyHistory.find(r=>r.date==='2026-10-28').notes,'stories/archive/998 S');
  await removal.locator('#linkList .link-row button').last().tap();
  assert.equal(await removal.locator('#linkList .link-row').count(),1);
  await removal.locator('#linkList .link-row button').first().tap();
  assert.equal(await removal.locator('#linkList .link-row').count(),0);
  assert.equal(await removal.locator('#copy').isDisabled(),true);
  await fillLinkField(removal,'@example.user\nstories/other/2');
  await removal.locator('#linkList .link-row button').first().tap();
  assert.equal(await removal.locator('#linkList .link-row').count(),1);
  await fillLinkField(removal,Array.from({length:20},(_,i)=>'reel/CLIP'+i+'/').join('\n'));
  const enteredScroll=await removal.locator('#links').evaluate(el=>{el.scrollTop=el.scrollHeight;return {top:el.scrollTop,overflow:getComputedStyle(el).overflowY};});
  assert.ok(enteredScroll.top>0);assert.equal(enteredScroll.overflow,'auto');
  const scroll=await removal.locator('#linkList').evaluate(el=>{el.scrollTop=el.scrollHeight;return {top:el.scrollTop,overflow:el.scrollHeight>el.clientHeight,bar:getComputedStyle(el,'::-webkit-scrollbar').display};});
  assert.equal(scroll.overflow,true);assert.ok(scroll.top>0);assert.equal(scroll.bar,'none');
  await removal.locator('#linkList .link-row button').last().tap();
  assert.equal(await removal.locator('#linkList .link-row').count(),19);
  assert.doesNotMatch(await removal.inputValue('#links'),/CLIP19/);
  assert.ok(await removal.evaluate(()=>{window.scrollTo(0,document.body.scrollHeight);return window.scrollY;})>0);
  await removalContext.close();

  assert.equal(await page.getAttribute('#modes [data-value=av]','aria-pressed'),'true');
  assert.equal(await page.getAttribute('#modes [data-value=frame]','aria-pressed'),'false');
  assert.equal(await page.locator('#frameSection').isVisible(),false);
  assert.equal(await page.locator('#audioFormat').count(),0);
  // Time controls follow parsed links, and hiding never discards selections.
  for(const mode of ['av','video','frame','frame_sclip','audio','still']) {
    await page.click('#modes [data-value='+mode+']');
    for(const text of ['', 'https://example.org/not-instagram']) {
      await fillLinkField(page,text);
      assert.equal(await page.locator('#cutSection').isVisible(),false);
      assert.equal(await page.locator('#frameSection').isVisible(),false);
    }
    await fillLinkField(page,'reel/TimeGate');
    assert.equal(await page.locator('#cutSection').isVisible(),['av','video'].includes(mode));
    assert.equal(await page.locator('#frameSection').isVisible(),['frame','frame_sclip'].includes(mode));
    await page.locator('#linkList button').click();
    assert.equal(await page.locator('#cutSection').isVisible(),false);
    assert.equal(await page.locator('#frameSection').isVisible(),false);
  }
  await page.click('#modes [data-value=av]');await fillLinkField(page,'reel/TimeGate');
  await page.click('#addCut');await page.locator('#cuts input').nth(0).fill('0');await page.locator('#cuts input').nth(1).fill('3');
  await fillLinkField(page,'');assert.equal(await page.locator('#cutSection').isVisible(),false);
  assert.equal(await page.locator('#cuts input').nth(1).inputValue(),'3');
  await fillLinkField(page,'reel/TimeGate');assert.equal(await page.locator('#cutSection').isVisible(),true);
  assert.match(await page.textContent('#output'),/--download-sections "\*0-3"/);
  await page.click('#fullVideo');await page.click('#modes [data-value=frame]');
  assert.equal(await page.locator('#frameTimes button').count(),2);
  assert.equal(await page.locator('#frameTimes [data-frame-time="0.5"]').textContent(),'0,5 saniye');
  assert.equal(await page.locator('#frameTimes [data-frame-time="1.0"]').textContent(),'1,0 saniye');
  assert.equal(await page.getAttribute('#frameTimes [data-frame-time="0.5"]','aria-pressed'),'true');
  assert.match(await page.textContent('#output'),/abs\(t-0\.5\)/);
  await page.click('#frameTimes [data-frame-time="1.0"]');
  assert.equal(await page.getAttribute('#frameTimes [data-frame-time="1.0"]','aria-pressed'),'true');
  assert.match(await page.textContent('#output'),/abs\(t-1\)/);
  await page.click('#modes [data-value=still]');
   assert.equal(await page.locator('#frameSection').isVisible(),false);
   assert.match(await page.textContent('#output'),/--download-sections "\*0-1"/);
   assert.equal((await readStoredState(page)).settings.frameTime,'1.0');
  assert.match(await page.textContent('#output'),/--download-sections "\*0-1"/);
  await fillLinkField(page,'');await page.click('#modes [data-value=av]');
await page.click('#checkUpdate');
  assert.match(await page.textContent('#updateStatus'),/Android uygulamasında/);
  await page.evaluate(()=>{window.Android={checkUpdates(){window.setUpdateStatus('Uygulama güncel.',false);}};});
  await page.click('#checkUpdate');
  assert.equal(await page.textContent('#updateStatus'),'Uygulama güncel.');
  assert.equal(await page.locator('#checkUpdate').isDisabled(),false);
  await page.evaluate(()=>{delete window.Android;window.setUpdateStatus('İndiriliyor',true);});
  assert.equal(await page.locator('#checkUpdate').isDisabled(),true);
  await page.evaluate(()=>window.setUpdateStatus('',false));
  assert.equal(await page.locator('#updateSection').count(),0);
  assert.equal(await page.locator('#checkUpdate svg').count(),1);assert.equal(await page.textContent('#checkUpdate'),'');
  const updateStyle=()=>page.locator('#checkUpdate').evaluate(el=>{const s=getComputedStyle(el);return {background:s.backgroundColor,color:s.color,size:s.fontSize};});
  assert.deepEqual(await updateStyle(),{background:'rgb(10, 10, 10)',color:'rgb(187, 187, 187)',size:'22px'});
  await page.evaluate(()=>window.setUpdateStatus('Güncelleme mevcut: 1.1.3',false,true));
  assert.deepEqual(await updateStyle(),{background:'rgb(242, 242, 242)',color:'rgb(0, 0, 0)',size:'22px'});
  assert.equal(await page.locator('#checkUpdate svg').count(),1);assert.equal(await page.textContent('#checkUpdate'),'');
  await page.evaluate(()=>{window.Android={checkUpdates(){window.preCheckStatus=document.getElementById('updateStatus').textContent;window.setUpdateStatus('Güncelleme mevcut: 1.1.4',false,true);}};});
  await page.click('#checkUpdate');
  assert.equal(await page.evaluate(()=>window.preCheckStatus),'Güncelleme kontrol ediliyor…');
  await page.evaluate(()=>{delete window.Android;window.setUpdateStatus('Uygulama güncel.',false,false);});
  assert.deepEqual(await updateStyle(),{background:'rgb(10, 10, 10)',color:'rgb(187, 187, 187)',size:'22px'});
  assert.equal(await page.evaluate(()=>document.getElementById('checkUpdate').parentElement.className),'app-footer-header');
  for(const width of [320,390,650]) {
    await page.setViewportSize({width,height:844});
    const bounds=await page.evaluate(()=>Array.from(document.querySelector('.app-footer-header').children).map(el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width};}));
    assert.ok(bounds[0].right<=bounds[1].left && bounds[1].right<=bounds[2].left && bounds[2].right<=bounds[3].left,'footer controls do not overlap');
    assert.deepEqual(bounds.slice(1).map(b=>b.width),[42,42,42]);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  }
  await page.setViewportSize({width:390,height:844});
  assert.equal(await page.locator('#settingsPanel').isVisible(),false);
  await page.click('#settingsBtn');
  assert.equal(await page.getAttribute('#settingsBtn','aria-expanded'),'true');
  assert.equal(await page.locator('#folder').isVisible(),true);
  assert.equal(await page.evaluate(()=>document.querySelector('#settingsPanel').getBoundingClientRect().top>=document.querySelector('.app-footer-header').getBoundingClientRect().bottom),true);
  await page.click('#settingsBtn');
  assert.equal(await page.locator('#settingsPanel').isVisible(),false);
  await page.click('#settingsBtn');await page.click('#historyBtn');
  assert.equal(await page.locator('#settingsPanel').isVisible(),false);
  assert.equal(await page.getAttribute('#settingsBtn','aria-expanded'),'false');
  assert.equal(await page.locator('#historyPanel').isVisible(),true);
  await page.click('#settingsBtn');
  assert.equal(await page.locator('#historyPanel').isVisible(),false);
  assert.equal(await page.getAttribute('#historyBtn','aria-expanded'),'false');
  assert.equal(await page.locator('#settingsPanel').isVisible(),true);
  assert.equal(await page.evaluate(()=>window.handleBack()),true);
  assert.equal(await page.locator('#settingsPanel').isVisible(),false);
  assert.equal(await page.getAttribute('#settingsBtn','aria-expanded'),'false');
  const stateBeforeExportFixture=await readStoredState(page);
  const exportFixture=JSON.parse(JSON.stringify(stateBeforeExportFixture));
  exportFixture.history=[];
  exportFixture.notesDailyHistory=[{date:'2026-10-28',notes:'stories/archived.export/777 V1s'}];
  exportFixture.notesReels='';
  exportFixture.notesStories='stories/current.export/888 S';
  exportFixture.notes='stories/current.export/888 S';
  await reloadWithState(page,exportFixture,'fixture-history-export');
  await page.click('#historyBtn');
  const exportDownloadPromise=page.waitForEvent('download');
  await page.click('#export');
  const exportDownload=await exportDownloadPromise;
  const exportedFixture=fs.readFileSync(await exportDownload.path(),'utf8');
  assert.match(exportedFixture,/stories\/archived.export\/777 V1s/);
  assert.match(exportedFixture,/stories\/current.export\/888 S/);
  assert.match(exportedFixture,/İŞLEM GEÇMİŞİ/);
  await reloadWithState(page,stateBeforeExportFixture,'fixture-history-export-restore');
  const stateBeforeHistoryFixture=await readStoredState(page);
  const record=date=>({date,urls:['https://instagram.com/reel/example'],mode:'video',engine:'normal',command:'example'});
  const historyFixture=JSON.parse(JSON.stringify(stateBeforeHistoryFixture));
  historyFixture.history=[record('2026-10-29T12:00:00'),record('2026-10-28T12:00:00'),record('2026-10-29T10:00:00')];
  await reloadWithState(page,historyFixture,'fixture-history-groups');
  await page.click('#historyBtn');
  assert.equal(await page.locator('.history-day').count(),2);
  assert.equal(await page.locator('#close').count(),0);
  assert.deepEqual(await page.locator('.history-actions > button').evaluateAll(nodes=>nodes.map(el=>el.id)),['importSettings','exportSettings','export','clear']);
  const historyTools=page.locator('.history-actions > button');
  assert.deepEqual(await historyTools.evaluateAll(nodes=>nodes.map(el=>el.getAttribute('aria-label'))),['Tam JSON yedeğini içe aktar','Tüm ayarları dışa aktar (JSON)','Geçmişi dışa aktar','Tüm işlem geçmişini temizle']);
  assert.deepEqual(await historyTools.allTextContents(),['','','','']);
  assert.deepEqual(await historyTools.evaluateAll(nodes=>nodes.map(el=>({w:el.getBoundingClientRect().width,h:el.getBoundingClientRect().height,r:getComputedStyle(el).borderTopLeftRadius,svg:el.querySelector('svg')&&[el.querySelector('svg').getAttribute('width'),el.querySelector('svg').getAttribute('height')]}))),
    [{w:44,h:44,r:'18px',svg:['24','24']},{w:44,h:44,r:'15px',svg:['24','24']},{w:44,h:44,r:'12px',svg:['24','24']},{w:44,h:44,r:'12px',svg:['24','24']}]);
  assert.equal(await page.locator('.history-day[open]').count(),0);
  assert.equal(await page.locator('.history-day').first().locator('.history-item').count(),2);
  assert.equal(await page.locator('.history-item summary').first().isVisible(),false);
  await page.locator('.history-day > summary').first().click();
  assert.equal(await page.locator('.history-item summary').first().isVisible(),true);
  assert.equal(await page.locator('.history-item pre').count(),0);
  await page.locator('.history-item summary').first().click();await page.waitForSelector('.history-item button');
  const borders=await page.locator('.history-item').first().locator('button').evaluateAll(nodes=>nodes.map(el=>getComputedStyle(el).borderTopColor));
  assert.deepEqual(borders,Array(3).fill('rgb(48, 48, 48)'));
  const recordActions=page.locator('.history-item').first().locator('.history-item-actions > button');
  assert.deepEqual(await recordActions.evaluateAll(nodes=>nodes.map(n=>n.getAttribute('aria-label'))),['Tekrar düzenle','Kopyala','Sil']);
  assert.deepEqual(await recordActions.allTextContents(),['','','']);
  assert.equal(await recordActions.locator('svg').count(),3);
  assert.equal(await page.locator('.history-item').getByRole('button',{name:/TXT/}).count(),0);
  assert.equal(await recordActions.nth(1).locator('svg').evaluate(el=>el.innerHTML),await page.locator('#copy svg').evaluate(el=>el.innerHTML));
  assert.equal(await recordActions.nth(2).locator('svg').evaluate(el=>el.innerHTML),await page.locator('#notesClear svg').evaluate(el=>el.innerHTML));
  const iconFamily=await page.locator('#paste svg,#notesPaste svg,#notesClear svg,.history-item-actions svg').evaluateAll(nodes=>nodes.map(svg=>{
    const style=getComputedStyle(svg);return {width:parseFloat(style.width),height:parseFloat(style.height),stroke:svg.getAttribute('stroke-width'),cap:svg.getAttribute('stroke-linecap'),join:svg.getAttribute('stroke-linejoin')};
  }));
  assert.ok(iconFamily.every(icon=>icon.width===20&&icon.height===20&&icon.cap==='round'&&icon.join==='round'));
  assert.deepEqual(iconFamily.map(icon=>icon.stroke),['1.5','1.5','1.7','1.5','1.5','1.5']);
  assert.equal(await page.locator('#copy svg').evaluate(svg=>parseFloat(getComputedStyle(svg).width)),20);
  assert.equal(await recordActions.nth(1).locator('rect').getAttribute('rx'),'3');
  for(const width of [320,390,650]) {
    await page.setViewportSize({width,height:844});
    const row=await recordActions.evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return {top:r.top,width:r.width,height:r.height,left:r.left,right:r.right};}));
    assert.ok(row.every(r=>r.width===42&&r.height===42&&Math.abs(r.top-row[0].top)<1));
    assert.ok(row[0].right<row[1].left&&row[1].right<row[2].left);
  }
  await page.setViewportSize({width:390,height:844});
  fs.mkdirSync(path.join(root,'test-results'),{recursive:true});
  await page.locator('#historyPanel').screenshot({path:path.join(root,'test-results/history-icons-rounded-tr.png')});
  for(const id of ['settingsPanel','historyPanel'])assert.equal(await page.locator('#'+id).evaluate(el=>getComputedStyle(el).borderTopColor),'rgba(0, 0, 0, 0)');

  assert.equal(await page.locator('#clear').evaluate(el=>getComputedStyle(el).borderTopColor),'rgb(48, 48, 48)');
  await page.locator('.history-item summary').first().click();
  for(const width of [320,390,650]) {
    await page.setViewportSize({width,height:844});
    const tabs=await page.locator('.history-tabs > button').evaluateAll(nodes=>nodes.map(el=>{const r=el.getBoundingClientRect();return {width:r.width,top:r.top};}));
    assert.ok(Math.abs(tabs[0].width-tabs[1].width)<1&&Math.abs(tabs[0].top-tabs[1].top)<1);
    const controls=await page.locator('.history-actions > button').evaluateAll(nodes=>nodes.map(el=>{const r=el.getBoundingClientRect();return {top:r.top,left:r.left,right:r.right};}));
    assert.ok(controls.every(r=>Math.abs(r.top-controls[0].top)<1));
    assert.ok(controls[0].right<=controls[1].left&&controls[1].right<=controls[2].left);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  }
  await page.setViewportSize({width:390,height:844});
  fs.mkdirSync(path.join(root,'test-results'),{recursive:true});
  await page.locator('#historyPanel').screenshot({path:path.join(root,'test-results/history-card-116-tr.png')});
  await page.click('#historyBtn');
  await reloadWithState(page,stateBeforeHistoryFixture,'fixture-history-groups-restore');

  const cardSizes=await page.evaluate(()=>({engine:document.querySelector('#engines button').getBoundingClientRect().height,modes:Array.from(document.querySelectorAll('#modes button')).map(b=>b.getBoundingClientRect().height)}));
  assert.ok(cardSizes.modes.every(h=>Math.abs(h-cardSizes.engine)<1));
  const setupHeightBefore=await page.locator('.setup').evaluate(el=>el.getBoundingClientRect().height);
  await page.click('#engineVisibilityToggle');
  assert.equal(await page.locator('#engines').isVisible(),false);
  assert.ok((await page.locator('.setup h2').first().textContent()).trim().length > 0, 'Engine section heading should be present');
  assert.ok((await page.locator('.setup .tag').first().textContent()).trim().length > 0, 'Engine status tag should be present');
  assert.equal(await page.getAttribute('#engineVisibilityToggle','aria-pressed'),'true');
  const setupHeightHidden=await page.locator('.setup').evaluate(el=>el.getBoundingClientRect().height);
  assert.ok(setupHeightHidden<setupHeightBefore,'hiding the engine card must collapse its layout space');
  await page.reload();
  assert.equal(await page.locator('#engines').isVisible(),false,'engine card visibility preference must persist');
  await page.click('#engineVisibilityToggle');
  assert.equal(await page.locator('#engines').isVisible(),true);
  assert.equal(await page.getAttribute('#engineVisibilityToggle','aria-pressed'),'false');

  const setupHeightWithModes=await page.locator('.setup').evaluate(el=>el.getBoundingClientRect().height);
  await page.click('#downloadVisibilityToggle');
  assert.equal(await page.locator('#modes').isVisible(),false);
  assert.equal(await page.getAttribute('#downloadVisibilityToggle','aria-pressed'),'true');
  assert.equal((await page.locator('.setup h2').nth(1).textContent()).trim(),'Model Seçimi');
  const setupHeightWithoutModes=await page.locator('.setup').evaluate(el=>el.getBoundingClientRect().height);
  assert.ok(setupHeightWithoutModes<setupHeightWithModes,'hiding download modes must collapse their layout space');
  await page.reload();
  assert.equal(await page.locator('#modes').isVisible(),false,'download card visibility preference must persist');
  assert.equal(await page.getAttribute('#downloadVisibilityToggle','aria-pressed'),'true');
  await page.click('#downloadVisibilityToggle');
  assert.equal(await page.locator('#modes').isVisible(),true);
  assert.equal(await page.getAttribute('#downloadVisibilityToggle','aria-pressed'),'false');

  const markers=await page.evaluate(()=>['#engines button.active','#modes button.active'].map(selector=>{
    const s=getComputedStyle(document.querySelector(selector),'::after');
    return {content:s.content,width:s.width,height:s.height,color:s.backgroundColor};
  }));
  assert.deepEqual(markers,[{content:'""',width:'3px',height:'24px',color:'rgb(255, 255, 255)'},{content:'""',width:'3px',height:'24px',color:'rgb(255, 255, 255)'}]);
  for(const close of ['toggle','back']) {
    await page.click('#historyBtn');
    assert.equal(await page.locator('#historyPanel').isVisible(),true);
    assert.equal(await page.getAttribute('#historyBtn','aria-expanded'),'true');
    assert.notEqual(await page.locator('body').evaluate(el=>getComputedStyle(el).position),'fixed');
    assert.equal(await page.locator('dialog[open]').count(),0);
    assert.equal(await page.evaluate(()=>document.getElementById('historyPanel').getBoundingClientRect().top>=document.querySelector('.app-footer-header').getBoundingClientRect().bottom),true);
    if(close==='toggle') await page.click('#historyBtn');
    else await page.evaluate(()=>window.handleBack());
    assert.equal(await page.locator('#historyPanel').isVisible(),false);
    assert.equal(await page.getAttribute('#historyBtn','aria-expanded'),'false');
  }

  assert.equal(await page.evaluate(()=>document.querySelector('#modes [data-value=frame]').nextElementSibling.dataset.value),'frame_sclip');
  assert.equal(await page.locator('#modes button[data-value]').count(),6);
   assert.deepEqual(await page.locator('#modes button[data-value] strong').evaluateAll(nodes=>nodes.map(n=>n.textContent)),['Tam Video','Yalnızca Video','Yalnızca Ses','Yalnızca Kesit','Yalnızca Kare','Kesit ve Kare']);
   assert.deepEqual(await page.locator('#modes button[data-value] small').evaluateAll(nodes=>nodes.map(n=>n.textContent)),['Tek dosyada','Yalnızca görüntü','En iyi kaynak sesi','Seçilen süre · sessiz','Tek JPG kare','Kısa kesit ve kare']);
  assert.ok((await page.locator('#modes [data-value=frame_sclip] strong').textContent()).trim().length > 0, 'Clip and Frame mode label should be present');
  assert.equal(await page.locator('#modes [data-value=frame_sclip] small').textContent(),'Kısa kesit ve kare');
  assert.deepEqual(await page.locator('#modes [data-value=frame_sclip] svg').evaluate(svg=>({width:svg.getAttribute('width'),height:svg.getAttribute('height')})),{width:'24',height:'24'});
  assert.equal(await page.locator('#notesBtn').innerText(),'Link Notları');
  const actionTypography=await page.evaluate(()=>{const a=getComputedStyle(document.querySelector('#notesBtn span')),b=getComputedStyle(document.querySelector('#copy strong'));return ['fontFamily','fontSize','fontWeight','fontStyle','lineHeight','letterSpacing'].every(k=>a[k]===b[k]);});assert.equal(actionTypography,true,'Copy label typography must match Link Notes');
  assert.equal(await page.locator('#notesBtn svg').count(),1);
  const toolbar=await page.evaluate(()=>{const a=document.getElementById('notesBtn').getBoundingClientRect(),b=document.getElementById('chainBtn').getBoundingClientRect(),c=document.getElementById('copy').getBoundingClientRect(),m=document.querySelector('#modes button').getBoundingClientRect();return {notes:{width:a.width,height:a.height},chain:{width:b.width,height:b.height},copy:{width:c.width,height:c.height},mode:{height:m.height},copyBackground:getComputedStyle(document.getElementById('copy')).backgroundColor,copyColor:getComputedStyle(document.getElementById('copy')).color};});
  assert.equal(toolbar.notes.height,toolbar.copy.height);
  assert.ok(Math.abs(toolbar.chain.width/toolbar.notes.width-1)<.01,'Link Notes and Command Chain must have equal widths');
  assert.ok(Math.abs(toolbar.copy.width/toolbar.notes.width-.75)<.01,'Copy must use 75% of either full-width action button');
  assert.equal(toolbar.notes.height,40);
   assert.equal(toolbar.copy.height,40);
   const actionBaseline=await page.evaluate(()=>['#notesBtn','#chainBtn','#copy'].map(selector=>{const el=document.querySelector(selector),line=el.getBoundingClientRect(),decoration=el.getBoundingClientRect(),pseudo=getComputedStyle(el,'::after'),style=getComputedStyle(el);return {height:line.height,top:line.top,bottom:line.bottom,marginTop:style.marginTop,marginBottom:style.marginBottom,underlineBottom:pseudo.bottom,underlineHeight:pseudo.height};}));
   assert.ok(actionBaseline.every(item=>item.height===40));
   assert.ok(actionBaseline.every(item=>item.marginTop==='-0.5px'&&item.marginBottom==='-0.5px'),'Action buttons should reduce surrounding vertical spacing by 15px total.');
   assert.ok(actionBaseline.every(item=>item.underlineBottom==='0px'&&item.underlineHeight==='3px'));
  assert.equal(toolbar.copyBackground,'rgb(0, 0, 0)');
  assert.equal(toolbar.copyColor,'rgb(136, 136, 136)');
  const copyGlyph=await page.locator('#copy .copy-icon').evaluate(svg=>({width:parseFloat(getComputedStyle(svg).width),height:parseFloat(getComputedStyle(svg).height),strokeWidth:svg.getAttribute('stroke-width'),viewBox:svg.getAttribute('viewBox'),rect:svg.querySelector('rect').getAttribute('x')+','+svg.querySelector('rect').getAttribute('y')+','+svg.querySelector('rect').getAttribute('width')+','+svg.querySelector('rect').getAttribute('height')+','+svg.querySelector('rect').getAttribute('rx'),paths:svg.querySelectorAll('path').length}));
  assert.deepEqual(copyGlyph,{width:20,height:20,strokeWidth:'1.7',viewBox:'0 0 24 24',rect:'5,3,14,18,3',paths:0});
  const notesGlyph=await page.locator('#notesBtn .notes-icon').evaluate(svg=>({width:parseFloat(getComputedStyle(svg).width),height:parseFloat(getComputedStyle(svg).height),strokeWidth:svg.getAttribute('stroke-width'),rect:svg.querySelector('rect').getAttribute('x')+','+svg.querySelector('rect').getAttribute('y')+','+svg.querySelector('rect').getAttribute('width')+','+svg.querySelector('rect').getAttribute('height')+','+svg.querySelector('rect').getAttribute('rx')}));
  assert.deepEqual({width:copyGlyph.width,height:copyGlyph.height,strokeWidth:copyGlyph.strokeWidth,rect:copyGlyph.rect},{...notesGlyph});
  const copyGroupCentered=await page.locator('#copy').evaluate(button=>{const label=button.querySelector('strong').getBoundingClientRect(),icon=button.querySelector('.copy-icon').getBoundingClientRect(),box=button.getBoundingClientRect();return Math.abs((label.left+icon.right)/2-(box.left+box.right)/2)<1&&Math.abs((label.top+label.bottom)/2-(icon.top+icon.bottom)/2)<1;});
  assert.equal(copyGroupCentered,true);
  const migrated=await page.evaluate(()=>{const old={schema:2,settings:{mode:'frame'},history:[{mode:'frame',snapshot:{schema:2,settings:{mode:'frame'}}}]};migrateStateSchema(old);return {schema:old.schema,mode:old.settings.mode,historyMode:old.history[0].mode,snapshotSchema:old.history[0].snapshot.schema,snapshotMode:old.history[0].snapshot.settings.mode};});
  assert.deepEqual(migrated,{schema:3,mode:'frame_sclip',historyMode:'frame_sclip',snapshotSchema:3,snapshotMode:'frame_sclip'});
  assert.equal(await page.evaluate(()=>document.getElementById('copy').parentElement.className),'action-buttons');
  assert.equal(await page.evaluate(()=>document.getElementById('notesBtn').nextElementSibling.id),'chainBtn');
  assert.equal(await page.evaluate(()=>document.getElementById('modeHint').nextElementSibling.className),'copy-action');
  assert.equal(await page.locator('#copy').innerText(),'Kopyala');
  assert.equal(await page.getAttribute('#copy','aria-pressed'),null);
  assert.equal(await page.locator('.links-section h2').textContent(),'Komut Oluşturucu','The main link-input card uses the Komut Oluşturucu heading');
  assert.equal(await page.locator('#links').evaluate(el=>getComputedStyle(el).fontSize),'15px','Main URL input text must be 15px');
  assert.equal(await page.locator('#newLink').evaluate(el=>getComputedStyle(el).fontSize),'15px','Add-link input text must be 15px');
  const placeholder=await page.getAttribute('#links','placeholder');
  assert.equal(placeholder,'Bağlantılarını buraya yapıştır…· Yapışık bağlantılar otomatik ayrılır.\n\nkullanıcıadı/…123\nreel/…','Keep the explanatory Link placeholder and compact Story/Reel examples');
  assert.equal(await page.locator('.link-help').count(),0);
  assert.equal(await page.locator('#links').evaluate(el=>getComputedStyle(el).minHeight),'130px','Turkish mobile placeholder uses the compact layout');
  assert.deepEqual(await page.locator('#paste').evaluate(el=>({position:getComputedStyle(el).position,top:getComputedStyle(el).top,bottom:getComputedStyle(el).bottom})),{position:'absolute',top:'72px',bottom:'14px'},'Paste stays beside the lower placeholder examples');
  await page.setViewportSize({width:320,height:844});
  assert.equal(await page.locator('#links').evaluate(el=>getComputedStyle(el).minHeight),'148px','Narrow Turkish phones keep the examples visible without the empty lower area');
  await page.setViewportSize({width:390,height:844});
  assert.equal(await page.locator('#links').evaluate(el=>getComputedStyle(el,'::placeholder').color),'rgb(96, 96, 96)');
  const surfaces=await page.evaluate(()=>Array.from(document.querySelectorAll('main section,main section button,main section input,main section textarea')).filter(el=>el.id!=='copy').map(el=>getComputedStyle(el).backgroundColor));
  assert.ok(surfaces.every(color=>color==='rgb(0, 0, 0)'));
  assert.deepEqual(await page.locator('#copy').evaluate(el=>{const s=getComputedStyle(el);return {background:s.backgroundColor,color:s.color,opacity:s.opacity};}),{background:'rgb(0, 0, 0)',color:'rgb(136, 136, 136)',opacity:'1'});
  for(const selector of ['#copy','#copy .mode-symbol','#paste']) assert.equal(await page.locator(selector).evaluate(el=>getComputedStyle(el).borderTopColor),'rgba(0, 0, 0, 0)');
  fs.mkdirSync(path.join(root,'test-results'),{recursive:true});
  await page.screenshot({path:path.join(root,'test-results/amoled-116.png'),fullPage:true});
  await page.click('#notesBtn');
  await page.locator('.notes-preview-surface').click(); // Enter edit mode through the visible preview after the slide-in animation.
  assert.equal(await page.locator('.notes-field').evaluate(el=>getComputedStyle(el).borderTopStyle),'dashed');
  assert.deepEqual(await page.locator('.notes-field').evaluate(el=>{const s=getComputedStyle(el);return {width:s.borderTopWidth,color:s.borderTopColor,radius:s.borderTopLeftRadius};}),
    {width:'1px',color:'rgb(48, 48, 48)',radius:'12px'});
  for(const selector of ['#notesClear','#notesPaste']) {
    const style=await page.locator(selector).evaluate(el=>{const s=getComputedStyle(el);return {background:s.backgroundColor,border:s.borderTopColor};});
    assert.deepEqual(style,{background:'rgb(0, 0, 0)',border:'rgba(0, 0, 0, 0)'});
  }
  await page.screenshot({path:path.join(root,'test-results/notes-empty-116.png')});
  await fillField(page,'#notes','Önceki not V4S');
  assert.equal(await page.locator('.notes-field').evaluate(el=>getComputedStyle(el).borderTopStyle),'solid');
  assert.deepEqual(await page.locator('.notes-field').evaluate(el=>{const s=getComputedStyle(el);return {width:s.borderTopWidth,color:s.borderTopColor,radius:s.borderTopLeftRadius};}),
    {width:'1px',color:'rgb(48, 48, 48)',radius:'12px'});
  const point=await page.locator('#notes').evaluate(el=>{
    const r=el.getBoundingClientRect(),s=getComputedStyle(el),line=parseFloat(s.lineHeight);
    return {x:r.x+20,y:r.y+parseFloat(s.borderTopWidth)+parseFloat(s.paddingTop)+4.5*line};
  });
  await page.mouse.click(point.x,point.y);
  assert.equal(await page.inputValue('#notes'),'Önceki not V4S\n\n\n\n');
  await page.evaluate(()=>navigator.clipboard.writeText('https://www.instagram.com/hilaalats?psln=abc== V4S'));
  await page.click('#notesPaste');
  await page.waitForFunction(()=>document.getElementById('notes').value.endsWith('hilaalats V4S'));
  assert.equal(await page.inputValue('#notes'),'Önceki not V4S\n\n\n\nhilaalats V4S');
  // Paste into an existing line, replacing only the selected text.
  await page.locator('#notes').evaluate(el=>{el.focus();el.setSelectionRange(0,6);});
  await page.evaluate(()=>navigator.clipboard.writeText('Yeni'));
  await page.click('#notesPaste');
  await page.waitForFunction(()=>document.getElementById('notes').value.startsWith('Yeni not'));
  assert.equal(await page.inputValue('#notes'),'Yeni not V4S\n\n\n\nhilaalats V4S');
  // Standard Android/browser paste follows the same path and preserves annotations.
  await page.locator('#notes').evaluate(el=>{
    el.setSelectionRange(el.value.length,el.value.length);
    const data=new DataTransfer();data.setData('text/plain','\nhttps://www.instagram.com/stories/mashadiduk/4015971660985413663?utm_source=share&rpxt=abc V1sec');
    el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}));
  });
  assert.match(await page.inputValue('#notes'),/4015971660985413663 V1sec\n?$/);
  await page.click('#notesClose');await page.reload();await page.click('#notesBtn');
  assert.match(await page.inputValue('#notes'),/^Yeni not V4S/);
  assert.doesNotMatch(await page.inputValue('#notes'),/utm_source|psln|rpxt/);
  // Existing notes and manually entered URLs are cleaned on blur, keeping all other text.
  await fillField(page,'#notes','https://instagram.com/stories/didemsoydan/4015809594487502072?dlrf=abc V\nÖzel not ?silinmesin');
  await page.click('#notesClose');await page.click('#notesBtn');
  assert.equal(await page.inputValue('#notes'),'stories/didemsoydan/4015809594487502072 V\nÖzel not ?silinmesin');
  await page.click('#notesClose');
  console.log('PASS: blank-line positioning, selection paste, standard paste, Instagram cleanup, format notes and persistence');

  // Separate Reel/Stories notes migrate legacy content once and remain independent.
  const splitContext=await browser.newContext({viewport:{width:390,height:844},permissions:['clipboard-read','clipboard-write']});
  const splitPage=await splitContext.newPage();
  await splitPage.addInitScript(()=>{
    if(sessionStorage.getItem('fixture-legacy-notes-seeded')==='1') return;
    const legacy={
      schema:3,
      settings:{engine:'normal',mode:'av',extraCommands:''},
      links:'https://instagram.com/reel/source/ https://instagram.com/stories/target/123',
      cuts:[],history:[],
      notes:'reel/legacyreel V\n\nstories/legacy.story/123 V1s\nV1s',
      notesDailyHistory:[],selection:{only:'',after:'',before:''}
    };
    localStorage.setItem('builder.state',JSON.stringify(legacy));
    localStorage.removeItem('builder.state.backup');
    sessionStorage.setItem('fixture-legacy-notes-seeded','1');
  });
  await splitPage.goto(url);
  await splitPage.click('#notesBtn');
  assert.equal(await splitPage.getAttribute('#notesTabStories','aria-selected'),'true');
  assert.equal(await splitPage.inputValue('#notes'),'stories/legacy.story/123 V1s\nV1s');
  const tabLayout=await splitPage.evaluate(()=>{
    const clear=document.getElementById('notesClear').getBoundingClientRect();
    const tabs=document.getElementById('notesTabs').getBoundingClientRect();
    const paste=document.getElementById('notesPaste').getBoundingClientRect();
    return {clear:{left:clear.left,right:clear.right},tabs:{left:tabs.left,right:tabs.right},paste:{left:paste.left,right:paste.right}};
  });
  assert.ok(tabLayout.clear.right<tabLayout.tabs.left&&tabLayout.tabs.right<tabLayout.paste.left,'Stories/Reel selector must sit between the original trash and paste controls');
  await fillField(splitPage,'#notes','stories/legacy.story/123 V1s\nV1s\nstories/new.story/456 S');
  await splitPage.click('#notesTabReels');
  await splitPage.waitForFunction(()=>document.getElementById('notesTabs').dataset.active==='reels' && !document.querySelector('.notes-editor').classList.contains('notes-switching'));
  assert.equal(await splitPage.getAttribute('#notesTabReels','aria-selected'),'true');
  assert.equal(await splitPage.inputValue('#notes'),'reel/legacyreel V\n');
  await fillField(splitPage,'#notes','reel/legacyreel V\nreel/newclip V4S');
  await splitPage.click('#notesTabStories');
  await splitPage.waitForFunction(()=>document.getElementById('notesTabs').dataset.active==='stories' && !document.querySelector('.notes-editor').classList.contains('notes-switching'));
  assert.equal(await splitPage.inputValue('#notes'),'stories/legacy.story/123 V1s\nV1s\n\nstories/new.story/456 S\n');
  await splitPage.click('#notesTabReels');
  await splitPage.waitForFunction(()=>document.getElementById('notesTabs').dataset.active==='reels' && !document.querySelector('.notes-editor').classList.contains('notes-switching'));
  assert.equal(await splitPage.inputValue('#notes'),'reel/legacyreel V\n\nreel/newclip V4S\n');
  await splitPage.click('#notesClose');
  await splitPage.reload();
  await splitPage.click('#notesBtn');
  assert.equal(await splitPage.getAttribute('#notesTabReels','aria-selected'),'true','last selected note section must be restored');
  assert.equal(await splitPage.inputValue('#notes'),'reel/legacyreel V\n\nreel/newclip V4S\n');
  let splitState=await readStoredState(splitPage);
  assert.equal(splitState.notesReels,'reel/legacyreel V\n\nreel/newclip V4S\n');
  assert.equal(splitState.notesStories,'stories/legacy.story/123 V1s\nV1s\n\nstories/new.story/456 S\n');
  assert.equal(splitState.activeNotesTab,'reels');
  assert.ok(splitState.notes.includes('reel/legacyreel'));
  assert.ok(splitState.notes.includes('legacy.story/123'));
  // Clear and paste actions are scoped to the selected note section.
  await splitPage.click('#notesClear');
  await splitPage.click('#confirmAccept');
  await splitPage.waitForFunction(()=>document.getElementById('notes').value==='');
  splitState=await readStoredState(splitPage);
  assert.equal(splitState.notesReels,'');
  assert.ok(splitState.notesStories.includes('new.story/456'));
  await splitPage.click('#notesTabStories');
  await splitPage.waitForFunction(()=>document.getElementById('notesTabs').dataset.active==='stories');
  await splitPage.evaluate(()=>navigator.clipboard.writeText('https://instagram.com/stories/pasted.only/789'));
  await splitPage.click('#notesPaste');
  await splitPage.waitForFunction(()=>document.getElementById('notes').value.includes('pasted.only/789'));
  await splitPage.click('#notesTabReels');
  await splitPage.waitForFunction(()=>document.getElementById('notesTabs').dataset.active==='reels' && document.getElementById('notes').value==='');
  assert.equal(await splitPage.inputValue('#notes'),'');
  await splitPage.click('#notesClose');
  // This test inspects generated output, so explicitly open the lazy command preview.
  await splitPage.locator('#links').fill('https://instagram.com/reel/EXTRACOMMANDTEST/');
  await splitPage.locator('#commandDetails').evaluate(el=>{el.open=true;});
  await splitPage.waitForFunction(()=>document.getElementById('output').textContent.includes('EXTRACOMMANDTEST'));
  // The advanced setting is appended after the generated command without flattening shell continuations.
  await splitPage.click('#settingsBtn');
  assert.equal(await splitPage.locator('#extraCommands').isVisible(),true);
  assert.equal(await splitPage.evaluate(()=>document.getElementById('extraCommands').previousElementSibling.getAttribute('for')),'extraCommands');
  assert.equal(await splitPage.evaluate(()=>document.getElementById('extraCommands').previousElementSibling.previousElementSibling.classList.contains('settings-action-buttons')),true);
  assert.equal(await splitPage.locator('.settings-check-grid #overwrite').count(),1);
  const lineContinuation='\\'+'\n';
  const extraCommands=[
    'pkg update && pkg upgrade -y &&',
    'rclone copy /storage/0F55-87F6/InstaGD "gdrive:G.A72/INSDrive" '+lineContinuation+' -P --transfers 4 --checkers 8 &&',
    'rclone sync /storage/0F55-87F6/InstaSD "gdrive:G.A72/SDCard/InstaSD" '+lineContinuation+' -P --transfers 4 --checkers 8'
  ].join('\n');
  await fillField(splitPage,'#extraCommands',extraCommands);
  await splitPage.waitForFunction(()=>document.getElementById('output').textContent.includes('rclone sync'));
  const composedCommand=await splitPage.textContent('#output');
  assert.ok(composedCommand.endsWith(' && '+extraCommands),'custom shell commands must follow the generated yt-dlp command');
  assert.match(composedCommand,/yt-dlp/);
  assert.ok(composedCommand.includes('pkg update && pkg upgrade -y &&\nrclone copy'));
  assert.ok(composedCommand.includes('INSDrive" '+lineContinuation+' -P --transfers 4'));
  await splitPage.reload();
  assert.equal(await splitPage.inputValue('#extraCommands'),extraCommands);
  await splitPage.locator('#commandDetails').evaluate(el=>{el.open=true;});
  await splitPage.waitForFunction(()=>document.getElementById('output').textContent.includes('rclone sync'));
  assert.ok((await splitPage.textContent('#output')).endsWith(' && '+extraCommands));
  const expectedCommand=await splitPage.textContent('#output');
  await splitPage.click('#copy');
  await splitPage.waitForFunction(()=>JSON.parse(localStorage.getItem('builder.state')).history.length===1);
  assert.equal(await splitPage.evaluate(()=>navigator.clipboard.readText()),expectedCommand);
  const copiedState=await readStoredState(splitPage);
  assert.equal(Object.prototype.hasOwnProperty.call(copiedState.history[0],'command'),false);assert.ok(copiedState.history[0].snapshot);
  assert.equal(copiedState.settings.extraCommands,extraCommands);
  await splitPage.close();await splitContext.close();
  const note='https://instagram.com/stories/notes.user/\nV+S: 3 sonrası; SClip: ilk saniye\nÖzel istek: kapak, sonra dinle <script>literal</script>';
  const compactNote='stories/notes.user\nV+S: 3 sonrası; SClip: ilk saniye\nÖzel istek: kapak, sonra dinle <script>literal</script>';
  await page.click('#notesBtn');assert.equal(await page.locator('#notesDialog').isVisible(),true);
  assert.equal(await page.evaluate(()=>Math.abs(document.getElementById('notesDialog').getBoundingClientRect().width-innerWidth)<1),true);
  await fillField(page,'#notes',note);await page.click('#notesClose');await page.reload();await page.click('#notesBtn');assert.equal(await page.inputValue('#notes'),compactNote);
  await page.evaluate(()=>window.handleBack());assert.equal(await page.locator('#notesDialog').isVisible(),false);
  await fillField(page,'#newLink','https://instagram.com/reel/unfinished');await page.reload();assert.equal(await page.inputValue('#newLink'),'https://instagram.com/reel/unfinished');await fillField(page,'#newLink','');
  await fillLinkField(page,'https://instagram.com/stories/draft.user/1');
  assert.equal(await page.locator('#copy').evaluate(el=>getComputedStyle(el).opacity),'1');
  await page.reload();assert.match(await page.inputValue('#links'),/draft.user/);
  // A fresh document restores the saved draft; Android process death is tested separately.
  const restored=await context.newPage();await restored.goto(url);assert.match(await restored.inputValue('#links'),/draft.user/);await restored.close();await page.bringToFront();
  await page.evaluate(()=>navigator.clipboard.writeText('https://example.org/x https://instagram.com/stories/draft.user/1 https://instagram.com/reel/pasted/'));
  await page.click('#paste');await page.waitForFunction(()=>document.getElementById('count').textContent==='2 bağlantı');assert.equal(await page.textContent('#count'),'2 bağlantı');assert.match(await page.inputValue('#links'),/draft.user/);
  await page.click('#paste');await page.waitForFunction(()=>document.getElementById('linkStatus').textContent.includes('zaten listede'));assert.equal(await page.textContent('#count'),'2 bağlantı');
  await page.evaluate(()=>navigator.clipboard.writeText('https://example.org/x'));await page.click('#paste');await page.waitForFunction(()=>document.getElementById('linkStatus').textContent.includes('uygun Instagram'));assert.match(await page.textContent('#linkStatus'),/uygun Instagram/);
  await page.evaluate(()=>navigator.clipboard.writeText(''));await page.click('#paste');await page.waitForFunction(()=>document.getElementById('linkStatus').textContent.includes('Pano boş'));assert.match(await page.textContent('#linkStatus'),/Pano boş/);
  await page.reload();assert.equal(await page.textContent('#count'),'2 bağlantı');
  await page.click('#addCut');
  await page.evaluate(()=>{window.originalWrite=navigator.clipboard.writeText.bind(navigator.clipboard);navigator.clipboard.writeText=async()=>{throw Error('Test pano hatası');};});
  const draft=await page.inputValue('#links');await page.click('#copy');await page.waitForFunction(()=>document.getElementById('status').textContent.includes('Test pano hatası'));
  assert.equal(await page.inputValue('#links'),draft);assert.equal(await page.locator('#cuts .cut').count(),1);assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('builder.state')).history.length),0);
  await page.evaluate(()=>{navigator.clipboard.writeText=window.originalWrite;});
  // A storage failure after clipboard success must roll history and draft back.
  await page.evaluate(()=>{window.originalSetItem=Storage.prototype.setItem;window.failSave=false;Storage.prototype.setItem=function(k,v){if(window.failSave)throw Error('Test kayıt hatası');return window.originalSetItem.call(this,k,v);};navigator.clipboard.writeText=async text=>{await window.originalWrite(text);window.failSave=true;};});
  await page.click('#copy');await page.waitForFunction(()=>document.getElementById('status').textContent.includes('bağlantılar korundu'));
  assert.equal(await page.inputValue('#links'),draft);assert.equal(await page.locator('#cuts .cut').count(),1);assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('builder.state')).history.length),0);
  await page.evaluate(()=>{Storage.prototype.setItem=window.originalSetItem;navigator.clipboard.writeText=window.originalWrite;});
  await page.reload();assert.equal(await page.inputValue('#links'),draft);assert.equal(await page.locator('#cuts .cut').count(),1);await page.click('#fullVideo');

  await fillLinkField(page,'https://instagram.com/reel/ok https://instagram.com.evil.org/reel/x');assert.equal(await page.locator('#copy').isDisabled(),true);
  await fillLinkField(page,'https://instagram.com/stories/user.one/123?utm_source=xhttps://instagram.com/reel/abc/ https://instagram.com/stories/user.one/123/');
  assert.equal(await page.textContent('#count'),'2 bağlantı');
  await fillField(page,'#newLink','https://instagram.com/stories/other.user/456');await page.click('#addLink');
  assert.equal(await page.textContent('#count'),'3 bağlantı');
  assert.equal(await page.locator('#linkList .link-row').count(),3);
  await fillField(page,'#newLink','https://instagram.com/stories/other.user/456?utm_source=copy');await page.click('#addLink');
  assert.equal(await page.textContent('#count'),'3 bağlantı');
  await page.getByRole('button',{name:'Bağlantı 3 sil',exact:true}).click();assert.equal(await page.textContent('#count'),'2 bağlantı');
  await page.click('#addCut');await page.click('#addCut');await page.click('#addCut');assert.equal(await page.locator('#cuts .cut').count(),3);
  await fillField(page,'#cuts .cut:nth-child(2) input:first-child','-3');await fillField(page,'#cuts .cut:nth-child(2) input:nth-child(2)','inf');
  await fillField(page,'#cuts .cut:nth-child(3) input:first-child','75');await fillField(page,'#cuts .cut:nth-child(3) input:nth-child(2)','90');
  await fillField(page,'#cuts .cut:first-child input:nth-child(2)','0');assert.equal(await page.locator('#copy').isDisabled(),true);
  await fillField(page,'#cuts .cut:first-child input:nth-child(2)','1');
  await page.click('#engines [data-value=normal]');await page.locator('#settingsBtn').click();
  await fillField(page,'#min','3');await fillField(page,'#max','2');assert.equal(await page.locator('#copy').isDisabled(),true);
  await fillField(page,'#max','8');await fillField(page,'#folder','$HOME/My Downloads');await fillField(page,'#cookies','/storage/emulated/0/My Cookies.txt');
  const command=await page.textContent('#output');
  await page.click('#copy');await page.waitForFunction(()=>JSON.parse(localStorage.getItem('builder.state')).history.length===1);
  assert.equal((command.match(/--no-playlist/g)||[]).length,1);assert.equal((command.match(/--download-sections/g)||[]).length,3);assert.equal(await page.inputValue('#links'),'');assert.equal(await page.inputValue('#notes'),compactNote);assert.equal(await page.locator('#cuts .cut').count(),0);assert.equal(await page.locator('#copy').isDisabled(),true);assert.match(command,/-f "bv\+ba\/b"/);assert.doesNotMatch(command,/force-keyframes|--audio-format (mp3|m4a)/);assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),command);
  await page.click('#historyBtn');assert.equal(await page.locator('.history-item pre').count(),0);await page.locator('.history-day > summary').first().click();await page.locator('.history-item summary').first().click();await page.locator('.history-item').first().getByRole('button',{name:'Kopyala',exact:true}).click();assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),command);await page.getByRole('button',{name:'Tekrar düzenle',exact:true}).first().click();assert.equal(await page.locator('#cuts .cut').count(),3);await page.click('#copy');await page.waitForFunction(()=>document.getElementById('links').value==='');assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('builder.state')).history.length),1);
  await page.reload();assert.equal(await page.inputValue('#links'),'');assert.equal(await page.locator('#cuts .cut').count(),0);assert.equal(await page.inputValue('#folder'),'$HOME/My Downloads');
  assert.equal(await page.getAttribute('#engines [data-value=normal]','aria-pressed'),'true');
  await fillLinkField(page,'https://instagram.com/stories/user.one/123 https://instagram.com/reel/abc');
  await page.click('#modes [data-value=audio]');assert.equal(await page.locator('#cutSection').isVisible(),false);
  await page.locator('#settingsBtn').click();
  assert.match(await page.textContent('#output'),/--audio-format best[\s\S]*--embed-thumbnail/);
  await page.click('#copy');await page.waitForFunction(()=>document.getElementById('links').value==='');await fillLinkField(page,'https://instagram.com/reel/abc');await page.click('#modes [data-value=video]');assert.match(await page.textContent('#output'),/-f "bv"/);
  await page.click('#modes [data-value=still]');assert.match(await page.textContent('#output'),/\*0-1/);
  await page.click('#historyBtn');assert.equal(await page.locator('.history-item').count(),2);
  const downloadPromise=page.waitForEvent('download');await page.click('#export');const download=await downloadPromise;
  const exported=fs.readFileSync(await download.path(),'utf8');assert.ok(exported.includes(command));assert.ok(exported.includes(compactNote));assert.match(exported,/NOT GÜNLÜĞÜ/);assert.match(exported,/LİNK NOTLARI/);
  await page.locator('.history-day > summary').first().click();await page.locator('.history-item summary').first().click();await page.getByRole('button',{name:'Tekrar düzenle',exact:true}).first().click();
  assert.equal(await page.getAttribute('#modes [data-value=audio]','aria-pressed'),'true');
  await page.click('#historyBtn');await page.click('#clear');assert.equal(await page.locator('#confirmDialog').isVisible(),true);await page.evaluate(()=>window.handleBack());await page.waitForFunction(()=>!document.getElementById('confirmDialog').open);assert.equal(await page.locator('#historyPanel').isVisible(),true);assert.equal(await page.locator('.history-item').count(),2);
  await page.locator('.history-day > summary').first().click();await page.locator('.history-item summary').first().click();await page.getByRole('button',{name:'Sil',exact:true}).first().click();await page.click('#confirmAccept');assert.equal(await page.locator('.history-item').count(),1);
  await page.evaluate(()=>window.handleBack());assert.equal(await page.locator('#historyPanel').isVisible(),false);
  await page.click('#modes [data-value=video]');await page.click('#addCut');await page.click('#addCut');await page.click('#addCut');await page.locator('#cuts .cut button').last().click();assert.equal(await page.locator('#cuts .cut').count(),2);
  assert.equal(await page.locator('#itemSection').isVisible(),false);
  await fillLinkField(page,'https://instagram.com/stories/collection.user/ https://instagram.com/p/POST');
  assert.equal(await page.locator('#itemSection').isVisible(),true);
  assert.equal(await page.evaluate(()=>document.querySelector('.links-section').nextElementSibling.id),'itemSection');
  assert.equal(await page.evaluate(()=>document.querySelector('#itemSection').nextElementSibling.id),'cutSection');
  for(const id of ['itemOnly','itemAfter','itemBefore']) assert.equal(await page.inputValue('#'+id),'');
  assert.doesNotMatch(await page.textContent('#output'),/--playlist-items/);
  await fillField(page,'#itemOnly','2');assert.match(await page.textContent('#output'),/--playlist-items "2"/);
  await page.reload();assert.equal(await page.inputValue('#itemOnly'),'2');assert.equal(await page.locator('#cuts .cut').count(),2);
  await fillField(page,'#itemAfter','3');assert.equal(await page.locator('#copy').isDisabled(),true);
  await fillField(page,'#itemOnly','');await fillField(page,'#itemBefore','7');assert.match(await page.textContent('#output'),/--playlist-items "4:6"/);
  for(const mode of ['av','video','audio','still']) {await page.click('#modes [data-value='+mode+']');assert.match(await page.textContent('#output'),/--playlist-items "4:6"/);}
  await fillLinkField(page,'https://instagram.com/reel/direct');assert.equal(await page.locator('#itemSection').isVisible(),false);assert.doesNotMatch(await page.textContent('#output'),/--playlist-items/);
  await fillLinkField(page,'https://instagram.com/stories/collection.user');
  assert.match(await page.textContent('#itemScope'),/fotoğraflar sayılmaz.*burada 1 ve 2 kullanılır/);
  await page.evaluate(()=>{window.writeForRange=navigator.clipboard.writeText.bind(navigator.clipboard);navigator.clipboard.writeText=async()=>{throw Error('Sıra pano hatası');};});
  await page.click('#copy');await page.waitForFunction(()=>document.getElementById('status').textContent.includes('Sıra pano hatası'));
  assert.equal(await page.inputValue('#itemAfter'),'3');assert.equal((await readStoredState(page)).cuts.length,2);assert.match(await page.inputValue('#links'),/collection.user/);
  await page.evaluate(()=>{navigator.clipboard.writeText=window.writeForRange;});
  await page.click('#historyBtn');
  const backupPromise=page.waitForEvent('download');await page.click('#exportSettings');const backupDownload=await backupPromise;
  const backup=JSON.parse(fs.readFileSync(await backupDownload.path(),'utf8'));
  assert.equal(backup.state.notes,compactNote);assert.deepEqual(backup.state,await readStoredState(page));assert.equal(backup.state.selection.after,'3');assert.equal(backup.state.cuts.length,2);assert.equal(backup.state.settings.mode,'still');assert.equal(backup.state.history.length,1);
  await page.click('#historyBtn');const selectedCommand=await page.textContent('#output');await page.click('#copy');await page.waitForFunction(()=>document.getElementById('links').value==='');
  assert.equal((await readStoredState(page)).cuts.length,0);
  for(const id of ['itemOnly','itemAfter','itemBefore']) assert.equal(await page.inputValue('#'+id),'');
  await page.reload();assert.equal((await readStoredState(page)).cuts.length,0);
  await fillLinkField(page,'https://instagram.com/stories/collection.user');assert.doesNotMatch(await page.textContent('#output'),/--playlist-items/);assert.equal(await page.getAttribute('#modes [data-value=still]','aria-pressed'),'true');
  await page.click('#historyBtn');await page.locator('.history-day > summary').first().click();await page.locator('.history-item summary').first().click();await page.getByRole('button',{name:'Tekrar düzenle',exact:true}).first().click();assert.equal(await page.inputValue('#itemAfter'),'3');assert.match(await page.textContent('#output'),/--playlist-items "4:6"/);assert.equal(await page.textContent('#output'),selectedCommand);
  await page.click('#modes [data-value=video]');
  console.log('PASS: optional item indices/ranges in all modes; copy resets cuts and selection; full JSON backup preserves every saved field');
  for(const width of [320,390,760]){await page.setViewportSize({width,height:844});await page.click('#modes [data-value=frame_sclip]');const hintFits=await page.evaluate(()=>{const el=document.getElementById('modeHint'),line=parseFloat(getComputedStyle(el).lineHeight);return el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=line+1;});assert.equal(hintFits,true,'Kesit ve Kare mode hint must fit on one line at '+width+' px');const aligned=await page.evaluate(()=>{const modes=document.getElementById('modes').getBoundingClientRect(),notes=document.getElementById('notesBtn').getBoundingClientRect(),chain=document.getElementById('chainBtn').getBoundingClientRect(),copy=document.getElementById('copy').getBoundingClientRect();return Math.abs(notes.height-chain.height)<1&&Math.abs(chain.height-copy.height)<1&&Math.abs(notes.width-chain.width)<1&&Math.abs(copy.width/notes.width-.75)<.01&&Math.abs(notes.left-modes.left)<1&&Math.abs(copy.right-modes.right)<1&&notes.right<chain.left&&chain.right<copy.left&&notes.top>=modes.bottom&&Math.abs(notes.top-chain.top)<1&&Math.abs(chain.top-copy.top)<1;});assert.equal(aligned,true);const heights=await page.evaluate(()=>[document.querySelector('#engines button').getBoundingClientRect().height,...Array.from(document.querySelectorAll('#modes button')).map(b=>b.getBoundingClientRect().height)]);assert.ok(heights.every(h=>Math.abs(h-heights[0])<1));const iconFits=await page.evaluate(()=>Array.from(document.querySelectorAll('.mode-symbol')).every(el=>el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1));assert.equal(iconFits,true);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);}
  fs.mkdirSync(path.join(root,'test-results'),{recursive:true});await page.setViewportSize({width:390,height:844});await page.screenshot({path:path.join(root,'test-results/phone.png'),fullPage:true});
  assert.deepEqual(errors,[]);
  console.log('PASS: UI modes, cuts, validation, persistence, clipboard, deduplication, history edit/delete/export and 320–760 px layouts');
  await seedPrimaryStateOnNextNavigation(page,{settings:{mode:'video',audioFormat:'mp3'},links:'https://instagram.com/reel/abc/',cuts:[],history:[]},'fixture-legacy-video-mode');
  assert.equal(await page.getAttribute('#modes [data-value=av]','aria-pressed'),'true');
  await page.click('#modes [data-value=audio]');assert.match(await page.textContent('#output'),/--audio-format best/);
  assert.equal(await page.locator('#audioFormat').count(),0);
  await page.click('#checkUpdate');
  assert.match(await page.textContent('#updateStatus'),/Android uygulamasında/);
  await page.evaluate(()=>{window.Android={checkUpdates(){window.setUpdateStatus('Uygulama güncel.',false);}};});
  await page.click('#checkUpdate');
  assert.equal(await page.textContent('#updateStatus'),'Uygulama güncel.');
  assert.equal(await page.locator('#checkUpdate').isDisabled(),false);
  await page.evaluate(()=>{delete window.Android;window.setUpdateStatus('İndiriliyor',true);});
  assert.equal(await page.locator('#checkUpdate').isDisabled(),true);
  await page.evaluate(()=>window.setUpdateStatus('',false));
  assert.equal(await page.locator('#updateSection').count(),0);
  console.log('PASS: previous APK settings migrate to explicit AV and best source audio');
  await page.click('#notesBtn');await fillField(page,'#notes','recovery note');await page.click('#notesClose');
  await page.click('#notesBtn');
  await fillField(page,'#notes','https://instagram.com/stories/melisay/1 V\nhttps://instagram.com/stories/angie/2 V1s\nhttps://instagram.com/stories/berrocks/3 V\nhttps://instagram.com/stories/dalymarithe/4 V1s');
  await page.click('#notesClose');
  assert.equal(await page.inputValue('#notes'),'stories/melisay/1 V\nstories/berrocks/3 V\n\nstories/angie/2 V1s\nstories/dalymarithe/4 V1s\n');
  await page.waitForFunction(()=>document.getElementById('notesCount').textContent==='4 link');
  assert.equal(await page.textContent('#notesCount'),'4 link');
  assert.equal(await page.evaluate(()=>window.checkNotesDailyLog(new Date(2026,9,27,10))),true);
  assert.equal(await page.evaluate(()=>window.checkNotesDailyLog(new Date(2026,9,27,10))),false);
  await page.click('#notesBtn');await fillField(page,'#notes','hilaalats V4S\nhttps://instagram.com/stories/mashadiduk/4015971660985413663?utm_source=other V2S');await page.click('#notesClose');
  assert.equal(await page.evaluate(()=>window.checkNotesDailyLog(new Date(2026,9,27,11))),true);
  assert.equal(await page.evaluate(()=>window.checkNotesDailyLog(new Date(2026,9,27,12))),false);
  assert.equal((await readStoredState(page)).notesDailyHistory.filter(r=>r.date==='2026-10-27').length,1);
  assert.match(((await readStoredState(page)).notesDailyHistory.find(r=>r.date==='2026-10-27').notes),/V2S/);
  assert.equal(await page.evaluate(()=>window.checkNotesDailyLog(new Date(2026,9,28,10))),true);
  assert.equal((await readStoredState(page)).notesDailyHistory.filter(r=>['2026-10-27','2026-10-28'].includes(r.date)).length,2);
  await page.click('#historyBtn');await page.click('#notesLogTab');
  assert.equal(await page.locator('#notesDailyHistory .daily-note-item').count(),(await readStoredState(page)).notesDailyHistory.length);
  assert.equal(await page.locator('#notesDailyHistory .daily-note-item').first().evaluate(el=>el.open),false);
  await page.locator('#notesDailyHistory .daily-note-item summary').first().click();
  await page.locator('#notesDailyHistory .daily-note-item pre').first().waitFor({state:'visible'});
  assert.equal(await page.locator('#notesDailyHistory .daily-note-item pre').first().isVisible(),true);
  assert.equal(await page.getAttribute('#notesLogTab','aria-selected'),'true');
  await page.click('#historyTab');assert.equal(await page.locator('#historyView').isVisible(),true);
  await page.click('#historyBtn');
  const preservedState=await readStoredState(page);const preservedLogs={daily:preservedState.notesDailyHistory,history:preservedState.history};
  await page.click('#notesBtn');
  assert.equal(await page.locator('#notesClear').evaluate(el=>getComputedStyle(el).bottom),'8px');
  assert.equal(await page.locator('#notesPaste').evaluate(el=>getComputedStyle(el).bottom),'8px');
  assert.equal(await page.locator('#notes').evaluate(el=>getComputedStyle(el).paddingLeft),'8px');
  assert.equal(await page.locator('#notes').evaluate(el=>getComputedStyle(el).paddingBottom),'64px');
  await page.click('#notesClear');assert.equal(await page.locator('#confirmDialog').isVisible(),true);
  assert.match(await page.textContent('#confirmMessage'),/Not Günlüğü ve işlem geçmişi korunur/);
  await page.click('#confirmAccept');
  assert.equal(await page.inputValue('#notes'),'');assert.equal(await page.textContent('#notesCount'),'0 link');
  const afterClearState=await readStoredState(page);assert.deepEqual({daily:afterClearState.notesDailyHistory,history:afterClearState.history},preservedLogs);
  await page.click('#notesClose');
  await fillLinkField(page,'kimfloresgz');await page.locator('#newLink').click();
  assert.equal(await page.inputValue('#links'),'kimfloresgz','compact manual Story shortcuts must not be expanded on blur');
  assert.ok((await page.evaluate(()=>Builder.build({links:'kimfloresgz',settings:{}}).command)).includes('https://www.instagram.com/stories/kimfloresgz'));
  const compactStoryLinks='ezgi.yay/4062826958766035266\nberrocks/4062700262239355312';
  await fillLinkField(page,compactStoryLinks);await page.locator('#newLink').click();
  assert.equal(await page.inputValue('#links'),compactStoryLinks,'pasted Story account/ID shortcuts must stay compact after focus changes');
  const expandedStoryCommand=await page.evaluate(value=>Builder.build({links:value,settings:{}}).command,compactStoryLinks);
  assert.ok(expandedStoryCommand.includes('https://www.instagram.com/stories/ezgi.yay/4062826958766035266'));
  assert.ok(expandedStoryCommand.includes('https://www.instagram.com/stories/berrocks/4062700262239355312'));
  await fillLinkField(page,'');
  const customFrameState=await readStoredState(page);customFrameState.settings.frameTime='custom';customFrameState.settings.frameCustomTime='0.75';
  await page.evaluate(state=>{const raw=JSON.stringify(state);localStorage.removeItem('builder.draft');localStorage.removeItem('builder.draft.backup');localStorage.setItem('builder.state',raw);localStorage.setItem('builder.state.backup',raw);},customFrameState);
  await page.reload();
  await fillLinkField(page,'https://instagram.com/stories/frame.user/123');
  await page.click('#modes [data-value=frame]');assert.equal(await page.locator('#frameSection').isVisible(),true);assert.equal(await page.locator('#cutSection').isVisible(),false);
  assert.equal(await page.locator('#frameOutputs').count(),0);
  assert.equal(await page.locator('#frameTimes button').count(),2);
  assert.equal(await page.getAttribute('#frameTimes [data-frame-time="0.5"]','aria-pressed'),'false');
  assert.equal(await page.getAttribute('#frameTimes [data-frame-time="1.0"]','aria-pressed'),'false');
  assert.equal(await page.locator('#frameCustomNote').textContent(),'Önceden kaydedilmiş özel zaman korunuyor: 0.75 saniye. Yeni seçim için 0,5 veya 1,0 saniyeye dokunun.');
  assert.match(await page.textContent('#output'),/abs\(t-0\.75\)/);
  await page.click('#frameTimes [data-frame-time="0.5"]');
  await page.waitForFunction(()=>document.getElementById('frameTimes').querySelector('[data-frame-time="0.5"]')?.getAttribute('aria-pressed')==='true');
  assert.match(await page.textContent('#output'),/abs\(t-0\.5\)/);
  assert.equal(await page.locator('#historyBtn svg').count(),1);
  assert.equal(await page.locator('#historyBtn').evaluate(el=>getComputedStyle(el).borderRadius),'12px');
  await page.screenshot({path:path.join(root,'test-results/frame-112.png'),fullPage:true});
  await page.click('#copy');
  await page.waitForFunction(()=>document.getElementById('links').value==='');
  assert.equal((await readStoredState(page)).settings.frameCustomTime,'0.75');
assert.equal((await readStoredState(page)).history[0].mode,'frame');
  await fillLinkField(page,'https://instagram.com/reel/combined-output/');
  await page.click('#modes [data-value=frame_sclip]');
  assert.equal(await page.locator('#frameSection').isVisible(),true);
  assert.match(await page.textContent('#output'),/CLIP_OUT=.*SClip/);
  assert.match(await page.textContent('#output'),/--download-sections "\*0-1"/);
  await page.click('#copy');await page.waitForFunction(()=>JSON.parse(localStorage.getItem('builder.state')).history[0].mode==='frame_sclip');
  assert.equal((await readStoredState(page)).settings.mode,'frame_sclip');
  assert.equal(await page.inputValue('#links'),'');
  await fillLinkField(page,'https://instagram.com/reel/abc/');
  await page.click('#notesBtn');await fillField(page,'#notes','recovery note');await page.click('#notesClose');
  await page.evaluate(()=>localStorage.setItem('builder.state','broken primary'));await page.reload();assert.equal(await page.inputValue('#notes'),'recovery note');assert.match(await page.inputValue('#links'),/reel\/abc/);
  console.log('PASS: notes, pending link, equal action buttons and corrupt-primary recovery');
  await page.evaluate(()=>{localStorage.setItem('builder.state','invalid-json');localStorage.setItem('builder.state.backup','invalid-backup');});await page.reload();
  assert.match(await page.textContent('#status'),/üzerine yazılmayacak/);await fillLinkField(page,'https://instagram.com/reel/abc/');
  assert.equal(await page.evaluate(()=>localStorage.getItem('builder.state')),'invalid-json');
  const nativePage=await context.newPage();
  await nativePage.addInitScript(()=>{
    const history=Array.from({length:500},(_,i)=>({date:'2026-10-28T12:00:00Z',command:'command '+i,urls:[],mode:'audio',engine:'normal'}));
    let stored={schema:3,settings:{engine:'normal',mode:'audio',extraCommands:''},links:'',notes:'',notesReels:'',notesStories:'',activeNotesTab:'stories',cuts:[],history,notesDailyHistory:[]};
    window.nativeWrites=[];
    window.Android={getState(){return JSON.stringify(stored);},saveState(raw){stored=JSON.parse(raw);window.nativeWrites.push({kind:'full',length:raw.length});return true;},saveDraftState(raw){const edit=JSON.parse(raw);if('history' in edit || 'notesDailyHistory' in edit)throw Error('Archive leaked into edit');Object.assign(stored,edit);window.nativeWrites.push({kind:'draft',length:raw.length});return true;}};
  });
  await nativePage.goto(url);
  await nativePage.evaluate(()=>{const el=document.getElementById('notes');el.value='first';el.dispatchEvent(new InputEvent('input',{bubbles:true}));el.value='second';el.dispatchEvent(new InputEvent('input',{bubbles:true}));});
  await nativePage.waitForFunction(()=>window.nativeWrites.length===1);
  const writes=await nativePage.evaluate(()=>window.nativeWrites);
  assert.equal(writes.length,1);assert.equal(writes[0].kind,'full');
  assert.equal(await nativePage.evaluate(()=>JSON.parse(Android.getState()).history.length),500);
  await nativePage.evaluate(()=>{const el=document.getElementById('notes');el.value='https://instagram.com/stories/paste.user/1?utm_source=foo';el.dispatchEvent(new InputEvent('input',{inputType:'insertFromPaste',bubbles:true}));});
  await nativePage.waitForFunction(()=>window.nativeWrites.length===2);
  const draftWrites=await nativePage.evaluate(()=>window.nativeWrites);
  assert.equal(draftWrites.length,2);assert.equal(draftWrites[1].kind,'draft');assert.ok(draftWrites[1].length<writes[0].length/10);
  await nativePage.close();
  const backupContext=await browser.newContext({viewport:{width:390,height:844}});
  const backupPage=await backupContext.newPage();
  await backupPage.goto(url);
  await backupPage.waitForFunction(()=>typeof window.APP_VERSION==='string' && typeof window.receiveBackupImport==='function');
  await backupPage.click('#historyBtn');
  const initialBackupPromise=backupPage.waitForEvent('download');await backupPage.click('#exportSettings');
  const initialBackupDownload=await initialBackupPromise;
  const unsafeBackup=JSON.parse(fs.readFileSync(await initialBackupDownload.path(),'utf8'));
  unsafeBackup.state.settings.extraCommands='echo BACKUP_UNTRUSTED';
  unsafeBackup.state.commandChain=[{id:'unsafe-chain',command:'echo CHAIN_UNTRUSTED',summary:'Imported chain',createdAt:Date.now()}];
  unsafeBackup.state.history=[{date:new Date().toISOString(),command:'echo HISTORY_UNTRUSTED',urls:[],mode:'audio',engine:'normal',snapshot:{settings:{extraCommands:'echo SNAPSHOT_UNTRUSTED'},links:'',cuts:[]}}];
  const unsafeRaw=JSON.stringify(unsafeBackup);
  await backupPage.evaluate(raw=>{window.receiveBackupImport(raw);},unsafeRaw);
  await backupPage.locator('#confirmDialog[open]').waitFor();await backupPage.click('#confirmAccept');
  await backupPage.locator('#confirmDialog[open]').waitFor();
  assert.match(await backupPage.textContent('#confirmMessage'),/kabuk komutları/i);
  await backupPage.click('#confirmCancel');
  await backupPage.waitForFunction(()=>{const s=JSON.parse(localStorage.getItem('builder.state')||'null');return s&&s.history&&s.history.length===1&&s.history[0].snapshot;});
  let backupImportState=await readStoredState(backupPage);
  assert.equal(backupImportState.settings.extraCommands,'');assert.deepEqual(backupImportState.commandChain,[]);
  assert.equal(Object.prototype.hasOwnProperty.call(backupImportState.history[0],'command'),false);
  assert.equal(backupImportState.history[0].snapshot.settings.extraCommands,'');
  await backupPage.evaluate(raw=>{window.receiveBackupImport(raw);},unsafeRaw);
  await backupPage.locator('#confirmDialog[open]').waitFor();await backupPage.click('#confirmAccept');
  await backupPage.waitForFunction(()=>document.getElementById('confirmDialog').open && document.getElementById('confirmTitle').textContent.includes('Kabuk komutlarını geri yükle?'));
  await backupPage.click('#confirmAccept');
  await backupPage.waitForFunction(()=>JSON.parse(localStorage.getItem('builder.state')||'null').settings.extraCommands==='echo BACKUP_UNTRUSTED');
  backupImportState=await readStoredState(backupPage);
  assert.equal(backupImportState.commandChain[0].command,'echo CHAIN_UNTRUSTED');
  assert.equal(backupImportState.history[0].command,'echo HISTORY_UNTRUSTED');
  assert.equal(backupImportState.history[0].snapshot.settings.extraCommands,'echo SNAPSHOT_UNTRUSTED');
  assert.equal(unsafeBackup.version,await backupPage.evaluate(()=>window.APP_VERSION));
  await backupContext.close();
  console.log('PASS: corrupt persistent data is preserved instead of overwritten');
 }catch(e){console.error('UI diagnostics:',await page.evaluate(()=>({status:document.getElementById('status').textContent,linkStatus:document.getElementById('linkStatus').textContent,error:document.getElementById('error').textContent})));throw e;}finally{await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
