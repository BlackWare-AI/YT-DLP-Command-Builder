'use strict';
// Link Notes uses a normal-flow preview and the native textarea as the sole editor.
window.NotesUI={attach(editor,options={}) {
  const onCopy=options.onCopy,isEnglish=document.documentElement.lang==='en';
  const field=editor.closest('.notes-field');
  const preview=document.createElement('div');
  preview.className='notes-preview-surface';
  preview.setAttribute('role','textbox');
  preview.setAttribute('aria-label',isEnglish?'Link Notes preview':'Link Notları önizlemesi');
  preview.setAttribute('aria-multiline','true');
  preview.tabIndex=0;
  field.insertBefore(preview,editor);
  field.classList.add('is-preview');
  const routePattern=/(?:https?:\/\/(?:www\.)?instagram\.com\/)?(stories\/([a-z0-9._]+)\/(\d+)|reel\/([a-z0-9_-]+)|(?:reels?|p|tv)\/([a-z0-9_-]+))\/?(?:[?#][^\s)]*)?/ig;
  let renderTimer=0;
  function routeLinks(value) {
    const result=[];let offset=0;
    for(const line of value.split(/\r?\n/)) {
      routePattern.lastIndex=0;let match;
      while((match=routePattern.exec(line))) {
        const raw=match[0];
        if(!Builder.parseNoteUrls(raw,true).length) continue;
        const story=!!match[2],id=story?match[3]:(match[4]||match[5]);
        const username=story?match[2]:null;
        const path=story?username+'/...'+id.slice(-3):(match[4]?'reel/'+id:raw.replace(/^.*?(?:instagram\.com\/)?/i,''));
        result.push({start:offset+match.index,end:offset+match.index+raw.length,raw,text:path,category:story?'stories':'reels'});
      }
      offset+=line.length+1;
    }
    return result;
  }
  function clear(node){while(node.firstChild)node.removeChild(node.firstChild);}
  function appendText(parent,text){if(text)parent.appendChild(document.createTextNode(text));}
  function copyGroup(group,tag) {
    const copied=group.urls.map(value=>{
      try {
        const url=new URL(value),parts=url.pathname.split('/').filter(Boolean);
        if(parts[0]==='stories'&&parts.length>=3)return parts[1]+'/'+parts[2];
        if(parts[0]==='reel'&&parts[1])return 'reel/'+parts[1];
        return value;
      } catch(e){return value;}
    }).join('\n');
    if(onCopy)Promise.resolve(onCopy(copied,tag,group.urls.length)).catch(()=>{});
    else if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(copied).catch(()=>{});
  }
  function enterEdit(start,end) {
    field.classList.remove('is-preview');field.classList.add('is-editing');
    editor.focus({preventScroll:true});
    const a=Math.max(0,Math.min(Number.isInteger(start)?start:editor.value.length,editor.value.length));
    const b=Math.max(a,Math.min(Number.isInteger(end)?end:a,editor.value.length));
    editor.setSelectionRange(a,b);
  }
  function addTag(line,tag,group) {
    const wrap=document.createElement('span');wrap.className='notes-tag-control';
    const chip=document.createElement('button');
    chip.type='button';chip.className='notes-inline-tag'+(group?' notes-tag-copy':'');
    chip.textContent=tag.text;
    if(group) {
      const label=isEnglish?'Copy '+tag.text+' group ('+group.urls.length+' links)':tag.text+' grubundaki '+group.urls.length+' bağlantıyı kopyala';
      chip.setAttribute('aria-label',label);chip.title=label;
      chip.addEventListener('pointerdown',event=>event.preventDefault());
      chip.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();copyGroup(group,tag.text);});
      const caret=document.createElement('span');caret.className='notes-inline-tag-caret-hit';
      caret.setAttribute('aria-label',isEnglish?'Edit '+tag.text+' tag':tag.text+' etiketini düzenle');
      caret.title=isEnglish?'Edit tag':'Etiketi düzenle';
      caret.addEventListener('pointerdown',event=>{event.preventDefault();event.stopPropagation();enterEdit(tag.end,tag.end);});
      wrap.append(chip,caret);
    } else {
      chip.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();enterEdit(tag.start,tag.end);});
      wrap.appendChild(chip);
    }
    line.appendChild(wrap);
  }
  function render() {
    if(renderTimer)clearTimeout(renderTimer);
    renderTimer=setTimeout(renderNow,0);
  }
  function renderNow() {
    renderTimer=0;
    if(!editor.closest('dialog')?.open)return;
    const value=editor.value,analysis=Builder.analyzeNotes(value);
    const links=routeLinks(value),tags=analysis.visualTags||[],groups=analysis.taggedLinkGroups||[];
    const groupByTag=new Map();
    for(const group of groups)if(group.anchors.length)groupByTag.set(group.anchors[0].start,group);
    const lineStarts=[];let offset=0;
    const sourceLines=value.split(/\r?\n/);
    for(const line of sourceLines){lineStarts.push(offset);offset+=line.length+1;}
    const separators=new Map();
    for(const group of analysis.separatorGroups||[]) {
      const index=lineStarts.findIndex(start=>start>=group.offset);
      const key=index<0?sourceLines.length:index;
      if(!separators.has(key))separators.set(key,[]);
      separators.get(key).push(group);
    }
    clear(preview);
    for(let i=0;i<sourceLines.length;i++) {
      const lineText=sourceLines[i],lineStart=lineStarts[i],lineEnd=lineStart+lineText.length;
      const lineDividers=separators.get(i)||[];
      for(const divider of lineDividers)addDivider(preview,divider);
      if(!lineText.trim()&&lineDividers.some(divider=>divider.blankRow))continue;
      const row=document.createElement('div');row.className='notes-preview-line';
      const groupTag=tags.find(tag=>tag.start>=lineStart&&tag.start<lineEnd&&groupByTag.has(tag.start));
      if(groupTag)addTag(row,groupTag,groupByTag.get(groupTag.start));
      const lineLinks=links.filter(link=>link.start>=lineStart&&link.end<=lineEnd);
      const lineTags=tags.filter(tag=>tag.start>=lineStart&&tag.end<=lineEnd);
      const events=[];
      for(const link of lineLinks)events.push({start:link.start,end:link.end,type:'link',item:link});
      for(const tag of lineTags)events.push({start:tag.start,end:tag.end,type:'tag',item:tag});
      events.sort((a,b)=>a.start-b.start);
      let cursor=lineStart;
      for(const event of events) {
        if(event.start<cursor)continue;
        appendText(row,value.slice(cursor,event.start));
        if(event.type==='link') {
          const anchor=document.createElement('span');anchor.className='notes-inline-link';
          anchor.textContent=event.item.text;anchor.tabIndex=0;anchor.setAttribute('role','link');
          anchor.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();enterEdit(event.item.start,event.item.end);});
          anchor.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();enterEdit(event.item.start,event.item.end);}});
          row.appendChild(anchor);cursor=event.end;
        } else cursor=event.end;
      }
      appendText(row,value.slice(cursor,lineEnd));
      if(!row.childNodes.length)row.appendChild(document.createTextNode('\u00a0'));
      preview.appendChild(row);
    }
    for(const divider of separators.get(sourceLines.length)||[])addDivider(preview,divider);
  }
  function addDivider(parent,item) {
    const divider=document.createElement('div');
    divider.className='notes-group-divider'+(item.wall?' notes-section-wall':'')+(item.gap?' notes-tag-group-gap':'');
    divider.setAttribute('aria-hidden','true');
    if(!item.wall){const count=document.createElement('span');count.className='notes-group-count';count.textContent=String(item.count);divider.appendChild(count);}
    parent.appendChild(divider);
  }
  preview.addEventListener('click',event=>{
    if(event.target.closest('.notes-inline-tag,.notes-inline-tag-caret-hit,.notes-inline-link'))return;
    const row=event.target.closest('.notes-preview-line');
    const rows=Array.from(preview.querySelectorAll('.notes-preview-line'));
    const index=row?rows.indexOf(row):rows.length-1;
    const starts=[];let pos=0;
    for(const line of editor.value.split(/\r?\n/)){starts.push(pos);pos+=line.length+1;}
    const caret=starts[Math.max(0,index)]??editor.value.length;
    enterEdit(caret,caret);
  });
  preview.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();enterEdit(0,0);}});
  editor.addEventListener('focus',()=>{field.classList.remove('is-preview');field.classList.add('is-editing');});
  editor.addEventListener('blur',()=>{field.classList.remove('is-editing');field.classList.add('is-preview');renderNow();});
  editor.addEventListener('input',render);
  if(typeof ResizeObserver==='function')new ResizeObserver(render).observe(field);
  else window.addEventListener('resize',render,{passive:true});
  const dialog=editor.closest('dialog');
  if(dialog&&typeof MutationObserver==='function')new MutationObserver(()=>{if(dialog.open)renderNow();}).observe(dialog,{attributes:true,attributeFilter:['open']});
  return {render,refreshNow:renderNow,enterEdit};
}};