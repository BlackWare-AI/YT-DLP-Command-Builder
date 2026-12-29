'use strict';
// Native textarea retains editing, IME, selection and clipboard behavior.
window.NotesUI={attach(editor,options={}) {
  const onCopy=options.onCopy,isEnglish=document.documentElement.lang==='en';
  const layer=document.createElement('div'),overlay=document.createElement('div');
  layer.className='notes-separator-layer';overlay.className='notes-separator-content';layer.appendChild(overlay);editor.parentNode.insertBefore(layer,editor.nextSibling);
  function clearOverlay(){while(overlay.firstChild)overlay.removeChild(overlay.firstChild);}
  let frame=0,renderTimer=0,lastScrollTop=null,measuredValue=null,measuredGeometry='',measureMirror=null,previewMirror=null,editingTagStart=null;
  function clearMeasureMirror(){if(measureMirror)while(measureMirror.firstChild)measureMirror.removeChild(measureMirror.firstChild);if(previewMirror)while(previewMirror.firstChild)previewMirror.removeChild(previewMirror.firstChild);}
  const routeCandidate=/(?:^|\s|\()(?:(?:https?:\/\/)?(?:www\.)?instagram\.com\/)?(?:stories|reels?|p|tv)\//i;
  function scroll(){const top=editor.scrollTop;if(top===lastScrollTop)return;lastScrollTop=top;overlay.style.transform=top?'translateY(-'+top+'px)':'';}
  function measure(){
    frame=0;
    if(!editor.closest('dialog').open||!editor.clientWidth){measuredValue=null;clearMeasureMirror();return;}
    const value=editor.value,hasRoute=routeCandidate.test(value);
    const analysis=hasRoute?Builder.analyzeNotes(value):null;
    const groups=analysis ? analysis.separatorGroups : [];
    const links=[];let linkOffset=0;
    const routePattern=/(?:https?:\/\/(?:www\.)?instagram\.com\/)?(stories\/([a-z0-9._]+)\/(\d+)|reel\/([a-z0-9_-]+))\/?(?:[?#][^\s)]*)?/i;
    for(const line of value.split(/\r?\n/)){
      const match=routePattern.exec(line);
      if(match && Builder.parseNoteUrls(match[0],true).length){
        const story=!!match[2],preview=story?match[2]+'/...'+match[3].slice(-3):'reel/'+match[4];
        links.push({start:linkOffset+match.index,end:linkOffset+match.index+match[0].length,raw:match[0],text:preview,category:story?'stories':'reels'});
      }
      linkOffset+=line.length+1;
    }
    const inlineSeparators=[];
    for(let i=0;i+1<links.length;i++){
      const current=links[i],next=links[i+1],between=value.slice(current.end,next.start);
      if(current.category!==next.category)continue;
      const match=between.match(/^[ \t]*(?:(?:[ASV](?:X[0-9]?|[0-9]{0,2})|SClip|V\+S|VS2s)[ \t]*)?\r?\n[ \t]*$/i);
      if(match){let newline=between.indexOf('\n');if(newline>0&&between[newline-1]==='\r')newline--;inlineSeparators.push({offset:current.end+newline,end:current.end+newline+(between[newline]==='\r'?2:1),text:' · '});}
    }
    const style=getComputedStyle(editor);
    const geometry=[editor.clientWidth,style.font,style.lineHeight,style.padding,style.letterSpacing,style.wordBreak,style.overflowWrap,style.whiteSpace,style.textIndent,style.textAlign,style.direction].join('\u0000');
    if(value===measuredValue&&geometry===measuredGeometry){scroll();return;}
    measuredValue=value;measuredGeometry=geometry;clearOverlay();lastScrollTop=null;overlay.style.transform='';
    if(!hasRoute)return;
    const tags=analysis.visualTags,copyGroups=analysis.taggedLinkGroups;
    if(!groups.length&&!tags.length)return;
    const copyGroupByStart=new Map();
    for(const group of copyGroups) for(const anchor of group.anchors) copyGroupByStart.set(anchor.start,group);
    if(!measureMirror) {
      measureMirror=document.createElement('div');
      measureMirror.className='notes-measure-mirror';
      Object.assign(measureMirror.style,{position:'fixed',left:'-10000px',top:'0',visibility:'hidden',boxSizing:'border-box',border:'0'});
      document.body.appendChild(measureMirror);
    }
    const mirror=measureMirror;
    if(!previewMirror){previewMirror=document.createElement('div');previewMirror.className='notes-preview-measure-mirror';Object.assign(previewMirror.style,{position:'fixed',left:'-10000px',top:'0',visibility:'hidden',boxSizing:'border-box',border:'0'});document.body.appendChild(previewMirror);}
    Object.assign(mirror.style,{width:editor.clientWidth+'px',whiteSpace:style.whiteSpace,font:style.font,
      lineHeight:style.lineHeight,letterSpacing:style.letterSpacing,wordSpacing:style.wordSpacing,
      tabSize:style.tabSize,padding:style.padding,wordBreak:style.wordBreak,overflowWrap:style.overflowWrap,
      textIndent:style.textIndent,textAlign:style.textAlign,direction:style.direction,
      fontKerning:style.fontKerning,fontFeatureSettings:style.fontFeatureSettings,
      fontVariant:style.fontVariant,fontStretch:style.fontStretch,textRendering:style.textRendering});
    clearMeasureMirror();
    const mirrorNodes=document.createDocumentFragment();
    let previous=0,tagCursor=0,groupCursor=0,linkCursor=0;const markers=[],tagMarkers=[],linkMarkers=[];
    // Merge the ordered source ranges directly into the fragment; avoid an
    // intermediate operations array and one temporary object per marker.
    while(tagCursor<tags.length||groupCursor<groups.length||linkCursor<links.length) {
      const tag=tags[tagCursor],group=groups[groupCursor],link=links[linkCursor];
      if(link && (!tag || link.start<tag.start) && (!group || link.start<=group.offset)) {
        mirrorNodes.appendChild(document.createTextNode(value.slice(previous,link.start)));
        const marker=document.createElement('span');marker.textContent=link.raw;marker.style.color='transparent';
        mirrorNodes.appendChild(marker);linkMarkers.push({marker,link});previous=link.end;linkCursor++;
      } else if(tag && (!group || tag.start<=group.offset)) {
        mirrorNodes.appendChild(document.createTextNode(value.slice(previous,tag.start)));
        const marker=document.createElement('span');marker.textContent=tag.text;
        Object.assign(marker.style,{font:style.font,letterSpacing:style.letterSpacing,wordSpacing:style.wordSpacing});
        mirrorNodes.appendChild(marker);tagMarkers.push({marker,text:tag.text,start:tag.start});
        previous=tag.end;tagCursor++;
      } else {
        mirrorNodes.appendChild(document.createTextNode(value.slice(previous,group.offset)));
        if(group.afterEnd&&!/[\r\n]$/.test(value))mirrorNodes.appendChild(document.createTextNode('\n'));
        const marker=document.createElement('span');marker.textContent='\u200b';mirrorNodes.appendChild(marker);
        markers.push({marker,count:group.count,wall:group.wall,gap:group.gap,blankRow:group.blankRow});
        previous=group.offset;groupCursor++;
      }
    }
    mirrorNodes.appendChild(document.createTextNode(value.slice(previous)));
    mirror.appendChild(mirrorNodes);
    // The visual mirror moves grouped format tags to the end of their link group.
    // Source tag text remains in the textarea and source mirror for editing/caret mapping.
    previewMirror.style.cssText=mirror.style.cssText;while(previewMirror.firstChild)previewMirror.removeChild(previewMirror.firstChild);
    const tagPlacementByStart=new Map(),linkByUrl=new Map();
    for(const link of links) for(const url of Builder.parseNoteUrls(link.raw,true)) linkByUrl.set(url,link);
    for(const group of copyGroups) {
      let lastLink=null;
      for(const url of group.urls) {const candidate=linkByUrl.get(url);if(candidate)lastLink=candidate;}
      if(!lastLink)continue;
      for(const anchor of group.anchors)tagPlacementByStart.set(anchor.start,lastLink.end);
    }
    const previewEvents=[];
    for(const link of links)previewEvents.push({start:link.start,end:link.end,type:'link',item:link});
    for(const separator of inlineSeparators)previewEvents.push({start:separator.offset,end:separator.end,type:'separator',item:separator});
    for(const item of tagMarkers)if(tagPlacementByStart.has(item.start)) {
      const sourceLink=links.find(link=>link.end<=item.start&&!/[\\r\\n]/.test(value.slice(link.end,item.start)));
      const skipStart=sourceLink?sourceLink.end:item.start;
      previewEvents.push({start:skipStart,end:item.start+item.text.length,type:'skip',item});
      previewEvents.push({start:tagPlacementByStart.get(item.start),end:tagPlacementByStart.get(item.start),type:'tag',item});
    }
    const priority={link:0,separator:1,tag:2,skip:3};
    previewEvents.sort((a,b)=>a.start-b.start||priority[a.type]-priority[b.type]);
    const previewNodes=document.createDocumentFragment();let previewPrevious=0;
    for(const event of previewEvents) {
      if(event.start<previewPrevious)continue;
      previewNodes.appendChild(document.createTextNode(value.slice(previewPrevious,event.start)));
      if(event.type==='link') {
        const marker=document.createElement('span');marker.textContent=event.item.text;marker.style.display='inline-block';marker.style.whiteSpace='nowrap';
        previewNodes.appendChild(marker);event.item.previewMarker=marker;previewPrevious=event.end;
      } else if(event.type==='separator') {
        const marker=document.createElement('span');marker.textContent=event.item.text;marker.style.display='inline-block';marker.style.whiteSpace='pre';
        previewNodes.appendChild(marker);event.item.marker=marker;previewPrevious=event.end;
      } else if(event.type==='skip') {
        previewPrevious=event.end;
      } else {
        const marker=document.createElement('span');marker.textContent=event.item.text;marker.style.display='inline-block';marker.style.whiteSpace='nowrap';
        previewNodes.appendChild(document.createTextNode(' '));previewNodes.appendChild(marker);event.item.previewMarker=marker;previewPrevious=event.end;
      }
    }
    previewNodes.appendChild(document.createTextNode(value.slice(previewPrevious)));previewMirror.appendChild(previewNodes);
    const mirrorRect=mirror.getBoundingClientRect(),previewRect=previewMirror.getBoundingClientRect();
    const borderLeft=parseFloat(style.borderLeftWidth)||0,borderTop=parseFloat(style.borderTopWidth)||0;
    const halfLine=parseFloat(style.lineHeight)/2,wallScale=editor.clientWidth/100;
    const overlayNodes=document.createDocumentFragment();
    // Mask the original route at its native textarea position, then paint the shortened preview.
    for(const item of linkMarkers){
      const rect=item.marker.getBoundingClientRect(),cover=document.createElement('span');cover.className='notes-inline-link-cover';
      Object.assign(cover.style,{left:(rect.left-mirrorRect.left+borderLeft-1)+'px',top:(rect.top-mirrorRect.top+borderTop-1)+'px',width:rect.width+'px',height:rect.height+'px'});overlayNodes.appendChild(cover);
    }
    for(const link of links){
      const rect=link.previewMarker.getBoundingClientRect(),label=document.createElement('span');label.className='notes-inline-link';label.textContent=link.text;
      Object.assign(label.style,{left:(rect.left-previewRect.left+borderLeft-1)+'px',top:(rect.top-previewRect.top+borderTop-1)+'px',width:rect.width+'px',height:rect.height+'px',font:style.font,lineHeight:style.lineHeight,letterSpacing:style.letterSpacing,wordSpacing:style.wordSpacing});overlayNodes.appendChild(label);
    }
    for(const separator of inlineSeparators){
      const rect=separator.marker.getBoundingClientRect(),label=document.createElement('span');label.className='notes-inline-separator';label.textContent=separator.text;
      Object.assign(label.style,{left:(rect.left-previewRect.left+borderLeft-1)+'px',top:(rect.top-previewRect.top+borderTop-1)+'px',width:rect.width+'px',height:rect.height+'px',font:style.font,lineHeight:style.lineHeight,letterSpacing:style.letterSpacing,wordSpacing:style.wordSpacing});overlayNodes.appendChild(label);
    }
    // Read each marker's geometry once and build the detached overlay immediately;
    // avoid intermediate measured-result arrays and their per-marker wrapper objects.
    for(const item of tagMarkers){
      const group=copyGroupByStart.get(item.start),editing=group&&editingTagStart===item.start&&document.activeElement===editor&&
        editor.selectionStart<=item.start+item.text.length&&editor.selectionEnd>=item.start;
      const sourceRect=item.marker.getBoundingClientRect();
      if(group&&!editing) {
        const cover=document.createElement('span');cover.className='notes-inline-link-cover';
        Object.assign(cover.style,{left:(sourceRect.left-mirrorRect.left+borderLeft-1)+'px',top:(sourceRect.top-mirrorRect.top+borderTop-1)+'px',width:sourceRect.width+'px',height:sourceRect.height+'px'});
        overlayNodes.appendChild(cover);
      }
      if(editing)continue;
      const rect=group&&item.previewMarker?item.previewMarker.getBoundingClientRect():sourceRect;
      const chip=document.createElement(group?'button':'span');
      chip.className='notes-inline-tag'+(group?' notes-tag-copy':'');
      chip.textContent=item.text;
      if(group) {
        chip.type='button';
        const copyLabel=isEnglish ? 'Copy '+item.text+' group ('+group.urls.length+' links)' : item.text+' grubundaki '+group.urls.length+' bağlantıyı kopyala';
        chip.setAttribute('aria-label',copyLabel);
        chip.title=copyLabel;
        chip.addEventListener('pointerdown',event=>event.preventDefault());
        chip.addEventListener('click',event=>{
          event.preventDefault();event.stopPropagation();
          const copied=group.urls.map(value=>{
            try {
              const url=new URL(value);
              const parts=url.pathname.split('/').filter(Boolean);
              if(parts[0]==='stories' && parts.length>=3) return parts[1]+'/'+parts[2];
              if(parts[0]==='reel' && parts[1]) return 'reel/'+parts[1];
              return value;
            } catch(e) { return value; }
          }).join('\n');
          if(onCopy) Promise.resolve(onCopy(copied,item.text,group.urls.length)).catch(()=>{});
          else if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(copied).catch(()=>{});
        });
      } else {
        chip.setAttribute('aria-hidden','true');
      }
      const top=rect.top-(group?previewRect.top:mirrorRect.top)+borderTop-1+(rect.height-14)/2;
      const left=rect.left-(group?previewRect.left:mirrorRect.left)+borderLeft-3;
      Object.assign(chip.style,{left:left+'px',top:top+'px',width:(rect.width+4)+'px'});
      overlayNodes.appendChild(chip);
      if(group) {
        const caretHit=document.createElement('span');caretHit.className='notes-inline-tag-caret-hit';caretHit.setAttribute('aria-hidden','true');
        Object.assign(caretHit.style,{left:(left+rect.width+2)+'px',top:top+'px',width:'12px',height:'14px'});
        caretHit.addEventListener('pointerdown',event=>{
          event.preventDefault();event.stopPropagation();
          editingTagStart=item.start;
          editor.focus({preventScroll:true});
          const caret=item.start+item.text.length;editor.setSelectionRange(caret,caret);
          refreshNow();
        });
        overlayNodes.appendChild(caretHit);
      }
    }
    for(const item of markers){
      const top=item.marker.getBoundingClientRect().top-mirrorRect.top;
      const divider=document.createElement('div');divider.className='notes-group-divider'+(item.wall?' notes-section-wall':'')+(item.gap?' notes-tag-group-gap':'');
      divider.textContent='';
      // Draw dividers with CSS backgrounds instead of allocating an SVG and line per group.
      // Keep 2.5 px dots at 7 px centers; wall dash proportions scale with the former 100-unit SVG viewBox.
      if(item.wall){
        divider.style.backgroundImage='repeating-linear-gradient(to right,#929292 0 '+(1.5*wallScale)+'px,transparent '+(1.5*wallScale)+'px '+(4.5*wallScale)+'px)';
        divider.style.backgroundSize=(4.5*wallScale)+'px 2px';
        divider.style.backgroundPosition='1px center';
      }else{
        divider.style.backgroundImage='radial-gradient(circle,#929292 1.25px,transparent 1.35px)';
        divider.style.backgroundSize='7px 3px';
        divider.style.backgroundPosition='-2.5px center';
      }
      divider.style.backgroundRepeat='repeat-x';
      // Keep the dash center just above the following row so it never crosses URL text.
      // A real empty editor row gives the divider a full line-height slot.
      const dividerTop=item.blankRow ? top : top-(item.wall?8:halfLine+1);
      Object.assign(divider.style,{left:style.paddingLeft,right:style.paddingRight,top:dividerTop+'px',height:style.lineHeight,
        lineHeight:style.lineHeight,font:style.font,fontWeight:'700',letterSpacing:'.35px'});
      if(!item.wall){const count=document.createElement('span');count.className='notes-group-count';count.textContent=String(item.count);divider.appendChild(count);}
      divider.setAttribute('aria-hidden','true');
      overlayNodes.appendChild(divider);
    }
    clearOverlay();overlay.appendChild(overlayNodes);scroll();
  }
  function render(){
    if(renderTimer)clearTimeout(renderTimer);
    renderTimer=setTimeout(()=>{renderTimer=0;if(!frame)frame=requestAnimationFrame(measure);},420);
  }
  function refreshNow(){
    if(renderTimer)clearTimeout(renderTimer);renderTimer=0;
    if(frame)cancelAnimationFrame(frame);frame=0;
    measuredValue=null;measuredGeometry='';
    clearOverlay();lastScrollTop=null;overlay.style.transform='';
    measure();
  }
  editor.addEventListener('scroll',scroll,{passive:true});
  const tagsForEditing=()=>Builder.noteVisualTags(editor.value);
  document.addEventListener('selectionchange',()=>{
    if(document.activeElement!==editor)return;
    if(editingTagStart!==null) {
      const activeTag=tagsForEditing().find(tag=>tag.start===editingTagStart);
      if(!activeTag||editor.selectionStart>activeTag.end||editor.selectionEnd<activeTag.start)editingTagStart=null;
    }
    render();
  });
  editor.addEventListener('blur',()=>{editingTagStart=null;render();});
  if(typeof ResizeObserver==='function')new ResizeObserver(render).observe(editor);
  else window.addEventListener('resize',render,{passive:true});
  return {render,refreshNow};
}};