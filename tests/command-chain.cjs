const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
(async()=>{
 const server=http.createServer((req,res)=>{
  const name=req.url==='/'?'index.html':req.url.slice(1);
  if(!['index.html','engine.js','app.js','styles.css','notes-ui.js'].includes(name)){res.writeHead(404);res.end();return;}
  res.setHeader('Content-Type',name.endsWith('.js')?'application/javascript':name.endsWith('.css')?'text/css':'text/html');
  res.end(fs.readFileSync(path.join(root,name)));
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch();
 try {
  const context=await browser.newContext({viewport:{width:390,height:844},permissions:['clipboard-read','clipboard-write']});
  const page=await context.newPage();
  // Read the archive plus the newest valid draft, matching the app's recovery view.
  await page.addInitScript(()=>{
   window.readPersistedState=()=>{
    const parse=key=>{try{return JSON.parse(localStorage.getItem(key)||'null');}catch(e){return null;}};
    const archives=['builder.state','builder.state.backup'].map(parse).filter(Boolean);
    if(!archives.length)return null;
    archives.sort((a,b)=>(b.storageRevision||0)-(a.storageRevision||0));
    const base=archives[0];
    const drafts=['builder.draft','builder.draft.backup'].map(parse).filter(Boolean);
    drafts.sort((a,b)=>(b.storageRevision||0)-(a.storageRevision||0));
    const draft=drafts[0];
    return draft ? {...base,...draft,history:base.history,notesDailyHistory:base.notesDailyHistory} : base;
   };
  });
  const setCopyAction=async value=>{
   const openedHere=!(await page.locator('#settingsPanel').isVisible());
   if(openedHere) await page.locator('#settingsBtn').click();
   await page.locator(value==='chain'?'#settingsAddToChain':'#settingsCopyToClipboard').click();
   if(openedHere) await page.locator('#settingsBtn').click();
   await page.waitForFunction(expected=>window.readPersistedState().settings.copyAction===expected,value);
  };
  await page.goto('http://127.0.0.1:'+server.address().port);
  await page.evaluate(()=>{document.querySelector('#notesDialog').show();document.querySelector('#chainDialog').showModal();});
  const iconLayout=await page.evaluate(()=>{
   const dimensions=id=>{const b=document.querySelector(id),s=b.querySelector('svg'),style=getComputedStyle(s);return {button:b.getBoundingClientRect().width,buttonHeight:b.getBoundingClientRect().height,iconWidth:style.width,iconHeight:style.height,path:s.innerHTML};};
   return {chainCopy:dimensions('#chainCopy'),mainCopy:dimensions('#copy'),chainClear:dimensions('#chainClear'),notesClear:dimensions('#notesClear'),animation:getComputedStyle(document.querySelector('#chainDialog')).animationName};
  });
  assert.equal(iconLayout.chainCopy.iconWidth,iconLayout.mainCopy.iconWidth);
  assert.equal(iconLayout.chainCopy.iconHeight,iconLayout.mainCopy.iconHeight);
  assert.equal(iconLayout.chainCopy.path,iconLayout.mainCopy.path);
  assert.equal(iconLayout.chainClear.iconWidth,iconLayout.notesClear.iconWidth);
  assert.equal(iconLayout.chainClear.iconHeight,iconLayout.notesClear.iconHeight);
  assert.equal(iconLayout.chainClear.path,iconLayout.notesClear.path);
  assert.equal(iconLayout.chainCopy.button,44);
  assert.equal(iconLayout.chainClear.button,44);
  const actionLayout=await page.evaluate(()=>{
   const row=document.querySelector('.action-buttons');
   const rect=id=>{const r=document.querySelector(id).getBoundingClientRect();return {left:r.left,right:r.right,width:r.width,height:r.height};};
   return {count:row.children.length,notes:rect('#notesBtn'),chain:rect('#chainBtn'),copy:rect('#copy'),
    notesFont:getComputedStyle(document.querySelector('#notesBtn')).fontSize,
    chainFont:getComputedStyle(document.querySelector('#chainBtn')).fontSize,
    notesFamily:getComputedStyle(document.querySelector('#notesBtn')).fontFamily,
    chainFamily:getComputedStyle(document.querySelector('#chainBtn')).fontFamily,
    notesColor:getComputedStyle(document.querySelector('#notesBtn')).color,
    chainColor:getComputedStyle(document.querySelector('#chainBtn')).color,
    copyFont:getComputedStyle(document.querySelector('#copy')).fontSize,
    notesIcon:getComputedStyle(document.querySelector('#notesBtn .notes-icon')).width,
    copyIcon:getComputedStyle(document.querySelector('#copy .copy-icon')).width,
    chainLabel:document.querySelector('#chainBtn').innerText.trim(),
    notesGap:getComputedStyle(document.querySelector('#notesBtn')).gap,
    chainGap:getComputedStyle(document.querySelector('#chainBtn')).gap,
    copyGap:getComputedStyle(document.querySelector('#copy')).gap,
    chainSymbolPath:document.querySelector('#chainBtn .notes-icon path')?.getAttribute('d'),
    chainSymbolStroke:document.querySelector('#chainBtn .notes-icon')?.getAttribute('stroke-width'),
    chainSymbolPathStroke:document.querySelector('#chainBtn .notes-icon path')?.getAttribute('stroke-width'),
    chainSymbolHasFrame:Boolean(document.querySelector('#chainBtn .notes-icon rect')),
    chainSymbolFrame:document.querySelector('#chainBtn .notes-icon rect')?.getAttribute('x')+','+document.querySelector('#chainBtn .notes-icon rect')?.getAttribute('y')+','+document.querySelector('#chainBtn .notes-icon rect')?.getAttribute('width')+','+document.querySelector('#chainBtn .notes-icon rect')?.getAttribute('height')};
  });
  assert.equal(actionLayout.count,3);
  assert.equal(actionLayout.chainLabel,'Komut Zinciri');
  assert.equal(await page.locator('#copyAction').isHidden(),true);
  assert.equal(await page.locator('#copyActionTrigger').count(),0);
  assert.equal(await page.locator('#copyActionDialog').count(),0);
  await page.evaluate(()=>{document.querySelector('#chainDialog').close();document.querySelector('#notesDialog').close();});
  await page.click('#settingsBtn');
  const settingsRows=await page.evaluate(()=>{
   const rect=id=>{const r=document.querySelector(id).getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width};};
   return {thumb:rect('#thumb'),overwrite:rect('#overwrite'),clipboard:rect('#settingsCopyToClipboard'),
    chain:rect('#settingsAddToChain'),extra:rect('#extraCommands')};
  });
  assert.ok(Math.abs(settingsRows.thumb.top-settingsRows.overwrite.top)<1,'Audio settings must share one row.');
  assert.ok(settingsRows.thumb.right<=settingsRows.overwrite.left+8 || settingsRows.overwrite.right<=settingsRows.thumb.left+8);
  assert.ok(Math.abs(settingsRows.clipboard.top-settingsRows.chain.top)<1,'Copy actions must share one row.');
  assert.ok(settingsRows.clipboard.width>0&&settingsRows.chain.width>0);
  assert.ok(settingsRows.clipboard.top>=settingsRows.thumb.bottom,'Copy actions must be immediately below audio options.');
  assert.ok(settingsRows.extra.top>=settingsRows.clipboard.bottom,'Additional commands must follow copy actions.');
  assert.deepEqual(await page.locator('.settings-action-button').evaluateAll(nodes=>nodes.map(n=>n.innerText.trim())),['Panoya Ekle','Komut Zincirine Ekle']);
  await page.click('#settingsAddToChain');
  assert.equal(await page.locator('#copyAction').inputValue(),'chain');
  await page.click('#settingsCopyToClipboard');
  assert.equal(await page.locator('#copyAction').inputValue(),'clipboard');
  await page.click('#settingsBtn');
  await page.evaluate(()=>{document.querySelector('#notesDialog').show();document.querySelector('#chainDialog').showModal();});
  assert.equal(actionLayout.notesGap,'5px');
  assert.equal(actionLayout.chainGap,'5px');
  assert.equal(actionLayout.copyGap,'5px');
  assert.equal(actionLayout.chainSymbolPath,'M13.3 10.6 C14.5 10.1 15 9.4 15 8.5 C15 7.1 13.7 6 12 6 C10.3 6 9 7.1 9 8.5 C9 10.4 10.3 11.2 12 12 C13.7 12.8 15 13.6 15 15.5 C15 16.9 13.7 18 12 18 C10.3 18 9 16.9 9 15.5 C9 14.6 9.5 13.9 10.7 13.4');
  assert.equal(actionLayout.chainSymbolStroke,'1.7','Keep the original icon frame stroke weight.');
  assert.equal(actionLayout.chainSymbolPathStroke,null,'Use the SVG default stroke width for the supplied inner loop.');
  assert.equal(actionLayout.chainSymbolHasFrame,true,'Keep the original rounded-rectangle icon frame.');
  assert.equal(actionLayout.chainSymbolFrame,'5,3,14,18','Preserve the original icon frame dimensions.');
  const placeholderLayout=await page.locator('#links').evaluate(el=>({
   placeholder:el.placeholder,minHeight:getComputedStyle(el).minHeight,
   paddingBottom:getComputedStyle(el).paddingBottom,resize:getComputedStyle(el).resize
  }));
  assert.equal(placeholderLayout.placeholder,[
   'Bağlantılarını buraya yapıştır…· Yapışık bağlantılar otomatik ayrılır.',
   '',
   'kullanıcıadı/…123',
   'reel/…'
  ].join(String.fromCharCode(10)));
  assert.equal(placeholderLayout.minHeight,'130px');
  assert.equal(placeholderLayout.paddingBottom,'8px');
  assert.equal(placeholderLayout.resize,'vertical');
  assert.ok(actionLayout.notes.right<actionLayout.chain.left);
  assert.ok(actionLayout.chain.right<actionLayout.copy.left);
  assert.equal(actionLayout.notes.height,40);
  assert.equal(actionLayout.chain.height,40);
  assert.equal(actionLayout.copy.height,40);
  assert.equal(actionLayout.notesFont,'13px');
  assert.equal(actionLayout.chainFont,actionLayout.notesFont);
  assert.equal(actionLayout.chainFamily,actionLayout.notesFamily);
  assert.equal(actionLayout.chainColor,actionLayout.notesColor);
  assert.equal(actionLayout.copyFont,'13px');
  assert.equal(actionLayout.notesIcon,'20px');
  assert.equal(actionLayout.copyIcon,'20px');
  assert.ok(Math.abs(actionLayout.chain.width/actionLayout.notes.width-1)<.01,'Link Notes and Command Chain widths must match');
  assert.ok(Math.abs(actionLayout.copy.width/actionLayout.notes.width-.75)<.01,'Copy width must be 75% of Link Notes');
  const chainColors=await page.evaluate(()=>{
   const style=selector=>{const s=getComputedStyle(document.querySelector(selector));return {background:s.backgroundColor,color:s.color,border:s.borderTopColor};};
   const list=style('.chain-field'),notesField=style('.notes-field'),chainButton=style('#chainClear'),notesButton=style('#notesClear');
   const token=name=>{const el=document.createElement('span');el.style.color='var('+name+')';document.body.append(el);const value=getComputedStyle(el).color;el.remove();return value;};
   const palette={base:token('--color-surface-base'),raised:token('--color-surface-raised'),secondary:token('--color-text-secondary'),iconSecondary:token('--color-icon-secondary'),muted:token('--color-text-muted'),border:token('--color-border-default')};
   const copyDisabled=style('#copy'),chainEmpty=style('#chainEmpty'),chainDialog=style('.command-chain-dialog'),chainClose=style('#chainClose');
   const result={list,notesField,chainButton,notesButton,palette,copyDisabled,chainEmpty,chainDialog,chainClose};
   document.querySelector('#notesDialog').close();
   return result;
  });
  assert.equal(chainColors.list.background,chainColors.notesField.background);
  assert.deepEqual(chainColors.chainButton,chainColors.notesButton);
  assert.equal(chainColors.list.background,chainColors.palette.base);
  assert.equal(chainColors.list.border,'rgb(51, 51, 51)');
  assert.equal(chainColors.chainButton.background,chainColors.palette.base);
  assert.equal(chainColors.chainButton.color,'rgb(204, 204, 204)');
  const actionInsets=await page.evaluate(()=>{
   // Both editors use 8px CSS insets. Compare those anchors directly because
   // their dialog containers have different viewport/box geometry.
   const style=id=>getComputedStyle(document.querySelector(id));
   return {notesClearLeft:style('#notesClear').left,notesClearBottom:style('#notesClear').bottom,
    notesPasteRight:style('#notesPaste').right,notesPasteBottom:style('#notesPaste').bottom,
    chainClearLeft:style('#chainClear').left,chainClearBottom:style('#chainClear').bottom,
    chainCopyRight:style('#chainCopy').right,chainCopyBottom:style('#chainCopy').bottom,
    notesTrash:style('#notesClear').color,notesPasteColor:style('#notesPaste').color,
    chainLabelDirection:style('#chainBtn').flexDirection};
  });
  assert.equal(actionInsets.notesTrash,actionInsets.notesPasteColor);
  assert.equal(actionInsets.notesTrash,'rgb(204, 204, 204)');
  assert.equal(actionInsets.chainClearLeft,actionInsets.notesClearLeft);
  assert.equal(actionInsets.chainClearBottom,actionInsets.notesClearBottom);
  assert.equal(actionInsets.chainCopyRight,actionInsets.notesPasteRight);
  assert.equal(actionInsets.chainCopyBottom,actionInsets.notesPasteBottom);
  assert.equal(actionInsets.chainLabelDirection,'row');
  assert.equal(chainColors.copyDisabled.color,chainColors.palette.muted);
  assert.equal(chainColors.chainEmpty.color,chainColors.palette.muted);
  assert.equal(chainColors.chainDialog.background,chainColors.palette.base);
  assert.equal(chainColors.chainClose.background,chainColors.palette.raised);
  assert.equal(chainColors.chainClose.color,chainColors.palette.iconSecondary);
  await page.locator('#chainClose').click();
  assert.equal(await page.locator('#copy').isDisabled(),true);
  assert.equal(await page.locator('#chainDialog').evaluate(el=>el.open),false);
  await page.locator('#chainBtn').click();
  await page.waitForFunction(()=>document.querySelector('#chainDialog').open);
  await page.locator('#chainClose').click();

  await setCopyAction('chain');
  const chainExtraCommands='echo CHAIN-EXTRA-ONCE\nrclone sync /source /destination';
  await page.locator('#settingsBtn').click();
  await page.locator('#extraCommands').fill(chainExtraCommands);
  await page.locator('#settingsBtn').click();
  await page.locator('#links').fill('https://www.instagram.com/stories/ecekoksal/123/');
  await page.waitForFunction(()=>!document.querySelector('#copy').disabled);
  assert.equal(await page.locator('#copy').isDisabled(),false);
  await page.locator('#copy').click();
  await page.waitForFunction(()=>window.readPersistedState().commandChain?.length===1);
  await page.locator('#modes button[data-value="audio"]').click();
  await page.locator('#links').fill('https://www.instagram.com/reel/CHAINTWO/\nhttps://www.instagram.com/reel/CHAINTHREE/\nhttps://www.instagram.com/reel/CHAINFOUR/');
  await page.locator('#copy').click();
  await page.waitForFunction(()=>window.readPersistedState().commandChain?.length===2);
  // Repeating an identical command must create a second independent chain entry.
  await page.locator('#links').fill('https://www.instagram.com/reel/CHAINTWO/\nhttps://www.instagram.com/reel/CHAINTHREE/\nhttps://www.instagram.com/reel/CHAINFOUR/');
  await page.locator('#copy').click();
  await page.waitForFunction(()=>window.readPersistedState().commandChain?.length===3);
  const savedCommands=await page.evaluate(()=>window.readPersistedState().commandChain.map(x=>x.command));
  assert.equal(savedCommands[1],savedCommands[2]);
  const savedLinkCounts=await page.evaluate(()=>window.readPersistedState().commandChain.map(x=>x.linkCount));
  assert.deepEqual(savedLinkCounts,[1,3,3]);
  await page.locator('#chainBtn').click();
  await page.waitForFunction(()=>document.querySelector('#chainDialog').open);
  assert.equal(await page.locator('.chain-record').count(),3);
  assert.equal(await page.locator('.chain-connector').count(),0);
  assert.equal(await page.locator('#chainCount').textContent(),'3 komut');
  const chainTextColors=await page.evaluate(()=>({
   heading:getComputedStyle(document.querySelector('#chainTitle')).color,
   record:getComputedStyle(document.querySelector('.chain-record')).color
  }));
  assert.equal(chainTextColors.record,chainTextColors.heading,'Command Chain preview text must match heading color.');
  assert.equal(await page.locator('.chain-record').first().evaluate(el=>getComputedStyle(el).fontSize),'15px');
  assert.equal(await page.locator('.chain-record').first().evaluate(el=>getComputedStyle(el).lineHeight),'20px');
  assert.equal(await page.locator('.chain-record-wrap + .chain-record-wrap').first().evaluate(el=>getComputedStyle(el).marginTop),'20px');
  assert.ok((await page.locator('.chain-record').first().textContent()).includes('ecekoksal/...123'));
  assert.ok((await page.locator('.chain-record').first().textContent()).includes('Tam Video · 1 link'));
  assert.ok((await page.locator('.chain-record').nth(1).textContent()).includes('Yalnızca Ses · 3 link'));
  assert.doesNotMatch(await page.locator('.chain-record').nth(1).textContent(),/instagram\.com\//,'Reel previews must keep omitting instagram.com/.');
  assert.doesNotMatch(await page.locator('.chain-record').first().textContent(),/stories\/|instagram\.com|\/123/);
  assert.ok((await page.locator('.chain-record').nth(1).textContent()).includes('reel/CHAINTWO'));
  assert.doesNotMatch(await page.locator('.chain-record').first().textContent(),/instagram\.com/);
  const commands=await page.evaluate(()=>window.readPersistedState().commandChain.map(x=>x.command));
  assert.ok(commands.every(command=>!command.includes('CHAIN-EXTRA-ONCE')),
   'Extra Commands must not be duplicated inside individual chain entries.');
  await page.locator('#chainCopy').click();
  const clipboard=await page.evaluate(()=>navigator.clipboard.readText());
  assert.equal(clipboard,commands.join(' && ')+' && '+chainExtraCommands,
   'Extra Commands must be appended once after the final command in the chain.');
  assert.equal((clipboard.match(/CHAIN-EXTRA-ONCE/g)||[]).length,1);
  await page.locator('#chainClose').click();
  await page.locator('#settingsBtn').click();
  await page.locator('#extraCommands').fill('');
  await page.locator('#settingsBtn').click();
  await page.locator('#chainBtn').click();
  await page.waitForFunction(()=>document.querySelector('#chainDialog').open);
  // Removing even one selected character removes the entire command block.
  await page.locator('.chain-record').first().evaluate(el=>{
   el.focus();
   const range=document.createRange();
   range.setStart(el.firstChild,0);range.setEnd(el.firstChild,1);
   const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
  });
  await page.keyboard.press('Backspace');
  await page.waitForFunction(()=>window.readPersistedState().commandChain.length===2);
  assert.equal(await page.locator('.chain-record').count(),2);
  const historyCount=await page.evaluate(()=>window.readPersistedState().history.length);
  await page.locator('#chainClear').click();
  await page.waitForFunction(()=>window.readPersistedState().commandChain.length===0);
  assert.equal(await page.evaluate(()=>window.readPersistedState().history.length),historyCount);
  const state=await page.evaluate(()=>window.readPersistedState());
  const now=Date.now();
  state.commandChain=[
   {id:'expired',createdAt:now-3600001,command:'echo expired',summary:'Normal · Yalnızca Ses'},
   {id:'fresh',createdAt:now-1000,command:'echo fresh',summary:'Normal · Yalnızca Ses'}
  ];
  await page.evaluate(value=>{
   const raw=JSON.stringify(value);
   localStorage.setItem('builder.state',raw);
   localStorage.setItem('builder.state.backup',raw);
   localStorage.removeItem('builder.draft');
   localStorage.removeItem('builder.draft.backup');
  },state);
  await page.reload();
  await page.waitForFunction(()=>window.readPersistedState().commandChain.length===1);
  assert.equal(await page.evaluate(()=>window.readPersistedState().commandChain[0].id),'fresh');
  assert.equal(await page.locator('#copyAction').inputValue(),'chain');
  await page.evaluate(()=>navigator.clipboard.writeText('KEEP-CLIPBOARD'));
  await setCopyAction('chain');
  await page.locator('#links').fill('https://www.instagram.com/reel/CHAINONLY/');
  await page.locator('#copy').click();
  await page.waitForFunction(()=>window.readPersistedState().commandChain.length===2);
  assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),'KEEP-CLIPBOARD');
  let selectedState=await page.evaluate(()=>window.readPersistedState());
  assert.equal(selectedState.settings.copyAction,'chain');
  assert.equal(selectedState.links,'');
  await setCopyAction('clipboard');
  await page.locator('#links').fill('https://www.instagram.com/reel/CLIPBOARDMODE/');
  await page.locator('#copy').click();
  await page.waitForFunction(()=>{const state=window.readPersistedState();return state.settings.copyAction==='clipboard'&&state.links==='';});
  const clipboardModeState=await page.evaluate(()=>window.readPersistedState());
  assert.match(await page.evaluate(()=>navigator.clipboard.readText()),/CLIPBOARDMODE/);
  assert.equal(clipboardModeState.settings.copyAction,'clipboard');
  assert.equal(clipboardModeState.commandChain.length,2);
  // SClip has a fixed one-second range even though the builder omits cuts from its result metadata.
  await setCopyAction('chain');
  await page.locator('#modes button[data-value="still"]').click();
  await page.locator('#links').fill('https://www.instagram.com/reel/CHAINCLIP/');
  await page.locator('#copy').click();
  await page.waitForFunction(()=>window.readPersistedState().commandChain.length===3);
  // Full JSON backup must carry both the selected action and all chain records.
  await page.locator('#historyBtn').click();
  const backupPromise=page.waitForEvent('download');
  await page.locator('#exportSettings').click();
  const backupDownload=await backupPromise;
  const backup=JSON.parse(fs.readFileSync(await backupDownload.path(),'utf8'));
  assert.equal(backup.state.settings.copyAction,'chain');
  assert.equal(backup.state.commandChain.length,3);
  assert.match(backup.state.commandChain[2].summary,/Yalnızca Kesit · 1 link · 00:00–00:01/);
  await page.locator('#historyBtn').click();
  await page.locator('#chainBtn').click();
  await page.waitForFunction(()=>document.querySelector('#chainDialog').open);
  assert.match(await page.locator('.chain-record').last().textContent(),/Yalnızca Kesit · 1 link · 00:00–00:01/);
  // Verify a JSON backup restores chain records and the selected Copy behavior.
  await page.locator('#chainClear').click();
  await page.waitForFunction(()=>window.readPersistedState().commandChain.length===0);
  await page.locator('#chainClose').click();
  await setCopyAction('clipboard');
  await page.evaluate(raw=>{void window.receiveBackupImport(raw);},JSON.stringify(backup));
  await page.waitForFunction(()=>document.querySelector('#confirmDialog').open);
  await page.locator('#confirmAccept').click();
  // The first confirmation restores ordinary backup data. Shell commands
  // require a separate, explicit approval before they can be imported.
  await page.waitForFunction(()=>document.querySelector('#confirmDialog').open &&
   document.querySelector('#confirmTitle').textContent==='Kabuk komutlarını geri yükle?');
  await page.locator('#confirmAccept').click();
  await page.waitForFunction(()=>{
   const state=window.readPersistedState();
   return state.settings.copyAction==='chain'&&state.commandChain.length===3;
  });
  await page.locator('#settingsBtn').click();
  assert.equal(await page.locator('#copyAction').inputValue(),'chain');
  // English command-chain summaries must use full translated labels without shorthand symbols.
  await page.evaluate(()=>{document.documentElement.lang='en';});
  await setCopyAction('chain');
  await page.locator('#engines button[data-value="normal"]').click();
  await page.locator('#modes button[data-value="av"]').click();
  await page.locator('#links').fill('https://www.instagram.com/reel/ENGLISHCHAIN/'); 
  await page.locator('#copy').click();
  await page.waitForFunction(()=>window.readPersistedState().commandChain.length===4);
  await page.locator('#chainBtn').click();
  await page.waitForFunction(()=>document.querySelector('#chainDialog').open);
  const englishSummary=await page.locator('.chain-record').last().textContent();
  assert.match(englishSummary,/Normal · Full Video/);
  assert.doesNotMatch(englishSummary,/S\+V|S\+C|Deneysel|Tam Video/);
  await page.locator('#chainClose').click();
  // Every English mode must persist its complete translated label in the chain summary.
  const englishModes=[
   ['av','Full Video'],['video','Video Only'],['audio','Audio Only'],
   ['still','Clip Only'],['frame','Single Frame'],['frame_sclip','Clip and Frame']
  ];
  for(const [index,[mode]] of englishModes.entries()) {
   await page.locator('#modes button[data-value="'+mode+'"]').click();
   await page.locator('#links').fill('https://www.instagram.com/reel/ENGLISHMODE'+index+'/');
   await page.locator('#copy').click();
   await page.waitForFunction(count=>window.readPersistedState().commandChain.length===count,5+index);
  }
  const englishModeSummaries=await page.evaluate(()=>window.readPersistedState().commandChain.slice(-6).map(x=>x.summary.split('\n')[0].split(' · ').slice(0,2).join(' · ')));
  assert.deepEqual(englishModeSummaries,englishModes.map(([,label])=>'Normal · '+label));
  assert.doesNotMatch(englishModeSummaries.join(' '),/S\+V|S\+C|Standard|Frame Only|Frame \+ SClip|Silent Video|Short Clip/);
  await page.evaluate(()=>{document.documentElement.lang='tr';});
  console.log('Command Chain browser tests passed.');
 } finally {
  await browser.close();
  server.close();
 }
})().catch(error=>{console.error(error);process.exitCode=1;});
