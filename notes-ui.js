'use strict';
// Native textarea retains editing, IME, selection and clipboard behavior.
window.NotesUI={attach(editor,options={}) {
  const onCopy=options.onCopy,isEnglish=document.documentElement.lang==='en';
  const layer=document.createElement('div'),overlay=document.createElement('div');
  layer.className='notes-separator-layer';overlay.className='notes-separator-content';layer.appendChild(overlay);editor.parentNode.insertBefore(layer,editor.nextSibling);
  function clearOverlay(){while(overlay.firstChild)overlay.removeChild(overlay.firstChild);}
  let frame=0,renderTimer=0,lastScrollTop=null,measuredValue=null,measuredGeometry='',measureMirror=null;
  function clearMeasureMirror(){if(!measureMirror)return;while(measureMirror.firstChild)measureMirror.removeChild(measureMirror.firstChild);}
  const routeCandidate=/(?:^|\s|\()(?:(?:https?:\/\/)?(?:www\.)?instagram\.com\/)?(?:stories|reels?|p|tv)\//i;
  function scroll(){const top=editor.scrollTop;if(top===lastScrollTop)return;lastScrollTop=top;overlay.style.transform=top?'translateY(-'+top+'px)':'';}
  function measure(){
    frame=0;
    if(!editor.closest('dialog').open||!editor.clientWidth){measuredValue=null;clearMeasureMirror();return;}
    const value=editor.value,hasRoute=routeCandidate.test(value);
    const analysis=hasRoute?Builder.analyzeNotes(value):null;
    const groups=analysis ? analysis.separatorGroups : [];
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
    Object.assign(mirror.style,{width:editor.clientWidth+'px',whiteSpace:style.whiteSpace,font:style.font,
      lineHeight:style.lineHeight,letterSpacing:style.letterSpacing,wordSpacing:style.wordSpacing,
      tabSize:style.tabSize,padding:style.padding,wordBreak:style.wordBreak,overflowWrap:style.overflowWrap,
      textIndent:style.textIndent,textAlign:style.textAlign,direction:style.direction,
      fontKerning:style.fontKerning,fontFeatureSettings:style.fontFeatureSettings,
      fontVariant:style.fontVariant,fontStretch:style.fontStretch,textRendering:style.textRendering});
    clearMeasureMirror();
    const mirrorNodes=document.createDocumentFragment();
    const operations=[];let tagCursor=0,groupCursor=0;
    // Both source lists are already ordered by offset; merge them in linear time.
    while(tagCursor<tags.length||groupCursor<groups.length) {
      const tag=tags[tagCursor],group=groups[groupCursor];
      if(tag && (!group || tag.start<=group.offset)) {
        operations.push({kind:'tag',offset:tag.start,end:tag.end,text:tag.text});
        tagCursor++;
      } else {
        operations.push({kind:'divider',offset:group.offset,afterEnd:group.afterEnd,count:group.count,wall:group.wall,gap:group.gap,blankRow:group.blankRow});
        groupCursor++;
      }
    }
    let previous=0;const markers=[],tagMarkers=[];
    for(const operation of operations){
      mirrorNodes.appendChild(document.createTextNode(value.slice(previous,operation.offset)));
      if(operation.kind==='tag'){
        const marker=document.createElement('span');marker.textContent=operation.text;
        Object.assign(marker.style,{font:style.font,letterSpacing:style.letterSpacing,wordSpacing:style.wordSpacing});
        mirrorNodes.appendChild(marker);tagMarkers.push({marker,text:operation.text,start:operation.offset});previous=operation.end;
      }else{
        if(operation.afterEnd&&!/[\r\n]$/.test(value))mirrorNodes.appendChild(document.createTextNode('\n'));
        const marker=document.createElement('span');marker.textContent='\u200b';mirrorNodes.appendChild(marker);
        markers.push({marker,count:operation.count,wall:operation.wall,gap:operation.gap,blankRow:operation.blankRow});previous=operation.offset;
      }
    }
    mirrorNodes.appendChild(document.createTextNode(value.slice(previous)));
    mirror.appendChild(mirrorNodes);
    const mirrorRect=mirror.getBoundingClientRect();
    const measuredTags=tagMarkers.map(item=>({text:item.text,start:item.start,rect:item.marker.getBoundingClientRect()}));
    const measuredDividers=markers.map(item=>({count:item.count,wall:item.wall,gap:item.gap,blankRow:item.blankRow,top:item.marker.getBoundingClientRect().top-mirrorRect.top}));
    const borderLeft=parseFloat(style.borderLeftWidth)||0,borderTop=parseFloat(style.borderTopWidth)||0;
    const overlayNodes=document.createDocumentFragment();
    for(const item of measuredTags){
      const group=copyGroupByStart.get(item.start);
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
          const copied=group.urls.join('\n');
          if(onCopy) Promise.resolve(onCopy(copied,item.text,group.urls.length)).catch(()=>{});
          else if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(copied).catch(()=>{});
        });
      } else {
        chip.setAttribute('aria-hidden','true');
      }
      const top=item.rect.top-mirrorRect.top+borderTop-1+(item.rect.height-14)/2;
      const left=item.rect.left-mirrorRect.left+borderLeft-3;
      Object.assign(chip.style,{left:left+'px',top:top+'px',width:(item.rect.width+4)+'px'});
      overlayNodes.appendChild(chip);
    }
    for(const item of measuredDividers){
      const divider=document.createElement('div');divider.className='notes-group-divider'+(item.wall?' notes-section-wall':'')+(item.gap?' notes-tag-group-gap':'');
      divider.textContent='';
      // Draw dividers with CSS backgrounds instead of allocating an SVG and line per group.
      // Keep 2.5 px dots at 7 px centers; wall dash proportions scale with the former 100-unit SVG viewBox.
      if(item.wall){
        const scale=editor.clientWidth/100;
        divider.style.backgroundImage='repeating-linear-gradient(to right,#929292 0 '+(1.5*scale)+'px,transparent '+(1.5*scale)+'px '+(4.5*scale)+'px)';
        divider.style.backgroundSize=(4.5*scale)+'px 2px';
        divider.style.backgroundPosition='1px center';
      }else{
        divider.style.backgroundImage='radial-gradient(circle,#929292 1.25px,transparent 1.35px)';
        divider.style.backgroundSize='7px 3px';
        divider.style.backgroundPosition='-2.5px center';
      }
      divider.style.backgroundRepeat='repeat-x';
      const halfLine=parseFloat(style.lineHeight)/2;
      // Keep the dash center just above the following row so it never crosses URL text.
      // A real empty editor row gives the divider a full line-height slot.
      const dividerTop=item.blankRow ? item.top : item.top-(item.wall?8:halfLine+1);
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
  if(typeof ResizeObserver==='function')new ResizeObserver(render).observe(editor);
  else window.addEventListener('resize',render,{passive:true});
  return {render,refreshNow};
}};