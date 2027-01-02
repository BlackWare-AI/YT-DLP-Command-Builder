const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const releaseVersion=fs.readFileSync(path.join(root,'.github/release-version'),'utf8').trim();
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
  const url=new URL(req.url,'http://localhost'),english=url.pathname.startsWith('/en/');
  const name=url.pathname.replace(/^\/(?:en\/)?/,'') || 'index.html';
  if(!['index.html','app.js','engine.js','app-version.js','styles.css','notes-ui.js'].includes(name)){res.writeHead(404);res.end();return;}
  res.setHeader('Content-Type',name.endsWith('.js')?'application/javascript':name.endsWith('.css')?'text/css':'text/html');
  if(name==='app-version.js') res.end('window.APP_VERSION='+JSON.stringify(fs.readFileSync(path.join(root,'.github/release-version'),'utf8').trim())+';');
  else res.end(fs.readFileSync(path.join(root,english && ['index.html','app.js'].includes(name)?'editions/en':'',name)));
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch();
 try {
  for(const edition of ['tr','en']) {
   const context=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce',timezoneId:'Europe/Istanbul',permissions:['clipboard-read','clipboard-write']});
   const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.clock.install({time:new Date('2026-10-29T12:00:00+03:00')});
   const url='http://127.0.0.1:'+server.address().port+(edition==='en'?'/en/':'/');
   await page.goto(url);
   assert.equal(await page.locator('#footerInfo').count(),1);
   assert.equal(await page.locator('#footerInfo').evaluate(el=>el.parentElement.classList.contains('footer-brand')),true);
   assert.equal(await page.locator('#footerHelp').isVisible(),false);
   assert.equal(await page.getAttribute('#footerInfo','aria-expanded'),'false');
   await page.click('#footerInfo');
   assert.equal(await page.locator('#footerHelp').isVisible(),true);
   const footerHelpText=await page.textContent('#footerHelp');
   assert.ok(footerHelpText.includes(edition==='en'?'Paste the command into Termux. Requires Termux, yt-dlp Nightly, 0xvd and FFmpeg. Version '+releaseVersion:'Termux, yt-dlp ve FFmpeg gerekir. Sürüm '+releaseVersion), 'footer help must display the current release version');
   assert.equal(await page.getAttribute('#footerInfo','aria-expanded'),'true');
   await page.click('#footerInfo');
   assert.equal(await page.locator('#footerHelp').isVisible(),false);
   const homeLayout=await page.evaluate(()=>({
    bodyTop:getComputedStyle(document.body).paddingTop,
    cardTop:getComputedStyle(document.querySelector('main>section.setup')).paddingTop,
    brandSize:getComputedStyle(document.querySelector('.footer-brand-copy h1')).fontSize,
    footerInfoWidth:document.getElementById('footerInfo').getBoundingClientRect().width,
    setupGap:getComputedStyle(document.querySelector('main>section.setup')).marginBottom,
    linksGap:getComputedStyle(document.querySelector('main>section.links-section')).marginBottom,
    commandGap:getComputedStyle(document.querySelector('main>section.command-section')).marginBottom,
    setupTopPadding:getComputedStyle(document.querySelector('main>section.setup')).paddingTop,
    setupBottomPadding:getComputedStyle(document.querySelector('main>section.setup')).paddingBottom,
    linksTopPadding:getComputedStyle(document.querySelector('main>section.links-section')).paddingTop,
    linksBottomPadding:getComputedStyle(document.querySelector('main>section.links-section')).paddingBottom,
    commandTopPadding:getComputedStyle(document.querySelector('main>section.command-section')).paddingTop,
    commandBottomPadding:getComputedStyle(document.querySelector('main>section.command-section')).paddingBottom,
    setupHeadingBottom:getComputedStyle(document.querySelector('.setup>.section-top:first-child')).marginBottom,
    secondHeadingTop:getComputedStyle(document.querySelector('.setup>.section-top.second')).marginTop,
    secondHeadingBottom:getComputedStyle(document.querySelector('.setup>.section-top.second')).marginBottom,
    linksHeadingBottom:getComputedStyle(document.querySelector('.links-section>.section-top')).marginBottom,
    commandHeadingBottom:getComputedStyle(document.querySelector('.command-section>.section-top')).marginBottom,
    hintTop:getComputedStyle(document.getElementById('modeHint')).marginTop,
    hintBottom:getComputedStyle(document.getElementById('modeHint')).marginBottom,
    hintFontSize:getComputedStyle(document.getElementById('modeHint')).fontSize,
    hintLineHeight:getComputedStyle(document.getElementById('modeHint')).lineHeight,
    actionTop:getComputedStyle(document.querySelector('.copy-action')).marginTop,
    footerGap:getComputedStyle(document.querySelector('.app-footer-header')).gap,
    footerMarginTop:getComputedStyle(document.querySelector('.app-footer-header')).marginTop
   }));
   assert.equal(homeLayout.bodyTop,'8px');
   assert.equal(homeLayout.cardTop,'8px');
   assert.equal(homeLayout.brandSize,'20px');
   assert.equal(homeLayout.footerInfoWidth,28);
   assert.equal(homeLayout.setupGap,'0px');
   assert.equal(homeLayout.linksGap,'0px');
   assert.equal(homeLayout.commandGap,'0px');
   assert.equal(homeLayout.setupTopPadding,'8px');
   assert.equal(homeLayout.setupBottomPadding,'5px');
   assert.equal(homeLayout.linksTopPadding,'5px');
   assert.equal(homeLayout.linksBottomPadding,'5px');
   assert.equal(homeLayout.commandTopPadding,'5px');
   assert.equal(homeLayout.commandBottomPadding,'5px');
   assert.equal(homeLayout.setupHeadingBottom,'10px');
   assert.equal(homeLayout.secondHeadingTop,'10px');
   assert.equal(homeLayout.secondHeadingBottom,'10px');
   assert.equal(homeLayout.linksHeadingBottom,'10px');
   assert.equal(homeLayout.commandHeadingBottom,'10px');
   assert.equal(homeLayout.hintTop,'4.5px');
   assert.equal(homeLayout.hintBottom,'4.5px');
   assert.equal(homeLayout.hintFontSize,'11px');
   assert.equal(homeLayout.hintLineHeight,'17.05px');
   assert.equal(homeLayout.actionTop,'0px');
   assert.equal(homeLayout.footerGap,'6px');
   assert.equal(homeLayout.footerMarginTop,'3px');
   const zoomPolicy=await page.evaluate(()=>({viewport:document.querySelector('meta[name="viewport"]')?.content||'',root:getComputedStyle(document.documentElement).touchAction,body:getComputedStyle(document.body).touchAction}));
   assert.match(zoomPolicy.viewport,/maximum-scale=1/);assert.match(zoomPolicy.viewport,/user-scalable=no/);
   assert.equal(zoomPolicy.root,'pan-x pan-y');assert.equal(zoomPolicy.body,'pan-x pan-y');
   const renderContext=await browser.newContext({viewport:{width:390,height:844}});
   const renderPage=await renderContext.newPage();await renderPage.goto(url);await renderPage.click('#notesBtn');
   const previewRenderWork=await renderPage.evaluate(async()=>{
    const editor=document.getElementById('notes'),preview=document.querySelector('.notes-preview-surface');
    let mutations=0;
    const observer=new MutationObserver(records=>mutations+=records.length);
    observer.observe(preview,{childList:true,subtree:true,characterData:true});
    notesView.enterEdit(0,0);editor.value='stories/typing.performance/123 V';
    editor.dispatchEvent(new Event('input',{bubbles:true}));
    await new Promise(resolve=>setTimeout(resolve,20));
    const whileEditing=mutations,previewText=preview.textContent||'',beforeRepeat=mutations;
    notesView.refreshNow();
    await new Promise(resolve=>setTimeout(resolve,20));
    observer.disconnect();
    return {whileEditing,afterRepeat:mutations-beforeRepeat,previewText};
   });
   assert.ok(previewRenderWork.whileEditing>0,'the visual preview stays synchronized while editing');
   assert.equal(previewRenderWork.afterRepeat,0,'repeated renders of unchanged text must not rebuild the preview DOM');
   assert.match(previewRenderWork.previewText,/typing[.]performance/);
   const targetedPreviewPatch=await renderPage.evaluate(async()=>{
    const editor=document.getElementById('notes'),preview=document.querySelector('.notes-preview-surface');
    notesView.enterEdit(0,0);
    editor.value='reel/targetone111\nstories/keeptwo/222\nreel/keepthree333';
    notesView.refreshNow();
    const before=Array.from(preview.querySelectorAll('.notes-preview-line'));
    let changedNodes=0;
    const observer=new MutationObserver(records=>{
     changedNodes+=records.reduce((total,record)=>total+record.addedNodes.length+record.removedNodes.length,0);
    });
    observer.observe(preview,{childList:true});
    // A one-character edit in the first row shifts every later source offset,
    // but the later preview rows should keep their DOM identity.
    editor.value='reel/targetone1110\nstories/keeptwo/222\nreel/keepthree333';
    notesView.refreshNow();
    await new Promise(resolve=>setTimeout(resolve,0));
    observer.disconnect();
    const after=Array.from(preview.querySelectorAll('.notes-preview-line'));
    const secondLink=after[1].querySelector('.notes-inline-link');
    secondLink.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));
    return {
     changedRowReplaced:after[0]!==before[0],
     unchangedRowsPreserved:after.length===before.length&&after[1]===before[1]&&after[2]===before[2],
     changedNodes,
     selectedText:editor.value.slice(editor.selectionStart,editor.selectionEnd),
     rowCount:after.length
    };
   });
   assert.equal(targetedPreviewPatch.rowCount,3,JSON.stringify(targetedPreviewPatch));
   assert.equal(targetedPreviewPatch.changedRowReplaced,true,'editing one source row must patch that preview row');
   assert.equal(targetedPreviewPatch.unchangedRowsPreserved,true,'unmodified rows must retain their DOM identity when earlier source offsets shift');
   assert.equal(targetedPreviewPatch.changedNodes,2,'a single-row edit must replace only the changed preview node');
   assert.equal(targetedPreviewPatch.selectedText,'stories/keeptwo/222','reused rows must refresh link source offsets after an earlier row grows');
   await renderContext.close();
   await page.click('#notesBtn');
   const notesTypography=await page.locator('#notes').evaluate(el=>({font:getComputedStyle(el).fontSize,line:getComputedStyle(el).lineHeight}));
   assert.deepEqual(notesTypography,{font:'15px',line:'18px'});
   const actionStyles=await page.evaluate(()=>{
    const notes=document.getElementById('notesBtn'),copy=document.getElementById('copy');
    const pseudo=el=>getComputedStyle(el,'::after');
    return {notesBorder:getComputedStyle(notes).borderTopWidth,copyBorder:getComputedStyle(copy).borderTopWidth,
     notesUnderline:pseudo(notes).backgroundColor,notesColor:getComputedStyle(notes).color,
     copyDisabledBackground:getComputedStyle(copy).backgroundColor,copyDisabledColor:getComputedStyle(copy).color,
     copyDisabledOpacity:getComputedStyle(copy).opacity,copyUnderline:pseudo(copy).backgroundColor,
     engineBorder:getComputedStyle(document.querySelector('.engine-group button')).borderTopColor,
     modeBorder:getComputedStyle(document.querySelector('.mode-grid button')).borderTopColor};
   });
   assert.equal(actionStyles.notesBorder,'0px');assert.equal(actionStyles.copyBorder,'0px');
   assert.equal(actionStyles.notesUnderline,actionStyles.notesColor);
   assert.equal(actionStyles.copyDisabledBackground,'rgb(0, 0, 0)');
   assert.equal(actionStyles.copyDisabledColor,'rgb(136, 136, 136)');
   assert.equal(actionStyles.copyDisabledOpacity,'1');
   assert.equal(actionStyles.copyUnderline,actionStyles.copyDisabledColor);
   assert.equal(actionStyles.engineBorder,'rgba(0, 0, 0, 0)');
   assert.equal(actionStyles.modeBorder,'rgba(0, 0, 0, 0)');
   assert.equal(await page.locator('#notesStatus').evaluate(el=>el.closest('.notes-heading-tools')!==null),true);
   assert.equal(await page.locator('#notesInfo').evaluate(el=>el.closest('.notes-heading-tools')!==null),true);
   assert.equal(await page.locator('.notes-status-row').count(),0);
   assert.equal(await page.locator('#notes').evaluate(el=>el===document.activeElement),false);
   assert.equal(await page.locator('#notesHelp').isVisible(),false);
   assert.equal(await page.getAttribute('#notesInfo','aria-expanded'),'false');
   const editorHeightBefore=await page.locator('#notes').evaluate(el=>el.clientHeight);
   await page.click('#notesInfo');
   assert.equal(await page.locator('#notesHelp').isVisible(),true);
   assert.equal(await page.getAttribute('#notesInfo','aria-expanded'),'true');
   assert.ok(await page.locator('#notes').evaluate(el=>el.clientHeight)<editorHeightBefore);
   await page.click('#notesInfo');
   assert.equal(await page.locator('#notesHelp').isVisible(),false);
   // Typing bursts coalesce synchronous state writes and visual overlay work.
   const perfContext=await browser.newContext({viewport:{width:390,height:844},timezoneId:'Europe/Istanbul'});
   const perfPage=await perfContext.newPage();
   await perfPage.clock.install({time:new Date('2026-10-29T12:00:00+03:00')});
   await perfPage.goto(url);
   await perfPage.fill('#links','https://www.instagram.com/reel/archive-base123/');await perfPage.clock.runFor(220);
   await perfPage.fill('#links','');await perfPage.clock.runFor(220);
   await perfPage.click('#notesBtn');
   await perfPage.evaluate(()=>{
    const originalSet=Storage.prototype.setItem;window.__perfWrites=0;window.__perfWriteStacks=[];
    Storage.prototype.setItem=function(key,value){
     if(key==='builder.draft'||key==='builder.draft.backup'){window.__perfWrites++;window.__perfWriteStacks.push(new Error().stack);}
     return originalSet.call(this,key,value);
    };
    const originalAnalysis=Builder.analyzeNotes,originalCount=Builder.countNoteLinks,originalGroups=Builder.noteSeparatorGroups,originalTags=Builder.noteVisualTags,originalCopyGroups=Builder.noteTaggedLinkGroups,originalClean=Builder.cleanManualNotes;
    window.__perfAnalysisCalls=0;window.__perfCountCalls=0;window.__perfGroupCalls=0;window.__perfTagCalls=0;window.__perfCopyGroupCalls=0;window.__perfCleanCalls=0;
    Builder.analyzeNotes=function(value){window.__perfAnalysisCalls++;return originalAnalysis(value);};
    Builder.countNoteLinks=function(value){window.__perfCountCalls++;return originalCount(value);};
    Builder.noteSeparatorGroups=function(value){window.__perfGroupCalls++;return originalGroups(value);};
    Builder.noteVisualTags=function(value){window.__perfTagCalls++;return originalTags(value);};
    Builder.noteTaggedLinkGroups=function(value,tags){window.__perfCopyGroupCalls++;return originalCopyGroups(value,tags);};
    Builder.cleanManualNotes=function(value){window.__perfCleanCalls++;return originalClean(value);};
    const editor=document.getElementById('notes');editor.focus();
    for(const char of 'stories/performance.user/123 V'){
     editor.setRangeText(char,editor.selectionStart,editor.selectionEnd,'end');
     editor.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:char}));
    }
   });
   await perfPage.clock.runFor(650); // Let the 420 ms overlay debounce and animation frame settle before the 700 ms archive timer.
   const notePerf=await perfPage.evaluate(()=>({writes:window.__perfWrites,analysis:window.__perfAnalysisCalls,count:window.__perfCountCalls,groups:window.__perfGroupCalls,tags:window.__perfTagCalls,copyGroups:window.__perfCopyGroupCalls,clean:window.__perfCleanCalls,status:document.getElementById('notesStatus').textContent,stacks:window.__perfWriteStacks}));
   assert.equal(notePerf.writes,2,JSON.stringify(notePerf));
   assert.equal(notePerf.analysis,1,JSON.stringify(notePerf));
   assert.equal(notePerf.count,1,JSON.stringify(notePerf));
   assert.equal(notePerf.groups,0,JSON.stringify(notePerf));
   assert.equal(notePerf.tags,0,JSON.stringify(notePerf));
   assert.equal(notePerf.copyGroups,0,JSON.stringify(notePerf));
   assert.equal(notePerf.clean,0,JSON.stringify(notePerf));
   assert.match(notePerf.status,/Kaydedildi|Saved/);
   await perfContext.close();
   // Keep the link-input save measurement separate from the delayed daily-notes archive.
   const linkPerfContext=await browser.newContext({viewport:{width:390,height:844},timezoneId:'Europe/Istanbul'});
   const linkPerfPage=await linkPerfContext.newPage();
   await linkPerfPage.clock.install({time:new Date('2026-10-29T12:00:00+03:00')});
   await linkPerfPage.goto(url);
   await linkPerfPage.fill('#links','https://www.instagram.com/reel/archive-base123/');await linkPerfPage.clock.runFor(220);
   await linkPerfPage.fill('#links','');await linkPerfPage.clock.runFor(220);
   await linkPerfPage.evaluate(()=>{
    const originalSet=Storage.prototype.setItem;window.__linkWrites=0;window.__linkWriteStacks=[];
    Storage.prototype.setItem=function(key,value){
     if(key==='builder.draft'||key==='builder.draft.backup'){window.__linkWrites++;window.__linkWriteStacks.push(new Error().stack);}
     return originalSet.call(this,key,value);
    };
    const editor=document.getElementById('links');editor.focus();
    for(const char of 'https://www.instagram.com/reel/performance123/'){
     editor.setRangeText(char,editor.selectionStart,editor.selectionEnd,'end');
     editor.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:char}));
    }
   });
   await linkPerfPage.clock.runFor(250);
   const linkPerf=await linkPerfPage.evaluate(()=>({writes:window.__linkWrites,stacks:window.__linkWriteStacks}));
   assert.equal(linkPerf.writes,2,JSON.stringify(linkPerf));
   await linkPerfContext.close();
   // Android WebView fallback: clipboard text may arrive as one insertText input
   // with no paste event and no insertFromPaste beforeinput notification.
   const longContext=await browser.newContext({viewport:{width:390,height:844},timezoneId:'Europe/Istanbul'});
   const longPage=await longContext.newPage();
   await longPage.clock.install({time:new Date('2026-10-29T12:00:00+03:00')});
   await longPage.goto(url);await longPage.click('#notesBtn');
   const longIds=[
    '4056526678857728912345678901234567890123456789012345',
    '5056526678857728912345678901234567890123456789012345',
    '6056526678857728912345678901234567890123456789012345'
   ];
   const longPaste=[
    'https://www.instagram.com/stories/long.user/'+longIds[0]+'?utm_source=clipboard V',
    'https://www.instagram.com/stories/long.user/'+longIds[1]+'?igsh=clipboard V',
    'https://www.instagram.com/stories/last.user/'+longIds[2]+'?utm_campaign=clipboard S'
   ].join('\n');
   await longPage.evaluate(({text,edition})=>{
    const editor=document.getElementById('notes');editor.focus();
    if(edition==='en') {
     // The English editor is intentionally paused at its current behavior;
     // retain its normal paste-event path while testing the shared layout.
     const data=new DataTransfer();data.setData('text/plain',text);
     editor.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}));
    } else {
     // Reproduce Android WebView's insertText fallback without paste/beforeinput.
     editor.setRangeText(text,editor.selectionStart,editor.selectionEnd,'end');
     editor.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:text}));
    }
   },{text:longPaste,edition});
   const normalizedImmediately=await longPage.inputValue('#notes');
   assert.doesNotMatch(normalizedImmediately,/https?:\/\/|utm_source|igsh=|utm_campaign/);
   assert.ok(longIds.every(id=>normalizedImmediately.includes(id)),normalizedImmediately);
   assert.equal( (normalizedImmediately.match(/\sV(?:\s|$)/g)||[]).length,2);
   assert.match(normalizedImmediately,/\sS(?:\s|$)/);
   assert.equal(await longPage.locator('#notes').evaluate(el=>el===document.activeElement),true);
   await longPage.clock.runFor(800);await longPage.locator('#notes').blur();
   const longLayout=await longPage.evaluate(()=>{
    const editor=document.getElementById('notes'),rect=editor.getBoundingClientRect(),style=getComputedStyle(editor);
    const preview=editor.parentElement.querySelector('.notes-preview-surface');
    const tagElements=[...preview.querySelectorAll('.notes-inline-tag.notes-tag-copy')];
    const tags=tagElements.map(el=>el.getBoundingClientRect().top);
    const tagOffsets=tagElements.map(el=>el.getBoundingClientRect().top-el.closest('.notes-preview-line').getBoundingClientRect().top);
    const dividers=[...preview.querySelectorAll('.notes-group-divider')].map(el=>el.getBoundingClientRect().top);
    return {wordBreak:style.wordBreak,overflowWrap:style.overflowWrap,lineHeight:parseFloat(style.lineHeight),
      paddingTop:parseFloat(style.paddingTop),editorTop:rect.top,tags,tagOffsets,dividers,
      copyGroups:[...preview.querySelectorAll('.notes-group-count')].map(el=>el.textContent)};
   });
   assert.equal(longLayout.wordBreak,'normal',JSON.stringify(longLayout));
   assert.equal(longLayout.overflowWrap,'anywhere',JSON.stringify(longLayout));
    assert.equal(longLayout.tags.length,2,JSON.stringify(longLayout));
   assert.deepEqual(longLayout.copyGroups,['2','1']);
   assert.ok(longLayout.tagOffsets.every(offset=>offset>=0&&offset<=3),JSON.stringify(longLayout));
   assert.equal(longLayout.dividers.length,2,JSON.stringify(longLayout));
    assert.ok(longLayout.dividers[0]>longLayout.tags[0],JSON.stringify(longLayout));
    assert.ok(longLayout.dividers[1]>longLayout.tags[1],JSON.stringify(longLayout));
   await longContext.close();
   const paste='https://instagram.com/stories/user.a/1?utm_source=x V\nreel/B S\nstories/user.c/3 V\nreel/D V1s';
   await page.evaluate(text=>{
    const data=new DataTransfer();data.setData('text/plain',text);
    document.getElementById('notes').dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}));
   },paste);
   const immediatelyPasted=await page.inputValue('#notes');
   assert.equal(immediatelyPasted,'reel/B S\n\nreel/D V1s\n\nstories/user.a/1 V\nstories/user.c/3 V\n');
   await page.clock.runFor(800);
   const shown=await page.inputValue('#notes');
    assert.equal(shown,'reel/B S\n\nreel/D V1s\n\nstories/user.a/1 V\nstories/user.c/3 V\n');
   assert.equal(await page.locator('.notes-group-divider').count(),3);
    assert.deepEqual(await page.locator('.notes-group-count').allTextContents(),['1','2']);
    assert.equal(await page.locator('.notes-section-wall').count(),1);
    assert.equal(await page.locator('.notes-section-wall .notes-group-count').count(),0);
    const wallStyle=await page.locator('.notes-section-wall').evaluate(el=>({
     backgroundImage:getComputedStyle(el).backgroundImage,
     backgroundSize:getComputedStyle(el).backgroundSize,
     backgroundRepeat:getComputedStyle(el).backgroundRepeat
    }));
    assert.match(wallStyle.backgroundImage,/repeating-linear-gradient/);
    assert.equal(wallStyle.backgroundRepeat,'repeat-x');
    assert.match(wallStyle.backgroundSize,/px 2px$/);
    const taggedDivider=page.locator('.notes-group-divider:not(.notes-section-wall)').first();
    const taggedStyle=await taggedDivider.evaluate(el=>({
     backgroundImage:getComputedStyle(el).backgroundImage,
     backgroundSize:getComputedStyle(el).backgroundSize,
     backgroundRepeat:getComputedStyle(el).backgroundRepeat,
     height:el.getBoundingClientRect().height
    }));
    assert.match(taggedStyle.backgroundImage,/radial-gradient/);
    assert.equal(taggedStyle.backgroundSize,'7px 3px');
    assert.equal(taggedStyle.backgroundRepeat,'repeat-x');
    assert.equal(taggedStyle.height,18);
    assert.equal(await page.locator('.notes-tag-group-gap').count(),0);
   assert.equal(await page.locator('.notes-section-wall.notes-tag-group-gap').count(),0);
   const groupGapStyle=await page.locator('.notes-group-divider:not(.notes-section-wall)').first().evaluate(el=>({
    dividerHeight:el.getBoundingClientRect().height,
    lineHeight:getComputedStyle(document.getElementById('notes')).lineHeight,
    emptyRow:document.getElementById('notes').value.split('\n').some((line,index,all)=>!line.trim()&&index>0&&index<all.length-1)
   }));
   assert.deepEqual(groupGapStyle,{dividerHeight:18,lineHeight:'18px',emptyRow:true});
   const groupDividerAlignment=await page.evaluate(()=>{
    const divider=document.querySelector('.notes-group-divider:not(.notes-section-wall)');
    const previous=divider.previousElementSibling,next=divider.nextElementSibling;
    const actual=divider.getBoundingClientRect(),before=previous.getBoundingClientRect(),after=next.getBoundingClientRect();
    return {top:actual.top,bottom:actual.bottom,previousBottom:before.bottom,nextTop:after.top};
   });
   assert.ok(groupDividerAlignment.top>=groupDividerAlignment.previousBottom-1 && groupDividerAlignment.bottom<=groupDividerAlignment.nextTop+1,JSON.stringify(groupDividerAlignment));
   assert.equal(await taggedDivider.locator('svg').count(),0,'Measure dividers must not create SVG nodes');
    const taggedDividerStyle=await taggedDivider.evaluate(el=>({background:getComputedStyle(el).backgroundImage,repeat:getComputedStyle(el).backgroundRepeat,size:getComputedStyle(el).backgroundSize}));
    assert.match(taggedDividerStyle.background,/radial-gradient/);
    assert.equal(taggedDividerStyle.repeat,'repeat-x');
    assert.equal(taggedDividerStyle.size,'7px 3px');
   assert.equal(await page.locator('.notes-section-wall-row').count(),0);
   const wallHeight=await page.locator('.notes-section-wall').evaluate(el=>({height:el.clientHeight,line:parseFloat(getComputedStyle(document.getElementById('notes')).lineHeight),animation:getComputedStyle(el).animationName,weight:parseInt(getComputedStyle(el).fontWeight,10)}));
   assert.ok(Math.abs(wallHeight.height-wallHeight.line)<=1 && wallHeight.animation==='none' && wallHeight.weight>=700,JSON.stringify(wallHeight));
   const wallAlignment=await page.evaluate(()=>{
    const wall=document.querySelector('.notes-section-wall'),previous=wall.previousElementSibling,next=wall.nextElementSibling;
    const actual=wall.getBoundingClientRect(),before=previous.getBoundingClientRect(),after=next.getBoundingClientRect();
    return {top:actual.top,bottom:actual.bottom,previousBottom:before.bottom,nextTop:after.top};
   });
   assert.ok(wallAlignment.top>=wallAlignment.previousBottom-1 && wallAlignment.bottom<=wallAlignment.nextTop+1,JSON.stringify(wallAlignment));
   await page.locator('#notes').blur();
   const taggedCopies=page.locator('.notes-tag-copy[aria-label="'+(edition==='en'?'Copy V group (2 links)':'V grubundaki 2 bağlantıyı kopyala')+'"]');
   assert.equal(await taggedCopies.count(),1,'one visible tag chip represents the complete V group');
   const taggedCopy=taggedCopies.first();
   await taggedCopy.waitFor({state:'visible'});
   assert.equal(await taggedCopy.evaluate(el=>el.tagName),'BUTTON');
   assert.equal((await taggedCopy.textContent()).trim(),'V');
   assert.equal(await taggedCopy.locator('svg').count(),0);
   assert.equal(await taggedCopy.evaluate(el=>el.getBoundingClientRect().height),18);
   assert.equal(await taggedCopy.evaluate(el=>getComputedStyle(el).pointerEvents),'auto');
   assert.equal(await taggedCopy.evaluate(el=>el.closest('.notes-preview-surface').getAttribute('aria-hidden')),null);
   await page.locator('#notes').evaluate(el=>el.setSelectionRange(2,7));
   const selectionBeforeCopy=await page.locator('#notes').evaluate(el=>[el.selectionStart,el.selectionEnd]);
   await taggedCopy.click();
   assert.equal(await page.locator('#notes').evaluate(el=>el===document.activeElement),false,'copying a tag must not enter edit mode');
   assert.equal(await page.locator('#notes').evaluate(el=>el.parentElement.classList.contains('is-preview')),true);
   assert.deepEqual(await page.locator('#notes').evaluate(el=>[el.selectionStart,el.selectionEnd]),selectionBeforeCopy);
   const copiedGroup=await page.evaluate(()=>navigator.clipboard.readText());
   assert.deepEqual(copiedGroup.split('\n'),[
    'user.a/1',
    'user.c/3'
   ]);
   if(edition==='en') assert.match(await page.textContent('#notesStatus'),/Copied V group · 2 links/);
   else assert.match(await page.textContent('#notesStatus'),/grubu kopyalandı · 2 bağlantı/);
   assert.equal(await page.locator('#notes').evaluate(el=>el.classList.contains('notes-tag-group-spacing')),false);
   assert.equal(await page.locator('#notes').evaluate(el=>getComputedStyle(el).lineHeight),'18px');
   await page.focus('#notes');await page.keyboard.press('ControlOrMeta+A');await page.keyboard.press('ControlOrMeta+C');
   const copied=await page.evaluate(()=>navigator.clipboard.readText());assert.equal(copied,shown);assert.doesNotMatch(copied,/- -/);
   const log=async()=> (await readStoredState(page)).notesDailyHistory.find(x=>x.date==='2026-10-29').notes;
   assert.equal((await log()).split('\n').length,4);assert.doesNotMatch(await log(),/utm_source|- -/);
   await page.fill('#notes','stories/user.a/1 V7 (özel etiket)\nreel/New S');
   await page.clock.runFor(800);await page.click('#notesClose');
   let merged=await log();assert.match(merged,/user.a\/1 V7/);assert.doesNotMatch(merged,/özel etiket/);assert.match(merged,/reel\/B S/);assert.match(merged,/reel\/New S/);
   assert.equal((merged.match(/user.a\/1/g)||[]).length,1);
   assert.equal((await readStoredState(page)).notesDailyHistory.length,1);
   await page.click('#notesBtn');
   await page.fill('#notes','stories/user.a/1 V\nwww.instagram.com/stories/domain.user/42?utm_source=x S\nstories/query.user/43?igsh=x V1s');
   await page.clock.runFor(800);
   await page.fill('#notes','stories/user.a/1 V7');
   await page.clock.runFor(800);await page.click('#notesClose');
   merged=await log();assert.match(merged,/domain.user\/42 S/);assert.match(merged,/query.user\/43 V1s/);
   assert.doesNotMatch(merged,/utm_source|igsh|www\.instagram/);
   const failure=await page.evaluate(()=>{
    window.restoreNotesStorage=Storage.prototype.setItem;
    Storage.prototype.setItem=function(){throw Error('notes archive save failure');};
    document.getElementById('notes').value='stories/retry.user/8 V';saveNotes();
    return window.prepareExit();
   });
   assert.equal(failure,false);assert.equal(await log(),merged);
   assert.match(await page.inputValue('#notes'),/retry.user/);
   await page.evaluate(()=>{Storage.prototype.setItem=window.restoreNotesStorage;saveNotes();window.prepareExit();});
   merged=await log();assert.match(merged,/retry.user/);
   const revision=(await readStoredState(page)).storageRevision;
   await page.clock.runFor(600001);assert.equal((await readStoredState(page)).storageRevision,revision);
   await page.fill('#links','https://instagram.com/reel/commandOnly');await page.click('#copy');
   assert.equal(await log(),merged);assert.doesNotMatch(await log(),/commandOnly/);
   await page.click('#notesBtn');await page.click('#notesClear');await page.click('#confirmAccept');
   assert.equal(await page.inputValue('#notes'),'');assert.equal(await log(),merged);
   await page.click('#notesClose');await page.reload();assert.equal(await log(),merged);
   // Simulate durable drafts left by a killed process before the debounce fired.
   const savedDraftFixture=await readStoredState(page);
   savedDraftFixture.notes='stories/late.user/9 S';savedDraftFixture.notesStories='stories/late.user/9 S';savedDraftFixture.notesReels='';savedDraftFixture.activeNotesTab='stories';savedDraftFixture.notesDraftDate='2026-10-28';
   await page.evaluate(saved=>{
    const raw=JSON.stringify(saved);localStorage.removeItem('builder.draft');localStorage.removeItem('builder.draft.backup');
    localStorage.setItem('builder.state',raw);localStorage.setItem('builder.state.backup',raw);
   },savedDraftFixture);
   // A new document reads the persisted draft; the old document cannot run a pagehide flush.
   const recovered=await context.newPage();await recovered.clock.install({time:new Date('2026-10-29T12:10:00+03:00')});
   await recovered.goto(url);
   const recoveredLogs=(await readStoredState(recovered)).notesDailyHistory;
   assert.match(recoveredLogs.find(r=>r.date==='2026-10-28').notes,/late.user\/9 S/);
   assert.match(recoveredLogs.find(r=>r.date==='2026-10-29').notes,/late.user\/9 S/);
   assert.equal(recoveredLogs.filter(r=>r.date==='2026-10-29').length,1);
   assert.equal((await readStoredState(recovered)).history.length,1);
   await recovered.close();
   // Keep responsive layout checks off the fake-clock page used for midnight recovery.
   // The normal-flow preview reflows through CSS; resizing must not rebuild its DOM.
   const layoutContext=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce',timezoneId:'Europe/Istanbul'});
   const layoutPage=await layoutContext.newPage();await layoutPage.goto(url);await layoutPage.click('#notesBtn');
   const rows=Array.from({length:90},(_,i)=>'stories/long_username_'+i+'/'+(100000+i)+' '+(i<30?'V':i<60?'V1s':'S')).join('\n');
   await layoutPage.fill('#notes',rows);await layoutPage.locator('#notes').blur();
   await layoutPage.locator('.notes-group-divider').nth(2).waitFor({state:'attached',timeout:5000});
   const preservedScroll=await layoutPage.evaluate(async()=>{
    const editor=document.getElementById('notes'),preview=document.querySelector('.notes-preview-surface');
    preview.scrollTop=160;
    const before=preview.scrollTop;
    notesView.enterEdit(0,0);
    editor.value+='\nstories/scroll.restore/999999999 V';
    editor.dispatchEvent(new Event('input',{bubbles:true}));
    await new Promise(resolve=>setTimeout(resolve,20));
    editor.blur();
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    return {before,after:preview.scrollTop,maxScroll:Math.max(0,preview.scrollHeight-preview.clientHeight)};
   });
   assert.equal(preservedScroll.before,160);
   assert.equal(preservedScroll.after,Math.min(preservedScroll.before,preservedScroll.maxScroll),
    'editing and re-rendering Link Notes must preserve the scroll offset unless compacted rows reduce the maximum scroll range: '+JSON.stringify(preservedScroll));
   const editorScrollSync=await layoutPage.evaluate(async()=>{
    const editor=document.getElementById('notes'),preview=document.querySelector('.notes-preview-surface');
    notesView.enterEdit(0,0);
    await new Promise(resolve=>requestAnimationFrame(resolve));
    editor.dispatchEvent(new WheelEvent('wheel',{deltaY:120,bubbles:true}));
    editor.scrollTop=220;
    editor.dispatchEvent(new Event('scroll'));
    editor.blur();
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    return {editor:220,preview:preview.scrollTop};
   });
   assert.deepEqual(editorScrollSync,{editor:220,preview:220},'textarea scrolling must carry through when returning to the visual preview');
   await layoutPage.evaluate(()=>{
    const preview=document.querySelector('.notes-preview-surface');
    window.__notesResizeMutations=0;
    window.__notesResizeObserver=new MutationObserver(records=>window.__notesResizeMutations+=records.filter(record=>record.type==='childList'||record.type==='characterData').length);
    window.__notesResizeObserver.observe(preview,{childList:true,subtree:true,characterData:true});
    window.__notesResizeRows=Array.from(preview.querySelectorAll('.notes-preview-line'));
   });
   for(const width of [320,390,650]) {
    await layoutPage.setViewportSize({width,height:844});
    assert.equal(await layoutPage.locator('.notes-group-divider').count(),3);
    const dimensions=await layoutPage.evaluate(()=>Array.from(document.querySelectorAll('.notes-group-divider'),node=>({height:node.clientHeight,line:parseFloat(getComputedStyle(node).lineHeight),overflow:getComputedStyle(node).overflow,select:getComputedStyle(node).userSelect})));
    assert.ok(dimensions.every(r=>Math.abs(r.height-r.line)<=1 && r.overflow==='visible' && r.select==='none'),JSON.stringify({edition,width,dimensions}));
    const responsiveRows=await layoutPage.evaluate(()=>Array.from(document.querySelectorAll('.notes-preview-line'),row=>row.querySelectorAll('.notes-inline-link').length));
    assert.ok(responsiveRows.every(count=>count<=2),'at most two links per preview row at '+width+'px: '+JSON.stringify(responsiveRows));
    const previewScroll=await layoutPage.locator('.notes-preview-surface').evaluate(surface=>{surface.scrollTop=160;return {scrollTop:surface.scrollTop,overflow:getComputedStyle(surface).overflowY};});
    assert.equal(previewScroll.scrollTop,160,JSON.stringify(previewScroll));
    assert.equal(previewScroll.overflow,'auto',JSON.stringify(previewScroll));
    const scrollbars=await layoutPage.evaluate(()=>{
     const preview=document.querySelector('.notes-preview-surface'),editor=document.getElementById('notes');
     return [preview,editor].map(element=>({
      standard:getComputedStyle(element).scrollbarWidth,
      webkitDisplay:getComputedStyle(element,'::-webkit-scrollbar').display,
      webkitWidth:getComputedStyle(element,'::-webkit-scrollbar').width
     }));
    });
    assert.deepEqual(scrollbars,[
     {standard:'thin',webkitDisplay:'block',webkitWidth:'6px'},
     {standard:'thin',webkitDisplay:'block',webkitWidth:'6px'}
    ],'Link Notes preview and editor scrollbars must override the app-wide hidden-scrollbar rule');
    assert.equal(await layoutPage.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    await layoutPage.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   }
   const resizeDomState=await layoutPage.evaluate(()=>{
    window.__notesResizeObserver.disconnect();
    const current=Array.from(document.querySelectorAll('.notes-preview-line'));
    return {mutations:window.__notesResizeMutations,
      sameRows:current.length===window.__notesResizeRows.length&&current.every((row,index)=>row===window.__notesResizeRows[index])};
   });
   assert.deepEqual(resizeDomState,{mutations:0,sameRows:true},'responsive resizing must preserve the preview DOM structure');
   const previewBenchmark=await layoutPage.evaluate(()=>{
    const editor=document.getElementById('notes'),field=editor.closest('.notes-field'),dialog=editor.closest('dialog'),samples=[];
    if(!dialog.open)dialog.showModal();
    editor.blur();field.classList.remove('is-preview');field.classList.add('is-editing');
    for(const count of [90,450,1200]) {
     const timings=[];let rendered=0;
     for(let attempt=0;attempt<4;attempt++) {
      const value=Array.from({length:count},(_,index)=>'stories/perf_user_'+index+'_run'+attempt+'/'+(100000+index)+' V').join('\n');
      editor.value=value;
      const start=performance.now();notesView.refreshNow();
      const elapsed=Number((performance.now()-start).toFixed(2));
      rendered=document.querySelectorAll('.notes-inline-link').length;
      if(attempt>0)timings.push(elapsed);
     }
     const sorted=timings.slice().sort((a,b)=>a-b);
     samples.push({links:count,milliseconds:sorted[1],samples:timings,rendered,dialogOpen:dialog.open,fieldClass:field.className});
    }
    return samples;
   });
   assert.ok(previewBenchmark.every(sample=>sample.rendered===sample.links),JSON.stringify(previewBenchmark));
   console.log('Link Notes edit-mode preview benchmark '+edition+': '+previewBenchmark.map(sample=>sample.links+' links='+sample.milliseconds+'ms [ '+sample.samples.join('/')+' ]').join(', '));
   if(edition==='tr') {
    const baselineRenderer=fs.readFileSync(path.join(root,'tests/fixtures/notes-ui-full-rebuild-baseline.js'),'utf8');
    const referencePage=await layoutContext.newPage();
    await referencePage.route('**/notes-ui.js',route=>route.fulfill({status:200,contentType:'application/javascript',body:baselineRenderer}));
    await referencePage.goto(url);await referencePage.click('#notesBtn');
    const benchmarkSingleRowEdit=page=>page.evaluate(()=>{
     const editor=document.getElementById('notes'),preview=document.querySelector('.notes-preview-surface');
     const field=editor.closest('.notes-field'),dialog=editor.closest('dialog'),lines=[];
     if(!dialog.open)dialog.showModal();
     editor.blur();field.classList.remove('is-preview');field.classList.add('is-editing');
     for(let index=0;index<1200;index++)
      lines.push(index%2===0?'reel/reelbench'+index+'123456':'stories/storybench'+index+'/123456');
     editor.value=lines.join('\n');notesView.refreshNow();
     const samples=[],preserved=[];
     for(let attempt=0;attempt<4;attempt++) {
      const suffix=attempt%2===0?'123457':'123456';
      lines[600]='reel/reelbench600'+suffix;
      editor.value=lines.join('\n');
      const before=Array.from(preview.querySelectorAll('.notes-preview-line'));
      const start=performance.now();notesView.refreshNow();
      const elapsed=Number((performance.now()-start).toFixed(2));
      const after=Array.from(preview.querySelectorAll('.notes-preview-line'));
      const retained=before.reduce((count,node,index)=>count+(node===after[index]?1:0),0);
      if(attempt>0){samples.push(elapsed);preserved.push(retained);}
     }
     const sorted=samples.slice().sort((a,b)=>a-b);
     return {links:preview.querySelectorAll('.notes-inline-link').length,rows:preview.querySelectorAll('.notes-preview-line').length,
      median:sorted[1],samples,preservedRows:preserved};
    });
    const incremental=await benchmarkSingleRowEdit(layoutPage);
    const fullRebuild=await benchmarkSingleRowEdit(referencePage);
    assert.equal(incremental.links,1200,JSON.stringify(incremental));
    assert.equal(incremental.rows,1200,JSON.stringify(incremental));
    assert.deepEqual(incremental.preservedRows,[1199,1199,1199],JSON.stringify(incremental));
    assert.deepEqual(fullRebuild.preservedRows,[0,0,0],JSON.stringify(fullRebuild));
    console.log('Link Notes single-row edit comparison (1200 rows, median of 3 after warm-up): incremental '+incremental.median+'ms ['+incremental.samples.join('/')+'] with '+incremental.preservedRows[0]+' rows retained; full rebuild '+fullRebuild.median+'ms ['+fullRebuild.samples.join('/')+'] with 0 rows retained.');
    await referencePage.close();
   }
   await layoutContext.close();
   // Capture a normal active tab; the fake clock above is only for archive timing tests.
   const visual=await context.newPage();await visual.goto(url);
   assert.equal(await visual.locator('#links').getAttribute('placeholder'),edition==='en'?'Paste your links here…\nFull URL or stories/... / reel/... · Joined Instagram links are separated automatically.\n\nstories/username/123/\nreel/ABC/':'Bağlantılarını buraya yapıştır…· Yapışık bağlantılar otomatik ayrılır.\n\nkullanıcıadı/…123\nreel/…');
   await visual.click('#notesBtn');
   assert.equal(await visual.locator('#notes').getAttribute('placeholder'),edition==='en'?'username/...123\nFormat: Full Video / Video Only / Audio Only / Clip Only / Single Frame / Clip and Frame\nSpecial request: …':'kullanıcıadı/...123\nreel/...');
   await visual.fill('#notes',paste);await visual.locator('#notes').blur();
   await visual.waitForFunction(()=>document.querySelectorAll('.notes-group-divider').length===3);
   await visual.waitForFunction(()=>document.querySelectorAll('.notes-section-wall').length===1);
   assert.equal(await visual.locator('.notes-measure-mirror,.notes-preview-measure-mirror').count(),0,'preview uses no measurement mirrors');
   fs.mkdirSync(path.join(root,'test-results'),{recursive:true});
   await visual.screenshot({path:path.join(root,'test-results/notes-114-'+edition+'.png')});
   const dividerStyles=await visual.locator('.notes-group-divider').evaluateAll(nodes=>nodes.map(node=>{
     const style=getComputedStyle(node),color=node.classList.contains('notes-section-wall')?getComputedStyle(node,'::before').backgroundColor:style.color,channels=color.match(/\d+/g).map(Number);
    return {height:node.getBoundingClientRect().height,line:parseFloat(style.lineHeight),
      weight:parseInt(style.fontWeight,10),animation:style.animationName,minChannel:Math.min(...channels)};
   }));
   assert.ok(dividerStyles.every(item=>Math.abs(item.height-item.line)<=1 && item.weight>=700 &&
     item.animation==='none' && item.minChannel>=140),JSON.stringify(dividerStyles));
   if(edition==='tr') {
    await visual.emulateMedia({reducedMotion:'no-preference'});
    const wallBefore=await visual.locator('.notes-section-wall').boundingBox();
    await visual.waitForTimeout(2100);
    const wallAfter=await visual.locator('.notes-section-wall').boundingBox();
    assert.ok(Math.abs(wallAfter.y-wallBefore.y)<=0.5,JSON.stringify({wallBefore,wallAfter}));
   }
   await visual.fill('#notes','reel/single V');
   assert.equal(await visual.locator('.notes-measure-mirror,.notes-preview-measure-mirror').count(),0,'single-route preview uses no measurement mirror');
   await visual.waitForFunction(()=>document.querySelectorAll('.notes-group-divider').length===1 &&
     document.querySelectorAll('.notes-tag-group-gap').length===0);
   assert.equal(await visual.inputValue('#notes'),'reel/single V\n');
   assert.equal(await visual.locator('#notes').evaluate(el=>el.classList.contains('notes-tag-group-spacing')),false);
   assert.equal(await visual.locator('#notes').evaluate(el=>getComputedStyle(el).lineHeight),'18px');
   await visual.fill('#notes','reel/first V\nreel/second S');
   assert.equal(await visual.locator('.notes-measure-mirror,.notes-preview-measure-mirror').count(),0,'subsequent previews use no measurement mirrors');
   await visual.locator('#notes').blur();
   await visual.waitForFunction(()=>document.querySelectorAll('.notes-group-divider').length===2 &&
     document.querySelectorAll('.notes-tag-group-gap').length===0 &&
     !document.getElementById('notes').classList.contains('notes-tag-group-spacing') &&
     document.getElementById('notes').value==='reel/first V\n\nreel/second S\n');
   assert.equal(await visual.inputValue('#notes'),'reel/first V\n\nreel/second S\n');
   assert.equal(await visual.locator('#notes').evaluate(el=>getComputedStyle(el).lineHeight),'18px');
   const previewPointerValue=await visual.inputValue('#notes');
   await visual.evaluate(()=>{
    const editor=document.getElementById('notes'),rect=editor.getBoundingClientRect();
    editor.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:76,clientX:rect.left+12,clientY:rect.bottom+90}));
    editor.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:76,clientX:rect.left+12,clientY:rect.bottom+90}));
   });
   assert.equal(await visual.locator('.notes-pointer-measure-mirror').count(),0,'preview pointerup must not create the raw-text pointer mirror');
   assert.equal(await visual.inputValue('#notes'),previewPointerValue,'preview pointerup must not append blank lines');
   await visual.locator('#notes').evaluate(el=>el.closest('.notes-field').classList.add('is-editing'));
   for(const pointerId of [77,78]) {
    await visual.evaluate(pointerId=>{
     const editor=document.getElementById('notes'),rect=editor.getBoundingClientRect();
     editor.setRangeText('',editor.value.length,editor.value.length,'end');
     editor.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId,clientX:rect.left+12,clientY:rect.bottom+90}));
     editor.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId,clientX:rect.left+12,clientY:rect.bottom+90}));
    },pointerId);
    assert.equal(await visual.locator('.notes-pointer-measure-mirror').count(),1,'pointer measurement mirror is reused');
   }
   await visual.locator('#notes').evaluate(el=>{el.closest('.notes-field').classList.remove('is-editing');el.closest('.notes-field').classList.add('is-preview');});
   if(edition==='tr') {
   await visual.fill('#notes','reel/transitionReel1 V');
   await visual.waitForFunction(()=>document.querySelectorAll('.notes-tag-copy').length===1);
   await visual.locator('#notesTabStories').click();
   await visual.waitForFunction(()=>document.getElementById('notesTabs').dataset.active==='stories');
   await visual.fill('#notes','stories/transition.story/2 S');
   await visual.waitForFunction(()=>document.querySelectorAll('.notes-tag-copy').length===1);
   const switched=await visual.evaluate(()=>{
    const editor=document.getElementById('notes');
    state.notesReels='reel/transitionReel1 V';
    state.notesStories='stories/transition.story/2 S';
    state.activeNotesTab='stories';editor.value=state.notesStories;
    renderNotesTabs();renderNotesCount(true);notesView.refreshNow();
    switchNotesTab('reels');
    return {activeTab:state.activeNotesTab,content:editor.value,
      copyLabels:Array.from(document.querySelectorAll('.notes-tag-copy'),button=>button.getAttribute('aria-label'))};
   });
   assert.equal(switched.activeTab,'reels');
   assert.equal(switched.content,'reel/transitionReel1 V\n');
   assert.deepEqual(switched.copyLabels,['V grubundaki 1 bağlantıyı kopyala']);
   }
   if(edition==='tr') {
    await visual.locator('#notesTabStories').click();
    await visual.waitForFunction(()=>document.getElementById('notesTabs').dataset.active==='stories');
    await visual.waitForFunction(()=>{
     const buttons=Array.from(document.querySelectorAll('#notesTabs button'));
     return buttons.length===2 && buttons.every(button=>{
      const selected=button.getAttribute('aria-selected')==='true';
      return getComputedStyle(button,'::after').backgroundColor===(selected?'rgb(242, 242, 242)':'rgb(136, 136, 136)');
     });
    });
    const tabDesign=await visual.evaluate(()=>{
     const bar=document.getElementById('notesTabs'),buttons=Array.from(bar.querySelectorAll('button'));
     const before=getComputedStyle(bar,'::before');
     return {border:getComputedStyle(bar).borderTopWidth,background:getComputedStyle(bar).backgroundColor,
      before:before.content,lines:buttons.map(button=>{const line=getComputedStyle(button,'::after');return {
       width:line.width,height:line.height,bottom:line.bottom,radius:line.borderRadius,color:line.backgroundColor,selected:button.getAttribute('aria-selected')==='true'
      };})};
    });
    assert.equal(tabDesign.border,'0px');
    assert.equal(tabDesign.background,'rgba(0, 0, 0, 0)');
    assert.equal(tabDesign.before,'none');
    assert.deepEqual(tabDesign.lines.map(line=>[line.width,line.height,line.bottom,line.radius]),[
     ['31px','3px','11px','999px'],['31px','3px','11px','999px']
    ]);
    assert.equal(tabDesign.lines.filter(line=>line.selected).length,1);
    assert.deepEqual(tabDesign.lines.map(line=>line.color),tabDesign.lines.map(line=>line.selected?'rgb(242, 242, 242)':'rgb(136, 136, 136)'));
    await visual.fill('#notes','stories/first.story/4017147113884118209 V+S\n\nstories/second.story/4017147113884118210 SClip\n\nstories/third.story/3 A');
    await visual.locator('#notes').blur();
    assert.equal(await visual.inputValue('#notes'),
     'stories/first.story/4017147113884118209 V+S\n\nstories/second.story/4017147113884118210 SClip\n\nstories/third.story/3 A\n');
    await visual.locator('#notesTabReels').click();
    await visual.waitForFunction(()=>document.getElementById('notesTabs').dataset.active==='reels');
    await visual.waitForFunction(()=>{
     const buttons=Array.from(document.querySelectorAll('#notesTabs button'));
     return buttons.length===2 && buttons.every(button=>{
      const selected=button.getAttribute('aria-selected')==='true';
      return getComputedStyle(button,'::after').backgroundColor===(selected?'rgb(242, 242, 242)':'rgb(136, 136, 136)');
     });
    });
    const activeLines=await visual.locator('#notesTabs button').evaluateAll(nodes=>nodes.map(node=>getComputedStyle(node,'::after').backgroundColor));
    assert.deepEqual(activeLines,['rgb(136, 136, 136)','rgb(242, 242, 242)']);
    await visual.fill('#notes','reel/first V+S\n\nreel/second SClip\n\nreel/third A');
    await visual.locator('#notes').blur();
    assert.equal(await visual.inputValue('#notes'),
     'reel/first V+S\n\nreel/second SClip\n\nreel/third A\n');
   }
   // Only compact A/S/V labels immediately after valid Instagram links get white pills.
   const tagged='reel/LabelS SX1\nreel/Clip SClip\nstories/label.v/1 V\nstories/label.a/2 A12\nstories/label.plus/4 V+S\nstories/label.long/5 VS2s\nstories/reversed/6\nA\nSerbest açıklama A';
   // Reject arbitrary suffixes as visual format pills; keep only the agreed A/S/V forms.
   const invalidTagged='reel/invalid.x X\nreel/invalid.test TEST\nreel/invalid.ab AB\nreel/invalid.sxx SXX\nreel/invalid.axx AXX';
   const invalidRanges=await visual.evaluate(value=>Builder.noteVisualTags(value),invalidTagged);
   assert.deepEqual(invalidRanges,[]);
   const normalizedTagged=await visual.evaluate(value=>Builder.spaceNoteGroups(Builder.cleanManualNotes(value)),tagged);
   await visual.fill('#notes',tagged);
   await visual.locator('#notes').blur(); // Switch to preview mode before asserting rendered tag visibility.
   await visual.waitForFunction(()=>document.querySelectorAll('.notes-inline-tag').length===3);
   assert.deepEqual((await visual.locator('.notes-inline-tag').allTextContents()).sort(),['A12','SX1','V']);
   assert.equal(await visual.inputValue('#notes'),normalizedTagged);
   assert.equal(await visual.locator('.notes-inline-tag').first().evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(255, 255, 255)');
   assert.equal(await visual.locator('.notes-inline-tag').first().evaluate(el=>getComputedStyle(el).color),'rgb(0, 0, 0)');
   const badgeMetrics=await visual.locator('.notes-inline-tag:visible').first().evaluate(el=>({width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height,fontSize:getComputedStyle(el).fontSize}));
   assert.deepEqual(badgeMetrics,{width:18,height:18,fontSize:'15px'});
   // Grouped tags move to the visual end of their group while their source remains editable.
    const movedTagFixture='reel/firstTag V\nreel/secondTag V';
    await visual.fill('#notes',movedTagFixture);await visual.locator('#notes').blur();
    await visual.waitForFunction(()=>document.querySelectorAll('.notes-inline-tag.notes-tag-copy').length===1 &&
      document.querySelectorAll('.notes-inline-link').length===2);
    const movedTagState=await visual.evaluate(()=>{
     const chips=Array.from(document.querySelectorAll('.notes-inline-tag.notes-tag-copy'),el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top};});
     const links=Array.from(document.querySelectorAll('.notes-inline-link'),el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top};});
      return {value:document.getElementById('notes').value,chips,links,hits:document.querySelectorAll('.notes-inline-tag-caret-hit').length,totalTags:document.querySelectorAll('.notes-inline-tag').length};
    });
    assert.equal(movedTagState.value,await visual.evaluate(value=>Builder.spaceNoteGroups(value),movedTagFixture));
     assert.equal(movedTagState.chips.length,1,'one same-format group must render one visible tag');
      assert.equal(movedTagState.hits,1,'the group tag keeps one editable caret target');
     assert.ok(movedTagState.chips.every(chip=>chip.left>=movedTagState.links[1].right-1),JSON.stringify(movedTagState));
     const lastTagEnd=await visual.evaluate(()=>Builder.noteVisualTags(document.getElementById('notes').value).at(-1).end);
     await visual.locator('.notes-inline-tag-caret-hit').first().dispatchEvent('pointerdown',{pointerId:91});
     assert.equal(await visual.locator('#notes').evaluate(el=>el.selectionStart),lastTagEnd,'group tag right-edge hit area must place the caret after its representative source tag');
     await visual.keyboard.type('X');
     assert.match(await visual.inputValue('#notes'),/V X|VX/,'source tag remains editable from its relocated visual position');
     await visual.keyboard.press('Backspace');
     assert.equal(await visual.inputValue('#notes'),movedTagState.value,'the source tag can be deleted with the keyboard');
    // Probe different group sizes and both route types; separators must follow the preceding
    // shortened link, and every tag must sit after the group's final visible link.
    for(const kind of ['reel','stories']) for(const count of [1,2,3,5,7]) {
     const groupFixture=Array.from({length:count},(_,index)=>kind==='reel'
       ? 'reel/'+kind+count+'_'+index+' V'
       : 'stories/'+kind+count+'user/'+String(1000000000000000+count*100+index)+' V').join('\n');
     await visual.fill('#notes',groupFixture);await visual.locator('#notes').blur();
     await visual.waitForFunction(expected=>document.querySelectorAll('.notes-inline-tag.notes-tag-copy').length===1 &&
       document.querySelectorAll('.notes-inline-link').length===expected, count);
     const geometry=await visual.evaluate(()=>({
      surface:document.querySelector('.notes-preview-surface').getBoundingClientRect(),
      links:Array.from(document.querySelectorAll('.notes-inline-link'),el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,width:r.width};}),
      tags:Array.from(document.querySelectorAll('.notes-inline-tag.notes-tag-copy'),el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top};}),
      separators:Array.from(document.querySelectorAll('.notes-inline-separator'),el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,width:r.width};}),
      pairs:Array.from(document.querySelectorAll('.notes-inline-pair'),pair=>{
       const r=pair.getBoundingClientRect(),row=pair.closest('.notes-preview-line').getBoundingClientRect();
       const links=Array.from(pair.querySelectorAll('.notes-inline-link'),el=>el.getBoundingClientRect());
       const separator=pair.querySelector('.notes-inline-separator').getBoundingClientRect();
       return {active:pair.classList.contains('notes-inline-pair-active'),left:r.left,right:r.right,rowLeft:row.left,rowRight:row.right,
        links:links.map(link=>({left:link.left,right:link.right,width:link.width,top:link.top})),
        separator:{left:separator.left,right:separator.right}};
      })
     }));
     assert.equal(geometry.links.length,count,kind+' '+count+' links');
      assert.equal(geometry.tags.length,1,kind+' '+count+' links must render one tag for the shared group');
     assert.equal(geometry.separators.length,Math.floor(count/2),kind+' '+count+' separators');
     assert.equal(geometry.pairs.length,kind==='stories'?Math.floor(count/2):0,kind+' paired rows must only apply to Story usernames');
     for(const pair of geometry.pairs) {
      assert.equal(pair.links.length,2,kind+' paired row must contain exactly two links');
      assert.ok(Math.abs(pair.links[0].top-pair.links[1].top)<=0.5,
       kind+' paired links must remain on one visual line: '+JSON.stringify(pair));
      assert.ok(pair.separator.left>=pair.rowLeft && pair.separator.right<=pair.rowRight+1,
       kind+' separator must remain between the two links inside its row: '+JSON.stringify(pair));
      if(pair.active)assert.ok(pair.right<=pair.rowRight+1,
       kind+' adaptive pair must stay inside the preview row: '+JSON.stringify(pair));
     }
      const rowCounts=new Map();
      for(let index=0;index<count;index++) {
       const top=geometry.links[index].top;
       rowCounts.set(top,(rowCounts.get(top)||0)+1);
       if(index>0)assert.ok(top>=geometry.links[index-1].top,kind+' '+count+' links must retain source order: '+JSON.stringify(geometry));
      }
      assert.ok(Array.from(rowCounts.values()).every(total=>total<=2),
       kind+' '+count+' must never place more than two links on one row: '+JSON.stringify(geometry));
     assert.ok(geometry.tags.every(tag=>Math.abs(tag.top-geometry.links[0].top)<=2 && tag.right<=geometry.surface.right+1),
       kind+' tags must float at the first group row without leaving the preview: '+JSON.stringify(geometry));
     assert.ok(geometry.separators.every(item=>item.width>0 && item.left>=geometry.surface.left && item.right<=geometry.surface.right+1),
       kind+' inline separators must remain in normal flow: '+JSON.stringify(geometry));
    }
    // Empty rows between links in the same tag group are removed on blur/edit transitions.
   for(const kind of ['reel','stories']) {
    const blankRows=kind==='reel'?'reel/first V\n\nreel/second V':'stories/first/1 S\n\nstories/second/2 S';
    await visual.fill('#notes',blankRows);await visual.locator('#notes').blur();
    const expected=kind==='reel'?'reel/first V\nreel/second V\n':'stories/first/1 S\nstories/second/2 S\n';
    assert.equal(await visual.inputValue('#notes'),expected,kind+' same-tag blank rows must be removed');
   }
   // The Reels/Stories wall consumes its reserved blank row without adding a second empty preview row.
   await visual.fill('#notes','reel/before V\nstories/after/123 S');await visual.locator('#notes').blur();
   const wallSpacing=await visual.evaluate(()=>{
    const wall=document.querySelector('.notes-section-wall'),next=wall&&wall.nextElementSibling;
    return wall&&next?{gap:next.getBoundingClientRect().top-wall.getBoundingClientRect().bottom}:null;
   });
   assert.ok(wallSpacing&&Math.abs(wallSpacing.gap)<=1,JSON.stringify(wallSpacing));
   const wallRowClick=await visual.evaluate(()=>{
    const editor=document.getElementById('notes'),value=editor.value;
    const target=Array.from(document.querySelectorAll('.notes-preview-line')).at(-1);
    target.dispatchEvent(new MouseEvent('click',{bubbles:true}));
    return {selectionStart:editor.selectionStart,expected:value.lastIndexOf('after/123')};
   });
   assert.equal(wallRowClick.selectionStart,wallRowClick.expected,
    'clicking a preview row after a hidden divider must use its exact source offset');
   await visual.locator('#notes').blur();
   // Visual-only Story/Reel previews: compact Story IDs and adaptive Story pairs,
   // and unchanged textarea/clipboard source.
   const previewFixture='reel/inlineA\nreel/inlineB\n\nstories/averylongstoryusername/1234567890123456789\nstories/anotherlongstoryusername/9988776655443322874 V\n\nstories/beyaz/1234567890123456384\nstories/siyah/9988776655443322838\n\nstories/beyaz/1234567890123456993\nstories/rastgelehesapjidahauzunbirusername/9988776655443322374';
   await visual.fill('#notes',previewFixture);await visual.locator('#notes').blur();
   await visual.waitForFunction(()=>document.querySelectorAll('.notes-inline-link').length===8 &&
    document.querySelectorAll('.notes-inline-pair').length===3);
   await visual.waitForFunction(expected=>document.querySelector('#notesCount').textContent===expected,edition==='en'?'8 links':'8 link');
   const notesTextColors=await visual.evaluate(()=>({
    heading:getComputedStyle(document.querySelector('#notesTitle')).color,
    editor:getComputedStyle(document.querySelector('#notes')).color,
    preview:getComputedStyle(document.querySelector('.notes-preview-surface')).color
   }));
   assert.equal(notesTextColors.editor,notesTextColors.heading);
   assert.equal(notesTextColors.preview,notesTextColors.heading);
   const previewState=await visual.evaluate(()=>{
    const links=Array.from(document.querySelectorAll('.notes-inline-link'),node=>({
     text:node.textContent,top:node.getBoundingClientRect().top,left:node.getBoundingClientRect().left,
     width:node.getBoundingClientRect().width,rectTops:Array.from(node.getClientRects(),rect=>rect.top)
    }));
    const separators=Array.from(document.querySelectorAll('.notes-inline-separator'),node=>node.textContent);
    const pairs=Array.from(document.querySelectorAll('.notes-inline-pair'),pair=>{
     const row=pair.closest('.notes-preview-line'),rowRect=row.getBoundingClientRect();
     const separator=pair.querySelector('.notes-inline-separator').getBoundingClientRect();
     const tag=row.querySelector('.notes-tag-control'),tagLeft=tag?tag.getBoundingClientRect().left:null;
     const items=Array.from(pair.querySelectorAll('.notes-inline-link'),link=>{
      const prefix=link.querySelector('.notes-inline-link-prefix'),suffix=link.querySelector('.notes-inline-link-suffix');
      const prefixRect=prefix?.getBoundingClientRect(),suffixRect=suffix?.getBoundingClientRect();
      return {text:link.textContent,left:link.getBoundingClientRect().left,width:link.getBoundingClientRect().width,
       prefixText:prefix?.textContent||'',suffixText:suffix?.textContent||'',
       prefixWidth:prefix?.clientWidth||0,prefixScrollWidth:prefix?.scrollWidth||0,
       idGap:prefixRect&&suffixRect?suffixRect.left-prefixRect.right:0};
     });
     return {active:pair.classList.contains('notes-inline-pair-active'),rowLeft:rowRect.left,rowRight:rowRect.right,
      tagLeft,separatorLeft:separator.left,separatorRight:separator.right,links:items};
    });
    return {value:document.getElementById('notes').value,links,separators,pairs};
   });
   assert.equal(previewState.value,await visual.evaluate(value=>Builder.spaceNoteGroups(Builder.cleanManualNotes(value)),previewFixture));
   assert.deepEqual(previewState.links.map(item=>item.text),[
    'reel/inlineA','reel/inlineB',
    'averylongstoryusername/…789','anotherlongstoryusername/…874',
    'beyaz/…384','siyah/…838',
    'beyaz/…993','rastgelehesapjidahauzunbirusername/…374'
   ]);
   assert.deepEqual(previewState.separators,[' · ',' · ',' · ',' · ']);
   assert.equal(previewState.pairs.length,3,'each Story pair keeps one inline pair wrapper');
   assert.ok(previewState.pairs.every(pair=>pair.links.every(link=>Math.abs(link.idGap)<=1)),
    'username and Story ID suffix must touch without a flex-created blank gap: '+JSON.stringify(previewState.pairs.map(pair=>({active:pair.active,links:pair.links.map(link=>({text:link.text,prefix:link.prefixText,suffix:link.suffixText,idGap:link.idGap,prefixWidth:link.prefixWidth,prefixScrollWidth:link.prefixScrollWidth}))}))));
   assert.ok(previewState.pairs[0].tagLeft!==null,
    'the long-long Story fixture must retain its right-side V tag');
   assert.ok(previewState.pairs[0].links[1].left+previewState.pairs[0].links[1].width<=previewState.pairs[0].tagLeft+1,
    'the first adaptive pair must reserve the right-side V tag area');
   assert.deepEqual(previewState.pairs.map(pair=>pair.active),[true,false,true],
    'only pairs requiring truncation should use the adaptive layout; short-short pairs stay legacy');
   assert.equal(previewState.links[0].top,previewState.links[1].top,'short Reel previews should share a visual row');
   assert.equal(previewState.links[2].top,previewState.links[3].top,'two long Story links must stay on one visual row');
   assert.equal(previewState.links[4].top,previewState.links[5].top,'two short Story links must keep one legacy inline row');
   assert.equal(previewState.links[6].top,previewState.links[7].top,'mixed-length Story links must stay on one visual row');
   assert.ok(!previewState.pairs[0].links.some(item=>item.text.includes(' /')||item.text.includes('/ …')),
    'Story ID suffix must join the username without an inserted space');
   for(const width of [320,390]) {
    await visual.setViewportSize({width,height:844});
    await visual.waitForTimeout(40);
    const geometry=await visual.evaluate(()=>{
     const pairs=Array.from(document.querySelectorAll('.notes-inline-pair'),pair=>{
      const row=pair.closest('.notes-preview-line'),rowRect=row.getBoundingClientRect();
      const separator=pair.querySelector('.notes-inline-separator').getBoundingClientRect();
      return {active:pair.classList.contains('notes-inline-pair-active'),rowWidth:row.clientWidth,
       separatorCenter:(separator.left+separator.right)/2,rowCenter:(rowRect.left+rowRect.right)/2,
       links:Array.from(pair.querySelectorAll('.notes-inline-link'),link=>{
        const prefix=link.querySelector('.notes-inline-link-prefix');
        return {width:link.getBoundingClientRect().width,prefixWidth:prefix?.clientWidth||0,
         prefixScrollWidth:prefix?.scrollWidth||0};
       })};
     });
     return pairs;
    });
    assert.deepEqual(geometry.map(pair=>pair.active),[true,false,true],
     width+'px viewport should activate truncation only for overflowing pairs: '+JSON.stringify(geometry));
    assert.ok(Math.abs(geometry[0].links[0].prefixWidth-geometry[0].links[1].prefixWidth)<=1,
     width+'px two-long pair should balance username truncation: '+JSON.stringify(geometry[0]));
    assert.ok(geometry[0].links.every(item=>item.prefixScrollWidth>item.prefixWidth),
     width+'px two-long pair should ellipsize both usernames: '+JSON.stringify(geometry[0]));
    assert.ok(geometry[2].links[0].prefixScrollWidth<=geometry[2].links[0].prefixWidth+1,
     width+'px mixed pair must leave the short username intact: '+JSON.stringify(geometry[2]));
    assert.ok(geometry[2].links[1].prefixScrollWidth>geometry[2].links[1].prefixWidth,
     width+'px mixed pair must allocate the remaining width to the long username: '+JSON.stringify(geometry[2]));
    assert.ok(geometry[2].separatorCenter<geometry[2].rowCenter-10,
     width+'px separator should follow the natural-width short link, not be pinned to the midpoint: '+JSON.stringify(geometry[2]));
   }
   await visual.setViewportSize({width:390,height:844});
   await visual.waitForTimeout(40);
   await visual.locator('.notes-inline-link').nth(2).click();
   const storyEdit=await visual.locator('#notes').evaluate(el=>{
    const item=Builder.analyzeNotes(el.value).previewLinks[2];
    return {selected:el.value.slice(el.selectionStart,el.selectionEnd),expected:el.value.slice(item.start,item.end)};
   });
   assert.equal(storyEdit.selected,storyEdit.expected,'tapping a truncated Story preview must select its full source link');
   await visual.locator('#notes').blur();
   await visual.focus('#notes');await visual.keyboard.press('ControlOrMeta+A');await visual.keyboard.press('ControlOrMeta+C');
   assert.equal(await visual.evaluate(()=>navigator.clipboard.readText()),previewState.value,'copy must retain full source URLs and line breaks');
   const singleStoryUsername='singlepreviewuserwithanexceptionallylongaccountidentifiername';
   const singleStoryFixture='stories/'+singleStoryUsername+'/1234567890123456789';
   for(const width of [320,390,480]) {
    await visual.setViewportSize({width,height:844});
    await visual.fill('#notes',singleStoryFixture);await visual.locator('#notes').blur();
    await visual.waitForFunction(()=>document.querySelectorAll('.notes-inline-link').length===1);
    const singleLayout=await visual.locator('.notes-inline-link').evaluate(link=>{
     const prefix=link.querySelector('.notes-inline-link-prefix'),suffix=link.querySelector('.notes-inline-link-suffix');
     const row=link.closest('.notes-preview-line'),linkRect=link.getBoundingClientRect();
     const prefixRect=prefix.getBoundingClientRect(),suffixRect=suffix.getBoundingClientRect();
     const style=getComputedStyle(link);
     return {text:link.textContent,display:style.display,gridColumns:style.gridTemplateColumns,
      idGap:suffixRect.left-prefixRect.right,prefixWidth:prefix.clientWidth,prefixScrollWidth:prefix.scrollWidth,
      suffixRight:suffixRect.right,rowRight:row.getBoundingClientRect().right,linkRight:linkRect.right};
    });
    assert.equal(singleLayout.text,singleStoryUsername+'/…789');
    assert.equal(singleLayout.display,'inline-flex','single untagged Story links must use shrinkable inline flex, not grid');
    assert.equal(singleLayout.gridColumns,'none','single Story username and ID must not reserve a grid track');
    assert.ok(Math.abs(singleLayout.idGap)<=1,'single Story username and ID must be adjacent at '+width+'px: '+JSON.stringify(singleLayout));
    assert.ok(singleLayout.prefixScrollWidth>singleLayout.prefixWidth,'single long Story username must visibly ellipsize at '+width+'px: '+JSON.stringify(singleLayout));
    assert.ok(singleLayout.suffixRight<=singleLayout.rowRight+1,'single Story ID suffix must remain inside its row at '+width+'px: '+JSON.stringify(singleLayout));
   }
   const untaggedLongPair='stories/longpreviewaccountonewithaverylongaccountname/1234567890123456789\nstories/longpreviewaccounttwowithaverylongaccountname/9876543210987654321';
   for(const width of [320,390,480]) {
    await visual.setViewportSize({width,height:844});
    await visual.fill('#notes',untaggedLongPair);await visual.locator('#notes').blur();
    await visual.waitForFunction(()=>document.querySelectorAll('.notes-inline-link').length===2);
    const untaggedPairLayout=await visual.locator('.notes-inline-link').evaluateAll(links=>links.map(link=>{
     const prefix=link.querySelector('.notes-inline-link-prefix'),suffix=link.querySelector('.notes-inline-link-suffix');
     const prefixRect=prefix.getBoundingClientRect(),suffixRect=suffix.getBoundingClientRect(),linkRect=link.getBoundingClientRect();
     const style=getComputedStyle(link);
     return {display:style.display,gridColumns:style.gridTemplateColumns,
      active:!!link.closest('.notes-inline-pair')?.classList.contains('notes-inline-pair-active'),
      idGap:suffixRect.left-prefixRect.right,prefixWidth:prefix.clientWidth,prefixScrollWidth:prefix.scrollWidth,
      suffixRight:suffixRect.right,linkRight:linkRect.right};
    }));
    assert.ok(untaggedPairLayout.every(item=>item.active&&item.display==='flex'&&item.gridColumns==='none'),
     'overflowing untagged Story pairs must use flex children instead of grid tracks at '+width+'px: '+JSON.stringify(untaggedPairLayout));
    assert.ok(untaggedPairLayout.every(item=>Math.abs(item.idGap)<=1),
     'both untagged long Story usernames and IDs must remain adjacent at '+width+'px: '+JSON.stringify(untaggedPairLayout));
    assert.ok(untaggedPairLayout.every(item=>item.prefixScrollWidth>item.prefixWidth),
     'both untagged long Story usernames must actually ellipsize at '+width+'px: '+JSON.stringify(untaggedPairLayout));
    assert.ok(untaggedPairLayout.every(item=>item.suffixRight<=item.linkRight+1),
     'both untagged Story ID suffixes must remain inside their link boxes at '+width+'px: '+JSON.stringify(untaggedPairLayout));
   }
   const mixedLengthPair='stories/verylongpreviewaccountname/1234567890123456789\nstories/shortname/9876543210987654321';
   for(const width of [320,390,480]) {
    await visual.setViewportSize({width,height:844});
    await visual.fill('#notes',mixedLengthPair);await visual.locator('#notes').blur();
    await visual.waitForFunction(()=>document.querySelectorAll('.notes-inline-link').length===2);
    const gaps=await visual.locator('.notes-inline-link').evaluateAll(links=>links.map(link=>{
     const prefix=link.querySelector('.notes-inline-link-prefix'),suffix=link.querySelector('.notes-inline-link-suffix');
     return suffix.getBoundingClientRect().left-prefix.getBoundingClientRect().right;
    }));
    assert.ok(gaps.every(gap=>Math.abs(gap)<=1),'long/short untagged Story links must keep username and ID adjacent at '+width+'px: '+JSON.stringify(gaps));
   }
   await visual.setViewportSize({width:390,height:844});
   // Exercise the direct Measure fragment merge with interleaved tag groups,
   // a blank-row divider, a Story section wall and trailing empty lines.
   const measureMergeText='reel/measureA V\nreel/measureB V\n\nreel/measureC S\nstories/measureD/123 S\n\n';
   await visual.fill('#notes',measureMergeText);await visual.locator('#notes').blur();
    await visual.waitForFunction(()=>document.querySelectorAll('.notes-inline-tag').length===3 &&
     document.querySelectorAll('.notes-group-divider').length===3);
   const measureMerge=await visual.evaluate(()=>{
    const editor=document.getElementById('notes'),analysis=Builder.analyzeNotes(editor.value);
    return {value:editor.value,
     tags:Array.from(document.querySelectorAll('.notes-inline-tag'),node=>node.textContent),
     expectedTags:analysis.taggedLinkGroups.map(group=>group.anchors[group.anchors.length-1].text),
     dividers:Array.from(document.querySelectorAll('.notes-group-divider'),node=>({
      wall:node.classList.contains('notes-section-wall'),
      top:node.getBoundingClientRect().top
     })),
     expectedDividerCount:analysis.separatorGroups.length,
     hasTextNodes:!!document.querySelector('.notes-preview-surface')};
   });
   // The editor canonicalizes the Reel/Stories boundary to one blank row and
   // collapses excess trailing blank rows to the single terminal newline.
   assert.equal(measureMerge.value,'reel/measureA V\nreel/measureB V\n\nreel/measureC S\n\nstories/measureD/123 S\n');
   assert.deepEqual(measureMerge.tags,measureMerge.expectedTags);
   assert.equal(measureMerge.dividers.length,measureMerge.expectedDividerCount);
   assert.deepEqual(measureMerge.dividers.map(item=>item.wall),[false,true,false]);
   assert.ok(measureMerge.dividers.every(item=>Number.isFinite(item.top)));
    const topSpacing=await visual.locator('#notes').evaluate(el=>{const style=getComputedStyle(el);return {padding:parseFloat(style.paddingTop),line:parseFloat(style.lineHeight)};});
    assert.ok(Math.abs(topSpacing.padding-8)<=1,JSON.stringify(topSpacing));
   // Restore the original tagged note after the Measure fixture so the
   // alignment screenshot and clipboard assertion still cover that fixture.
   await visual.fill('#notes',normalizedTagged);await visual.locator('#notes').blur();
   await visual.waitForFunction(expected=>document.getElementById('notes').value===expected &&
     document.querySelectorAll('.notes-inline-tag').length===3,normalizedTagged);
   // Tags can be separated by intentional format-group spacing; each chip is
   // validated against its own source line above rather than equal row intervals.
   await visual.screenshot({path:path.join(root,'test-results/notes-inline-tags-aligned-'+edition+'.png')});
   await visual.focus('#notes');await visual.keyboard.press('ControlOrMeta+A');await visual.keyboard.press('ControlOrMeta+C');
   assert.equal(await visual.evaluate(()=>navigator.clipboard.readText()),normalizedTagged);
   // Old logs are filtered in the viewer too; the editable note is not trimmed.
   const draft='reel/AB V\nKullanıcının serbest açıklaması korunur.';
   await visual.fill('#notes',draft);await visual.locator('#notes').blur();
   assert.equal(await visual.inputValue('#notes'),draft);
   await visual.click('#notesClose');
   const visualState=await readStoredState(visual);
   visualState.notesDailyHistory=[{date:'2026-10-20',notes:'Başlık burada\nstories/legacy.user/7 VS2s (açıklama)\nSerbest metin'}];
   await reloadWithState(visual,visualState,'fixture-legacy-daily-notes-'+edition);
   await visual.click('#historyBtn');await visual.click('#notesLogTab');
   await visual.locator('.daily-note-item>summary').last().click();
   assert.equal(await visual.locator('.daily-note-item pre').textContent(),'stories/legacy.user/7 VS2s');
   assert.equal(await visual.locator('.daily-note-item>summary').last().evaluate(el=>getComputedStyle(el,'::after').content),'none');
   const savedVisualState=await readStoredState(visual);
   assert.match(savedVisualState.notesDailyHistory.find(record=>record.date==='2026-10-20').notes,/Serbest metin/);
   const historyExportPromise=visual.waitForEvent('download');
   await visual.click('#historyTab');
   await visual.click('#export');
   const historyExport=await historyExportPromise;
   const historyExportText=fs.readFileSync(await historyExport.path(),'utf8');
   assert.doesNotMatch(historyExportText,/Başlık burada|Serbest metin/);
   // Appending a cleaned clipboard URL after an existing raw URL must start a new note row.
   const boundaryContext=await browser.newContext({viewport:{width:390,height:844},timezoneId:'Europe/Istanbul'});
   const boundaryPage=await boundaryContext.newPage(),boundaryErrors=[];
   boundaryPage.on('pageerror',e=>boundaryErrors.push(e.message));
   await boundaryPage.goto(url);await boundaryPage.click('#notesBtn');
   await boundaryPage.fill('#notes','https://www.instagram.com/stories/ilk/1 V\nhttps://www.instagram.com/stories/ham/2');
   await boundaryPage.locator('#notes').evaluate(el=>el.setSelectionRange(el.value.length,el.value.length));
   await boundaryPage.evaluate(text=>{
    const data=new DataTransfer();data.setData('text/plain',text);
    document.getElementById('notes').dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}));
   },'https://www.instagram.com/stories/yeni/3');
   assert.equal(await boundaryPage.inputValue('#notes'),'stories/ilk/1 V\nstories/ham/2\nstories/yeni/3\n');
   assert.deepEqual(boundaryErrors,[]);
   await boundaryContext.close();
    // Typing a Reels URL after an existing Story immediately moves it above the wall.
    const orderingContext=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
    const orderingPage=await orderingContext.newPage(),orderingErrors=[];
    orderingPage.on('pageerror',e=>orderingErrors.push(e.message));
    await orderingPage.goto(url);await orderingPage.click('#notesBtn');
    await orderingPage.fill('#notes','stories/first.story/1 SR');
    await orderingPage.fill('#notes','stories/first.story/1 SR\nreel/typed_later VR');
    const ordered=await orderingPage.inputValue('#notes');
    assert.match(ordered,/^reel\/typed_later VR\n\nstories\/first\.story\/1 SR\n$/);
    await orderingPage.waitForFunction(()=>document.querySelectorAll('.notes-section-wall').length===1);
    assert.equal(await orderingPage.locator('.notes-section-wall').count(),1);
    assert.equal(await orderingPage.locator('.notes-group-divider svg').count(),0,'Measure must not create per-divider SVG nodes');
   assert.notEqual(await orderingPage.locator('.notes-section-wall').evaluate(el=>getComputedStyle(el).backgroundImage),'none','Section wall must use CSS drawing');
   assert.equal(await orderingPage.locator('.notes-section-wall-row').count(),0);
    assert.deepEqual(orderingErrors,[]);
    await orderingContext.close();
   // Extra trailing empty rows must not push the final divider away from the last link.
   const terminalContext=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
   const terminalPage=await terminalContext.newPage(),terminalErrors=[];
   terminalPage.on('pageerror',e=>terminalErrors.push(e.message));
   await terminalPage.goto(url);await terminalPage.click('#notesBtn');
   const terminalText='reel/transitionReel1 V\n\n\n\n';
   const terminalLayout=await terminalPage.evaluate(value=>{
    const editor=document.getElementById('notes');
    editor.value=value;notesView.refreshNow();
    const divider=document.querySelector('.notes-group-divider');
    if(!divider) throw new Error('Expected a final visual divider for a tagged Reel note');
    const style=getComputedStyle(editor),rect=editor.getBoundingClientRect();
    const lineHeight=parseFloat(style.lineHeight),borderTop=parseFloat(style.borderTopWidth)||0,paddingTop=parseFloat(style.paddingTop)||0;
    const expected=rect.top+borderTop+paddingTop+lineHeight;
    return {actual:divider.getBoundingClientRect().top,expected,count:document.querySelectorAll('.notes-group-divider').length};
   },terminalText);
   assert.equal(terminalLayout.count,1);
   assert.ok(Math.abs(terminalLayout.actual-terminalLayout.expected)<=2,JSON.stringify(terminalLayout));
   assert.equal(await terminalPage.inputValue('#notes'),terminalText);
   const oneTrailingRow=await terminalPage.evaluate(()=>{
    const editor=document.getElementById('notes');editor.value='reel/transitionReel1 V\n';notesView.refreshNow();
    return document.querySelector('.notes-group-divider').getBoundingClientRect().top;
   });
   assert.ok(Math.abs(terminalLayout.actual-oneTrailingRow)<=0.5,JSON.stringify({terminalLayout,oneTrailingRow}));
   // The final Story link inherits the group's earlier tag; its closing divider
   // must still receive a real empty row even when the last URL has no repeated tag.
   await terminalPage.locator('.notes-group-divider').first().evaluate(el=>{el.dataset.storyTerminalStale='1';});
   await terminalPage.fill('#notes','stories/first.story/4017147113884118209 V\nstories/second.story/4017147113884118210');
   await terminalPage.locator('#notes').blur();
   await terminalPage.waitForFunction(()=>{const divider=document.querySelector('.notes-group-divider');return !!divider&&divider.dataset.storyTerminalStale!=='1';});
   const storyTerminal=await terminalPage.evaluate(()=>{
    const editor=document.getElementById('notes'),divider=document.querySelector('.notes-group-divider');
    const previous=divider.previousElementSibling;
    return {value:editor.value,actual:divider.getBoundingClientRect().top,
     previousBottom:previous.getBoundingClientRect().bottom,
     groups:Builder.noteSeparatorGroups(editor.value)};
   });
   assert.equal(storyTerminal.value,'stories/first.story/4017147113884118209 V\nstories/second.story/4017147113884118210\n');
   assert.ok(Math.abs(storyTerminal.actual-storyTerminal.previousBottom)<=1,JSON.stringify(storyTerminal));
   assert.deepEqual(storyTerminal.groups,[{offset:storyTerminal.value.length,count:2,afterEnd:false,blankRow:true}]);
   assert.deepEqual(terminalErrors,[]);
   await terminalContext.close();
   assert.deepEqual(errors,[]);await context.close();
   console.log('PASS '+edition+': cumulative unique notes, latest annotations, retained deletions, independent commands, no-op saves, dated draft recovery and non-copyable one-row dividers');
  }
  // Manual entry must not invent a Stories prefix; clipboard profile imports keep the shortcut.
  const manualContext=await browser.newContext({viewport:{width:390,height:844}});
  const manualPage=await manualContext.newPage(),manualErrors=[];
  manualPage.on('pageerror',e=>manualErrors.push(e.message));
  await manualPage.goto('http://127.0.0.1:'+server.address().port+'/');
  await manualPage.click('#notesBtn');
  await manualPage.fill('#notes','manual.profile V');
  assert.equal(await manualPage.inputValue('#notes'),'manual.profile V');
  assert.equal(await manualPage.evaluate(()=>Builder.countNoteLinks(document.getElementById('notes').value)),0);
  await manualPage.locator('#notes').evaluate(el=>el.setSelectionRange(el.value.length,el.value.length));
  await manualPage.evaluate(()=>insertNoteText('https://www.instagram.com/pasted.aftertext'));
  assert.equal(await manualPage.inputValue('#notes'),'manual.profile V\npasted.aftertext');
  // Pasting a tagged profile before existing content must not concatenate its tag with the next link.
  await manualPage.fill('#notes','stock.user/1 - SClip, sonra V+S');
  await manualPage.locator('#notes').evaluate(el=>el.setSelectionRange(0,0));
  await manualPage.evaluate(()=>insertNoteText('https://www.instagram.com/hilaalats?psln=abc== V4S'));
  assert.equal(await manualPage.inputValue('#notes'),'hilaalats V4S\nstock.user/1 - SClip, sonra V+S');
  await manualPage.fill('#notes','https://www.instagram.com/manual.profile');
  await manualPage.locator('#notes').blur();
  assert.equal(await manualPage.inputValue('#notes'),'instagram.com/manual.profile');
  assert.doesNotMatch(await manualPage.inputValue('#notes'),/stories\//);
  await manualPage.locator('#notes').evaluate(el=>{el.setSelectionRange(el.value.length,el.value.length);});
  await manualPage.evaluate(()=>insertNoteText('https://www.instagram.com/pasted.profile'));
  assert.match(await manualPage.inputValue('#notes'),/^instagram\.com\/manual\.profile\npasted\.profile$/);
  // Android WebView may deliver a native paste without ClipboardEvent.clipboardData
  // and report the resulting input as insertReplacementText instead of insertFromPaste.
  await manualPage.evaluate(()=>{
   const editor=document.getElementById('notes');
   editor.value='';
   editor.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,cancelable:true}));
   editor.value='https://www.instagram.com/reel/nativepaste123/?igsh=android';
   editor.setSelectionRange(editor.value.length,editor.value.length);
   editor.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertReplacementText',data:null}));
  });
  assert.equal(await manualPage.inputValue('#notes'),'reel/nativepaste123');
  // Some WebView versions expose the paste intent on beforeinput only.
  await manualPage.evaluate(()=>{
   const editor=document.getElementById('notes');
   editor.value='';
   editor.dispatchEvent(new InputEvent('beforeinput',{bubbles:true,cancelable:true,inputType:'insertFromPaste'}));
   editor.value='https://www.instagram.com/reel/beforepaste456/?igsh=android';
   editor.setSelectionRange(editor.value.length,editor.value.length);
   editor.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertReplacementText',data:null}));
  });
  assert.equal(await manualPage.inputValue('#notes'),'reel/beforepaste456');
  assert.deepEqual(manualErrors,[]);
  await manualContext.close();
  const fallbackContext=await browser.newContext({viewport:{width:390,height:844}});
  await fallbackContext.addInitScript(()=>{Object.defineProperty(window,'ResizeObserver',{value:undefined,configurable:true});});
  const fallback=await fallbackContext.newPage(),fallbackErrors=[];
  fallback.on('pageerror',e=>fallbackErrors.push(e.message));
  await fallback.goto('http://127.0.0.1:'+server.address().port+'/');
  assert.equal(await fallback.evaluate(()=>typeof window.handleBack==='function'),true);
  await fallback.click('#notesBtn');await fallback.fill('#notes','https://www.instagram.com/stories/old.webview/1 V\n\nhttps://www.instagram.com/reel/oldwebview S');await fallback.locator('#notes').blur();
  await fallback.locator('.notes-section-wall').waitFor({state:'visible'});
  assert.equal(await fallback.locator('.notes-group-divider').count(),2);
  assert.deepEqual(await fallback.locator('.notes-group-count').allTextContents(),['1']);
  assert.equal(await fallback.locator('.notes-section-wall-row').count(),0);
  assert.equal(await fallback.locator('.notes-section-wall').count(),1);
  assert.deepEqual(fallbackErrors,[]);
  await fallbackContext.close();
 } finally {await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
