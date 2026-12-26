const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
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
(async()=>{
 const server=http.createServer((req,res)=>{
  const name=req.url==='/'?'index.html':req.url.slice(1);
  if(!['index.html','engine.js','app.js','styles.css','notes-ui.js'].includes(name)){res.writeHead(404);res.end();return;}
  res.setHeader('Content-Type',name.endsWith('.js')?'application/javascript':name.endsWith('.css')?'text/css':'text/html');
  res.end(fs.readFileSync(path.join(root,['index.html','app.js'].includes(name)?'editions/en':'',name)));
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch();
 const context=await browser.newContext({viewport:{width:390,height:844},permissions:['clipboard-read','clipboard-write']});
 const page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 try {
  const url='http://127.0.0.1:'+server.address().port;
  await page.addInitScript(()=>document.addEventListener('DOMContentLoaded',()=>{const details=document.getElementById('commandDetails');if(details)details.open=true;}));
  await page.goto(url);
  assert.deepEqual(await page.locator('#engines button[data-value] small').evaluateAll(nodes=>nodes.map(n=>n.textContent)),['Nightly · Reels','0xvid · Story']);
  await page.fill('#links','reel/persistence.fixture');
  await page.waitForTimeout(220);
  await page.fill('#links','');
  await page.waitForTimeout(220);
  await page.waitForFunction(()=>Boolean(localStorage.getItem('builder.state')));
  const baseState=await readStoredState(page);
  const splitStorage=await page.evaluate(()=>({archive:JSON.parse(localStorage.getItem('builder.state')||'null'),draft:JSON.parse(localStorage.getItem('builder.draft')||'null'),backup:JSON.parse(localStorage.getItem('builder.draft.backup')||'null')}));
  assert.ok(splitStorage.archive&&splitStorage.draft&&splitStorage.backup);
  assert.equal(Object.prototype.hasOwnProperty.call(splitStorage.draft,'history'),false);
  assert.equal(Object.prototype.hasOwnProperty.call(splitStorage.draft,'notesDailyHistory'),false);
  const removalContext=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const removal=await removalContext.newPage();
  const removalState=JSON.parse(JSON.stringify(baseState));
  removalState.notes='stories/saved.notes/999 V';
  removalState.notesDailyHistory=[{date:'2026-10-28',notes:'stories/archive/998 S'}];
  await seedStateOnNextNavigation(removal,removalState,'fixture-en-removal');
  await removal.goto(url);
  for(const width of [320,390,650]) {
    await removal.setViewportSize({width,height:844});
    const preview=await removal.locator('#links').evaluate(el=>{el.scrollTop=1000;return {top:el.scrollTop,fits:el.scrollHeight<=el.clientHeight,overflow:getComputedStyle(el).overflowY};});
    assert.deepEqual(preview,{top:0,fits:true,overflow:'hidden'});
  }
  await removal.setViewportSize({width:390,height:844});
  await removal.fill('#links','stories/example/123/\nreel/ABC/\np/POST/\nhttps://instagram.com/stories/example/123?utm_source=x');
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
  await removal.fill('#links','@example.user\nstories/other/2');
  await removal.locator('#linkList .link-row button').first().tap();
  assert.equal(await removal.locator('#linkList .link-row').count(),1);
  await removal.fill('#links',Array.from({length:20},(_,i)=>'reel/CLIP'+i+'/').join('\n'));
  const enteredScroll=await removal.locator('#links').evaluate(el=>{el.scrollTop=el.scrollHeight;return {top:el.scrollTop,overflow:getComputedStyle(el).overflowY};});
  assert.ok(enteredScroll.top>0);assert.equal(enteredScroll.overflow,'auto');
  const scroll=await removal.locator('#linkList').evaluate(el=>{el.scrollTop=el.scrollHeight;return {top:el.scrollTop,overflow:el.scrollHeight>el.clientHeight,bar:getComputedStyle(el,'::-webkit-scrollbar').display};});
  assert.equal(scroll.overflow,true);assert.ok(scroll.top>0);assert.equal(scroll.bar,'none');
  await removal.locator('#linkList .link-row button').last().tap();
  assert.equal(await removal.locator('#linkList .link-row').count(),19);
  assert.doesNotMatch(await removal.inputValue('#links'),/CLIP19/);
  assert.ok(await removal.evaluate(()=>{window.scrollTo(0,document.body.scrollHeight);return window.scrollY;})>0);
  await removalContext.close();

  assert.equal(await page.getAttribute('html','lang'),'en');
  assert.equal(await page.locator('#languageBtn').count(),0);
  assert.equal(await page.locator('#chainBtn').innerText(),'Command Chain');
  assert.equal(await page.locator('#chainBtn svg').count(),1);
  const toolbarLayout=await page.evaluate(()=>{
   const rect=id=>{const r=document.querySelector(id).getBoundingClientRect();return {width:r.width,height:r.height};};
   const svg=document.querySelector('#chainBtn svg');
   return {notes:rect('#notesBtn'),chain:rect('#chainBtn'),copy:rect('#copy'),
    iconPath:svg.querySelector('path')?.getAttribute('d'),
    frame:Boolean(svg.querySelector('rect')),
    frameBounds:['x','y','width','height'].map(k=>svg.querySelector('rect')?.getAttribute(k)).join(',')};
  });
  assert.ok(Math.abs(toolbarLayout.chain.width/toolbarLayout.notes.width-1)<.01);
  assert.ok(Math.abs(toolbarLayout.copy.width/toolbarLayout.notes.width-.75)<.01);
  assert.equal(toolbarLayout.notes.height,40);
  assert.equal(toolbarLayout.chain.height,40);
  assert.equal(toolbarLayout.copy.height,40);
  assert.equal(toolbarLayout.iconPath,'M14.2 8.3 C15.0 7.6 15.1 6.8 14.5 6.0 C13.6 4.9 11.9 4.7 10.5 5.3 C8.7 6.0 7.8 7.7 7.9 9.3 C8.0 10.8 9.2 11.9 10.7 12.8 C12.1 13.7 13.9 14.3 15.0 15.6 C16.2 16.9 16.2 18.0 15.1 19.0 C13.9 19.9 12.2 19.8 10.8 19.2 C9.3 18.6 8.5 17.3 8.7 16.0');
  assert.equal(toolbarLayout.frame,true,'The original Command Chain icon frame must remain.');
  assert.equal(toolbarLayout.frameBounds,'5,3,14,18');
  assert.doesNotMatch(await page.textContent('#settingsPanel'),/3-second hold/i);
  assert.equal(await page.locator('#settingsPanel').isVisible(),false);
  await page.click('#settingsBtn');
  assert.equal(await page.locator('#copyAction').inputValue(),'clipboard');
  assert.equal(await page.locator('#copyAction option').count(),2);
  await page.click('#copyActionTrigger');
  await page.click('#copyActionDialog [data-copy-action="chain"]');
  await page.waitForFunction(()=>document.getElementById('copyAction').value==='chain');await page.waitForTimeout(180);assert.equal((await readStoredState(page)).settings.copyAction,'chain');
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
  await page.locator('#chainBtn').click();
  assert.equal(await page.locator('#chainDialog').evaluate(el=>el.open),true);
  await page.locator('#chainClose').click();
  assert.equal(await page.evaluate(()=>document.activeElement.id),'chainBtn');
  await page.locator('#modes button[data-value="still"]').click();
  await page.evaluate(()=>navigator.clipboard.writeText('KEEP-EN-CLIPBOARD'));
  await page.fill('#links','https://www.instagram.com/reel/ENCHAINONLY/');
  await page.locator('#copy').click();
  await page.waitForFunction(()=>document.getElementById('links').value==='');await page.waitForTimeout(180);
  const englishChainSummary=(await readStoredState(page)).commandChain[0].summary;
  assert.match(englishChainSummary,/Clip Only · 00:00–00:01/);
  assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),'KEEP-EN-CLIPBOARD');
  await page.click('#settingsBtn');
  await page.click('#copyActionTrigger');
  assert.equal(await page.locator('#copyActionDialog').isVisible(),true);
  assert.deepEqual(await page.locator('#copyActionDialog [data-copy-action]').evaluateAll(nodes=>nodes.map(n=>n.innerText.trim().replace(/\s+/g,' '))),['Classic Copy to clipboard','New Add to Command Chain']);
  await page.click('#copyActionDialog [data-copy-action="clipboard"]');
  assert.equal(await page.locator('#copyActionDialog').isVisible(),false);
  // The modal selection above already restored the clipboard behavior.
  await page.waitForFunction(()=>document.getElementById('copyAction').value==='clipboard');await page.waitForTimeout(180);assert.equal((await readStoredState(page)).settings.copyAction,'clipboard');
  await page.click('#settingsBtn');
  await page.fill('#links','https://www.instagram.com/reel/ENCLIPBOARD/');
  await page.locator('#copy').click();
  await page.waitForFunction(()=>document.getElementById('links').value==='');
  const englishCopyState=await readStoredState(page);
  assert.equal(englishCopyState.commandChain.length,1);
  assert.match(await page.evaluate(()=>navigator.clipboard.readText()),/ENCLIPBOARD/);
  await page.locator('#modes button[data-value="av"]').click();
  const clearedHistoryState=await readStoredState(page);clearedHistoryState.history=[];clearedHistoryState.commandChain=[];
  await page.evaluate(state=>{const raw=JSON.stringify(state);localStorage.removeItem('builder.draft');localStorage.removeItem('builder.draft.backup');localStorage.setItem('builder.state',raw);localStorage.setItem('builder.state.backup',raw);},clearedHistoryState);
  const stateBeforeHistoryFixture=await readStoredState(page);
  const exportFixture=JSON.parse(JSON.stringify(stateBeforeHistoryFixture));
  exportFixture.history=[];
  exportFixture.notesDailyHistory=[{date:'2026-10-28',notes:'stories/archived.export/777 V1s'}];
  exportFixture.notes='stories/current.export/888 S';
  await reloadWithState(page,exportFixture,'fixture-en-export');
  await page.click('#historyBtn');
  const exportDownloadPromise=page.waitForEvent('download');
  await page.click('#export');
  const exportDownload=await exportDownloadPromise;
  const exportedFixture=fs.readFileSync(await exportDownload.path(),'utf8');
  assert.match(exportedFixture,/stories\/archived.export\/777 V1s/);
  assert.match(exportedFixture,/stories\/current.export\/888 S/);
  assert.match(exportedFixture,/COMMAND HISTORY/);
  const pagedContext=await browser.newContext({viewport:{width:390,height:844}}),pagedPage=await pagedContext.newPage();
  const pagedHistoryState=JSON.parse(JSON.stringify(stateBeforeHistoryFixture));
  pagedHistoryState.history=Array.from({length:125},(_,i)=>({date:new Date(Date.UTC(2026,9,29,12,0,i)).toISOString(),count:i+1,mode:'av',engine:'normal',command:'history-'+i,urls:[]}));
  await seedStateOnNextNavigation(pagedPage,pagedHistoryState,'fixture-en-paged-history');await pagedPage.goto(url);await pagedPage.click('#historyBtn');
  assert.equal(await pagedPage.locator('.history-item').count(),50);assert.equal(await pagedPage.locator('#historyMore').count(),1);
  await pagedPage.click('#historyMore');assert.equal(await pagedPage.locator('.history-item').count(),100);
  await pagedPage.click('#historyMore');assert.equal(await pagedPage.locator('.history-item').count(),125);
  assert.equal(await pagedPage.locator('#historyMore').count(),0);await pagedContext.close();
  const compactContext=await browser.newContext({viewport:{width:390,height:844},permissions:['clipboard-read','clipboard-write']}),compactPage=await compactContext.newPage();
  const compactState=JSON.parse(JSON.stringify(stateBeforeHistoryFixture));
  compactState.history=[{date:new Date().toISOString(),count:1,urls:['reel/HistorySnapshot123'],mode:'video',engine:'normal',command:'legacy duplicate',snapshot:{schema:2,settings:compactState.settings,links:'reel/HistorySnapshot123',cuts:[],selection:{only:'',after:'',before:''}}}];
  await seedStateOnNextNavigation(compactPage,compactState,'fixture-en-history-compaction');await compactPage.goto(url);
  const compacted=await readStoredState(compactPage);assert.equal(Object.prototype.hasOwnProperty.call(compacted.history[0],'command'),false);assert.ok(compacted.history[0].snapshot);
  await compactPage.click('#historyBtn');await compactPage.locator('.history-day > summary').first().click();await compactPage.locator('.history-item summary').first().click();
  await compactPage.locator('.history-item').first().getByRole('button',{name:'Copy',exact:true}).click();
  assert.match(await compactPage.evaluate(()=>navigator.clipboard.readText()),/reel\/HistorySnapshot123/);await compactContext.close();
  const historyFixture=JSON.parse(JSON.stringify(stateBeforeHistoryFixture));
  const record=date=>({date,urls:['https://instagram.com/reel/example'],mode:'video',engine:'normal',command:'example'});
  historyFixture.history=[record('2026-10-29T12:00:00'),record('2026-10-28T12:00:00'),record('2026-10-29T10:00:00')];
  await reloadWithState(page,historyFixture,'fixture-en-history-groups');
  await page.click('#historyBtn');
  assert.equal(await page.locator('.history-day').count(),2);
  assert.equal(await page.locator('#close').count(),0);
  assert.deepEqual(await page.locator('.history-actions > button').evaluateAll(nodes=>nodes.map(el=>el.id)),['importSettings','exportSettings','export','clear']);
  const historyTools=page.locator('.history-actions > button');
  assert.deepEqual(await historyTools.evaluateAll(nodes=>nodes.map(el=>el.getAttribute('aria-label'))),['Import full JSON backup','Export all settings (JSON)','Export command history','Clear all command history']);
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
  assert.deepEqual(await recordActions.evaluateAll(nodes=>nodes.map(n=>n.getAttribute('aria-label'))),['Edit again','Copy','Delete']);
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
  await page.locator('#historyPanel').screenshot({path:path.join(root,'test-results/history-icons-rounded-en.png')});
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
  await page.locator('#historyPanel').screenshot({path:path.join(root,'test-results/history-card-116-en.png')});
  await page.click('#historyBtn');
  await reloadWithState(page,stateBeforeHistoryFixture,'fixture-en-history-restore');

  // Time controls follow parsed links, and hiding never discards selections.
  for(const mode of ['av','video','frame','frame_sclip','audio','still']) {
    await page.click('#modes [data-value='+mode+']');
    for(const text of ['', 'https://example.org/not-instagram']) {
      await page.fill('#links',text);
      assert.equal(await page.locator('#cutSection').isVisible(),false);
      assert.equal(await page.locator('#frameSection').isVisible(),false);
    }
    await page.fill('#links','reel/TimeGate');
    assert.equal(await page.locator('#cutSection').isVisible(),['av','video'].includes(mode));
    assert.equal(await page.locator('#frameSection').isVisible(),['frame','frame_sclip'].includes(mode));
    await page.locator('#linkList button').click();
    assert.equal(await page.locator('#cutSection').isVisible(),false);
    assert.equal(await page.locator('#frameSection').isVisible(),false);
  }
  await page.click('#modes [data-value=av]');await page.fill('#links','reel/TimeGate');
  await page.click('#addCut');await page.locator('#cuts input').nth(0).fill('0');await page.locator('#cuts input').nth(1).fill('3');
  await page.fill('#links','');assert.equal(await page.locator('#cutSection').isVisible(),false);
  assert.equal(await page.locator('#cuts input').nth(1).inputValue(),'3');
  await page.fill('#links','reel/TimeGate');assert.equal(await page.locator('#cutSection').isVisible(),true);
  assert.match(await page.textContent('#output'),/--download-sections "\*0-3"/);
  await page.click('#fullVideo');await page.click('#modes [data-value=frame]');
  assert.equal(await page.locator('#frameTimes button').count(),2);
  assert.equal(await page.locator('#frameTimes [data-frame-time="0.5"]').textContent(),'0.5 seconds');
  assert.equal(await page.locator('#frameTimes [data-frame-time="1.0"]').textContent(),'1.0 seconds');
  assert.equal(await page.getAttribute('#frameTimes [data-frame-time="0.5"]','aria-pressed'),'true');
  assert.match(await page.textContent('#output'),/abs\(t-0\.5\)/);
  await page.click('#frameTimes [data-frame-time="1.0"]');
  assert.equal(await page.getAttribute('#frameTimes [data-frame-time="1.0"]','aria-pressed'),'true');
  assert.match(await page.textContent('#output'),/abs\(t-1\)/);
  await page.click('#modes [data-value=still]');
   assert.equal(await page.locator('#frameSection').isVisible(),false);
   assert.match(await page.textContent('#output'),/--download-sections "\*0-1"/);
   assert.equal((await readStoredState(page)).settings.frameTime,'1.0');
  const customFrameState=await readStoredState(page);customFrameState.settings.frameTime='custom';customFrameState.settings.frameCustomTime='0.75';
  await page.evaluate(state=>{const raw=JSON.stringify(state);localStorage.removeItem('builder.draft');localStorage.removeItem('builder.draft.backup');localStorage.setItem('builder.state',raw);localStorage.setItem('builder.state.backup',raw);},customFrameState);
  await page.reload();
  await page.fill('#links','reel/legacy-custom-en');
  await page.click('#modes [data-value=frame]');
  assert.equal(await page.locator('#frameCustomNote').textContent(),'Previously saved custom time is preserved: 0.75 seconds. Select 0.5 or 1.0 seconds to switch.');
  assert.match(await page.textContent('#output'),/abs\(t-0\.75\)/);
  await page.click('#frameTimes [data-frame-time="0.5"]');
  await page.waitForFunction(()=>document.getElementById('frameTimes').querySelector('[data-frame-time="0.5"]')?.getAttribute('aria-pressed')==='true');
await page.fill('#links','');await page.click('#modes [data-value=av]');
  assert.equal(await page.textContent('#checkUpdate'),'');assert.equal(await page.locator('#checkUpdate svg').count(),1);
  assert.equal(await page.locator('#checkUpdate').evaluate(el=>getComputedStyle(el).color),'rgb(187, 187, 187)');
  assert.equal(await page.locator('#copy').innerText(),'Copy');
  assert.equal(await page.getAttribute('#copy','aria-pressed'),null);
assert.equal(await page.evaluate(()=>document.querySelector('#modes [data-value=frame]').nextElementSibling.dataset.value),'frame_sclip');
  assert.equal(await page.locator('#modes button[data-value]').count(),6);
  assert.deepEqual(await page.locator('#engines button[data-value] strong').evaluateAll(nodes=>nodes.map(n=>n.textContent)),['Normal','Experimental']);
  assert.deepEqual(await page.locator('#modes button[data-value] strong').evaluateAll(nodes=>nodes.map(n=>n.textContent)),['Full Video','Video Only','Audio Only','Clip Only','Single Frame','Clip and Frame']);
  assert.deepEqual(await page.locator('#modes button[data-value] small').evaluateAll(nodes=>nodes.map(n=>n.textContent)),['In one file','Video only','Best source audio','Selected duration · silent','One JPG frame','Short clip and frame']);
  assert.equal(await page.locator('#modes [data-value=frame_sclip] strong').textContent(),'Clip and Frame');
  assert.doesNotMatch(await page.locator('body').innerText(),/Standard|Frame Only|Frame \+ SClip|Video \+ Audio|S\+V|S\+C|Silent Video|Short Clip/);
  assert.equal(await page.locator('#modes [data-value=frame_sclip] small').textContent(),'Short clip and frame');
  assert.deepEqual(await page.locator('#modes [data-value=frame_sclip] svg').evaluate(svg=>({width:svg.getAttribute('width'),height:svg.getAttribute('height')})),{width:'24',height:'24'});
  assert.match(await page.locator('#modes [data-value=frame_sclip] svg').evaluate(svg=>svg.innerHTML),/M5 19h18/);
  const actionTypography=await page.evaluate(()=>{const a=getComputedStyle(document.querySelector('#notesBtn span')),b=getComputedStyle(document.querySelector('#copy strong'));return ['fontFamily','fontSize','fontWeight','fontStyle','lineHeight','letterSpacing'].every(k=>a[k]===b[k]);});assert.equal(actionTypography,true,'Copy label typography must match Link Notes');
  assert.equal(await page.evaluate(()=>document.getElementById('copy').parentElement.className),'action-buttons');
  assert.equal(await page.evaluate(()=>document.getElementById('notesBtn').nextElementSibling.id),'chainBtn');
  assert.equal(await page.evaluate(()=>document.getElementById('chainBtn').nextElementSibling.id),'copy');
  const placeholder=await page.getAttribute('#links','placeholder');assert.match(placeholder,/Paste your links here/);assert.match(placeholder,/Full URL or stories\/\.\.\. \/ reel\/\.\.\./);assert.match(placeholder,/Joined Instagram links are separated automatically/);assert.ok(placeholder.includes('stories/username/123/'));assert.ok(placeholder.includes('reel/ABC/'));assert.doesNotMatch(placeholder,/https?:/);assert.equal(await page.locator('.link-help').count(),0);
  assert.match(await page.textContent('#error'),/Enter at least one Instagram/);
  assert.doesNotMatch(await page.locator('body').innerText(),/[çğıöşüÇĞİÖŞÜ]/);
  assert.doesNotMatch(await page.locator('[placeholder]').evaluateAll(nodes=>nodes.map(n=>n.placeholder).join('\n')),/[çğıöşüÇĞİÖŞÜ]/);
  const notesFixture=await readStoredState(page);
  notesFixture.notes='Türkçe notum\nstories/example.user/123 V';
  notesFixture.notesDailyHistory=[{date:'2026-10-27',notes:'stories/archive.user/42 V\nDeğişmeyen günlük notu'}];
  await reloadWithState(page,notesFixture,'fixture-en-notes-log');
  await page.fill('#links','https://instagram.com/stories/example.user');
  assert.match(await page.textContent('#itemScope'),/video items only; photos are skipped.*enter 1 and 2/);
  assert.equal(await page.textContent('#count'),'1 link');
  await page.fill('#itemOnly','0');
  assert.match(await page.textContent('#error'),/integer of 1 or greater/);
  await page.fill('#itemOnly','');
  for(const mode of ['av','video','audio','still','frame','frame_sclip']) {
   await page.click('#modes [data-value='+mode+']');
   const hint=await page.textContent('#modeHint');
   assert.doesNotMatch(hint,/[çğıöşüÇĞİÖŞÜ]/);
   if(mode==='frame') assert.equal(hint,'One JPG frame at the selected time; the temporary video is deleted.');
  }
  assert.match(await page.textContent('#output'),/Successful pairs:/);
  assert.doesNotMatch(await page.textContent('#output'),/Başarılı|başarısız|bulunamadı|çözünürlüğü/);
  assert.equal(await page.locator('#frameTimes button').count(),2);
  assert.equal(await page.locator('#frameTimes [data-frame-time="0.5"]').getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('#frameTimes [data-frame-time="1.0"]').getAttribute('aria-pressed'),'false');
  assert.equal(await page.locator('#frameCustomTime').count(),0);
  assert.equal(await page.locator('#frameDescription').count(),0);
  await page.click('#copy');
  await page.waitForFunction(()=>document.getElementById('links').value==='');
  assert.match(await page.textContent('#status'),/Command copied/);
  assert.equal((await readStoredState(page)).notes,'Türkçe notum\nstories/example.user/123 V');
  await page.click('#historyBtn');await page.locator('.history-day > summary').first().click();await page.locator('.history-item summary').first().click();
  await page.waitForSelector('.history-item button');
  assert.match(await page.locator('.history-item').innerText(),/Experimental/);
  assert.equal(await page.locator('.history-item').getByRole('button',{name:'Edit again',exact:true}).count(),1);
  await page.click('#notesLogTab');await page.locator('.daily-note-item summary').filter({hasText:'October 27, 2026'}).click();
  assert.match(await page.locator('.daily-note-item summary').filter({hasText:'October 27, 2026'}).innerText(),/October/);
  assert.equal(await page.locator('.daily-note-item pre').filter({hasText:'stories/archive.user/42 V'}).innerText(),'stories/archive.user/42 V');
  assert.doesNotMatch(await page.locator('#notesDailyHistory').innerText(),/Değişmeyen günlük notu/);
  await page.click('#historyBtn');await page.click('#notesBtn');await page.click('#notesClear');
  assert.equal(await page.textContent('#confirmTitle'),'Clear Link Notes');
  assert.equal(await page.locator('#confirmAccept').evaluate(el=>getComputedStyle(el).borderTopColor),'rgb(88, 48, 48)');
  assert.match(await page.textContent('#confirmMessage'),/Notes Log and command history will be kept/);
  await page.click('#confirmCancel');await page.click('#notesClose');
  await page.evaluate(()=>{window.Android={checkUpdates(){window.preCheckStatus=document.getElementById('updateStatus').textContent;window.setUpdateStatus('Güncelleme mevcut: 1.1.3',false,true);}};});
  await page.click('#checkUpdate');
  assert.equal(await page.textContent('#updateStatus'),'Update available: 1.1.3');
  assert.equal(await page.locator('#checkUpdate').evaluate(el=>getComputedStyle(el).color),'rgb(0, 0, 0)');
  await page.click('#checkUpdate');
  assert.equal(await page.evaluate(()=>window.preCheckStatus),'Checking for updates…');
  await page.reload();assert.equal(await page.getAttribute('html','lang'),'en');
  assert.equal(await page.locator('#languageBtn').count(),0);
  assert.equal((await readStoredState(page)).history.length,1);
  fs.mkdirSync(path.join(root,'test-results'),{recursive:true});
  for(const width of [320,390,650]) {
   await page.setViewportSize({width,height:844});
   await page.click('#modes [data-value=frame_sclip]');
   assert.equal(await page.textContent('#modeHint'),'Short clip and frame are saved together.');
   const hintFits=await page.evaluate(()=>{const el=document.getElementById('modeHint'),line=parseFloat(getComputedStyle(el).lineHeight);return el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=line+1;});
   assert.equal(hintFits,true,'English Clip and Frame hint must fit on one line at '+width+' px');
   const copyGlyph=await page.locator('#copy .copy-icon').evaluate(svg=>({width:parseFloat(getComputedStyle(svg).width),height:parseFloat(getComputedStyle(svg).height)}));
   assert.deepEqual(copyGlyph,{width:20,height:20});
   const iconParity=await page.evaluate(()=>{const a=document.querySelector('#notesBtn .notes-icon'),b=document.querySelector('#copy .copy-icon');return ['viewBox','width','height','stroke-width','stroke-linecap','stroke-linejoin'].every(k=>a.getAttribute(k)===b.getAttribute(k))&&a.querySelector('rect').outerHTML===b.querySelector('rect').outerHTML&&b.querySelectorAll('path').length===0;});
   assert.equal(iconParity,true,'Copy icon must be an exact Link Notes outline with no inner lines');
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   const labelFits=await page.locator('#modes [data-value=av]').evaluate(el=>{const r=document.createRange();r.selectNodeContents(el.querySelector('strong'));return r.getBoundingClientRect().right<=el.querySelector('.mode-symbol').getBoundingClientRect().left;});
   const actionRow=await page.evaluate(()=>{const grid=document.getElementById('modes').getBoundingClientRect(),notes=document.getElementById('notesBtn').getBoundingClientRect(),chain=document.getElementById('chainBtn').getBoundingClientRect(),copy=document.getElementById('copy').getBoundingClientRect();return Math.abs(notes.height-chain.height)<1&&Math.abs(chain.height-copy.height)<1&&Math.abs(notes.left-grid.left)<1&&Math.abs(copy.right-grid.right)<1&&notes.right<chain.left&&chain.right<copy.left&&notes.top>=grid.bottom&&Math.abs(notes.top-chain.top)<1&&Math.abs(chain.top-copy.top)<1&&copy.width<notes.width;});assert.equal(actionRow,true,'English three-button action row must align and keep Copy narrower than Link Notes');
   assert.equal(labelFits,true,'English AV label must not overlap its icon at '+width+' px');
   await page.locator('.app-footer-header').screenshot({path:path.join(root,'test-results/fixed-en-footer-'+width+'.png')});
  }
  await page.setViewportSize({width:390,height:844});
  await page.screenshot({path:path.join(root,'test-results/fixed-english.png'),fullPage:true});
  assert.deepEqual(errors,[]);
  console.log('PASS: fixed English edition, no language control, localized product copy, preserved notes/history and update styling');
 } finally {await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
