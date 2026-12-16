'use strict';
// Native textarea retains editing, IME, selection and clipboard behavior.
window.NotesUI={attach(editor,options={}) {
  const onCopy=options.onCopy,isEnglish=document.documentElement.lang==='en';
  const layer=document.createElement('div');
  layer.className='notes-separator-layer';layer.setAttribute('aria-hidden','true');editor.after(layer);
  let frame=0,renderTimer=0,positions=[],measuredValue=null,measuredGeometry='';
  const routeCandidate=/(?:^|\s|\()(?:(?:https?:\/\/)?(?:www\.)?instagram\.com\/)?(?:stories|reels?|p|tv)\//i;
  function scroll(){for(let i=0;i<layer.children.length;i++)layer.children[i].style.transform='translateY('+(positions[i]-editor.scrollTop)+'px)';}
  function measure(){
    frame=0;
    if(!editor.closest('dialog').open||!editor.clientWidth){measuredValue=null;return;}
    const style=getComputedStyle(editor),value=editor.value;
    const geometry=[editor.clientWidth,style.font,style.lineHeight,style.padding,style.letterSpacing].join('\u0000');
    if(value===measuredValue&&geometry===measuredGeometry){scroll();return;}
    measuredValue=value;measuredGeometry=geometry;layer.textContent='';positions=[];
    if(!routeCandidate.test(value))return;
    const groups=Builder.noteSeparatorGroups(value),tags=Builder.noteVisualTags(value),copyGroups=Builder.noteTaggedLinkGroups(value,tags);
    if(!groups.length&&!tags.length)return;
    const mirror=document.createElement('div');
    Object.assign(mirror.style,{position:'fixed',left:'-10000px',top:'0',visibility:'hidden',boxSizing:'border-box',
      width:editor.clientWidth+'px',whiteSpace:'pre-wrap',overflowWrap:'break-word',font:style.font,
      lineHeight:style.lineHeight,letterSpacing:style.letterSpacing,wordSpacing:style.wordSpacing,
      tabSize:style.tabSize,padding:style.padding,border:'0'});
    const operations=tags.map(tag=>({kind:'tag',offset:tag.start,end:tag.end,text:tag.text}))
      .concat(groups.map(group=>({kind:'divider',offset:group.offset,afterEnd:group.afterEnd,count:group.count,wall:group.wall})))
      .sort((a,b)=>a.offset-b.offset||(a.kind==='tag'?-1:1));
    let previous=0;const markers=[],tagMarkers=[];
    for(const operation of operations){
      mirror.append(document.createTextNode(value.slice(previous,operation.offset)));
      if(operation.kind==='tag'){
        const marker=document.createElement('span');marker.textContent=operation.text;
        Object.assign(marker.style,{font:style.font,letterSpacing:style.letterSpacing,wordSpacing:style.wordSpacing});
        mirror.append(marker);tagMarkers.push({marker,text:operation.text,start:operation.offset});previous=operation.end;
      }else{
        if(operation.afterEnd&&!/[\r\n]$/.test(value))mirror.append(document.createTextNode('\n'));
        const marker=document.createElement('span');marker.textContent='\u200b';mirror.append(marker);
        markers.push({marker,count:operation.count,wall:operation.wall});previous=operation.offset;
      }
    }
    mirror.append(document.createTextNode(value.slice(previous)));document.body.append(mirror);
    const mirrorRect=mirror.getBoundingClientRect();
    const measuredTags=tagMarkers.map(item=>({text:item.text,start:item.start,rect:item.marker.getBoundingClientRect()}));
    const measuredDividers=markers.map(item=>({count:item.count,wall:item.wall,top:item.marker.getBoundingClientRect().top-mirrorRect.top}));
    mirror.remove();
    const borderLeft=parseFloat(style.borderLeftWidth)||0,borderTop=parseFloat(style.borderTopWidth)||0;
    for(const item of measuredTags){
      const chip=document.createElement('span');chip.className='notes-inline-tag';chip.textContent=item.text;
      const top=item.rect.top-mirrorRect.top+borderTop-1+(item.rect.height-14)/2;
      const left=item.rect.left-mirrorRect.left+borderLeft-3;
      Object.assign(chip.style,{left:left+'px',top:'0px',width:(item.rect.width+4)+'px'});layer.append(chip);positions.push(top);
      const group=copyGroups.find(candidate=>candidate.anchors[0]?.start===item.start);
      if(group) {
        const copy=document.createElement('button');copy.type='button';copy.className='notes-tag-copy';
        const copyLabel=isEnglish ? 'Copy '+item.text+' group ('+group.urls.length+' links)' : item.text+' grubundaki '+group.urls.length+' bağlantıyı kopyala';
        copy.setAttribute('aria-label',copyLabel);
        copy.title=isEnglish ? copyLabel : item.text+' grubunu kopyala ('+group.urls.length+' bağlantı)';
        copy.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h2"/></svg>';
        Object.assign(copy.style,{left:(item.rect.right-mirrorRect.left+borderLeft+2)+'px',top:'0px'});
        copy.addEventListener('pointerdown',event=>event.preventDefault());
        copy.addEventListener('click',event=>{
          event.preventDefault();event.stopPropagation();
          const value=group.urls.join('\n');
          if(onCopy) Promise.resolve(onCopy(value,item.text,group.urls.length)).catch(()=>{});
          else if(navigator.clipboard?.writeText) navigator.clipboard.writeText(value).catch(()=>{});
        });
        layer.append(copy);positions.push(top-1);
      }
    }
    for(const item of measuredDividers){
      const divider=document.createElement('div');divider.className='notes-group-divider'+(item.wall?' notes-section-wall':'');
      divider.textContent=item.wall?'':'- '.repeat(256);
      Object.assign(divider.style,{left:style.paddingLeft,right:style.paddingRight,height:style.lineHeight,
        lineHeight:style.lineHeight,font:style.font,fontWeight:'700',letterSpacing:'.35px'});
      if(!item.wall){const count=document.createElement('span');count.className='notes-group-count';count.textContent=String(item.count);divider.append(count);}
      layer.append(divider);positions.push(item.top);
    }
    scroll();
  }
  function render(){
    if(renderTimer)clearTimeout(renderTimer);
    renderTimer=setTimeout(()=>{renderTimer=0;if(!frame)frame=requestAnimationFrame(measure);},320);
  }
  function refreshNow(){
    if(renderTimer)clearTimeout(renderTimer);renderTimer=0;
    if(frame)cancelAnimationFrame(frame);frame=0;
    measuredValue=null;measuredGeometry='';
    layer.textContent='';positions=[];
    measure();
  }
  editor.addEventListener('scroll',scroll,{passive:true});
  if(typeof ResizeObserver==='function')new ResizeObserver(render).observe(editor);
  else window.addEventListener('resize',render,{passive:true});
  return {render,refreshNow};
}};