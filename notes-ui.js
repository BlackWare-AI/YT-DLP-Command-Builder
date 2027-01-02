'use strict';
const INLINE_PAIR_SEPARATOR = /^[ \t]*(?:(?:[ASV](?:X[0-9]?|[0-9]{0,2})|SClip|V\+S|VS2s)[ \t]*)?\r?\n[ \t]*$/i;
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
  let renderTimer=0,renderedValue=null;
  let rememberedPreviewScrollTop=0,rememberedPreviewScrollLeft=0,editStartPreviewScrollTop=0,editStartPreviewScrollLeft=0,editorScrollSyncReady=true,previewScrollSyncReady=true;
  function appendText(parent,text){if(text)parent.appendChild(document.createTextNode(text));}
  // Row-level clicks should land at the first visible character, not on the hidden
  // "stories/" route prefix. Link clicks still select the complete original source.
  function previewCaretStart(item) {
    if(!item||item.category!=='stories')return item?item.start:0;
    const raw=String(item.raw||''),lower=raw.toLowerCase();
    const pathIndex=lower.lastIndexOf('/stories/');
    if(pathIndex>=0)return item.start+pathIndex+'/stories/'.length;
    if(lower.startsWith('stories/'))return item.start+'stories/'.length;
    return item.start;
  }
  let pairMeasureContext=null;
  function measurePreviewText(text) {
    if(!pairMeasureContext)pairMeasureContext=document.createElement('canvas').getContext('2d');
    if(!pairMeasureContext)return String(text).length*8;
    const style=getComputedStyle(preview);
    pairMeasureContext.font=style.fontStyle+' '+style.fontWeight+' '+style.fontSize+' '+style.fontFamily;
    return pairMeasureContext.measureText(String(text)).width;
  }
  function createInlineLink(item,paired=false) {
    const anchor=document.createElement('span');
    anchor.className='notes-inline-link';
    anchor.tabIndex=0;anchor.setAttribute('role','link');
    anchor.__notesItem=item;
    const label=String(item.text);
    const match=item.category==='stories' ? label.match(/^(.*?)[ \t]*\/[ \t]*\.\.\.[ \t]*([0-9]{1,3})$/) : null;
    if(match) {
      anchor.classList.add('notes-inline-story-split');
      const prefix=document.createElement('span');prefix.className='notes-inline-link-prefix';
      const suffix=document.createElement('span');suffix.className='notes-inline-link-suffix';
      prefix.textContent=match[1].replace(/[ \t]+$/,'');
      suffix.textContent='/…'+match[2];
      anchor.append(prefix,suffix);
    } else anchor.textContent=item.text;
    anchor.addEventListener('click',event=>{
      event.preventDefault();event.stopPropagation();
      const current=anchor.__notesItem;
      if(current)enterEdit(current.start,current.end);
    });
    anchor.addEventListener('keydown',event=>{
      if(event.key==='Enter'||event.key===' ') {
        event.preventDefault();
        const current=anchor.__notesItem;
        if(current)enterEdit(current.start,current.end);
      }
    });
    return anchor;
  }
  function createInlinePair(items) {
    const pair=document.createElement('span');pair.className='notes-inline-pair';
    const left=createInlineLink(items[0],true),right=createInlineLink(items[1],true);
    const separator=document.createElement('span');
    separator.className='notes-inline-separator';separator.textContent=' · ';
    pair.append(left,separator,right);
    pair.__notesItems=items;
    return pair;
  }
  function layoutInlinePairs() {
    for(const pair of preview.querySelectorAll('.notes-inline-pair')) {
      const row=pair.closest('.notes-preview-line');
      if(!row)continue;
      row.classList.remove('notes-preview-paired','notes-preview-paired-tagged');
      pair.classList.remove('notes-inline-pair-active');
      pair.style.removeProperty('width');
      pair.style.removeProperty('flex');
      const links=Array.from(pair.querySelectorAll('.notes-inline-link'));
      const separators=pair.querySelector('.notes-inline-separator');
      if(links.length!==2||!separators)continue;
      for(const link of links) {
        link.style.removeProperty('width');
        link.style.removeProperty('flex');
        const prefix=link.querySelector('.notes-inline-link-prefix');
        const suffix=link.querySelector('.notes-inline-link-suffix');
        if(prefix){prefix.style.removeProperty('width');prefix.style.removeProperty('max-width');}
        if(suffix)suffix.style.removeProperty('width');
      }
      const rowWidth=row.clientWidth;
      if(!rowWidth)continue;
      const tags=Array.from(row.querySelectorAll(':scope > .notes-tag-control'));
      const tagReserve=tags.reduce((sum,tag)=>{
        const style=getComputedStyle(tag);
        return sum+tag.getBoundingClientRect().width+(parseFloat(style.marginLeft)||0)+(parseFloat(style.marginRight)||0);
      },0);
      const available=Math.max(0,rowWidth-tagReserve);
      const details=links.map(link=>{
        const prefix=link.querySelector('.notes-inline-link-prefix');
        const suffix=link.querySelector('.notes-inline-link-suffix');
        const prefixText=prefix?prefix.textContent:link.textContent;
        const suffixText=suffix?suffix.textContent:'';
        return {prefix,suffix,prefixWidth:measurePreviewText(prefixText),suffixWidth:measurePreviewText(suffixText)};
      });
      const separatorWidth=measurePreviewText(separators.textContent);
      const fullWidths=details.map(item=>item.prefixWidth+item.suffixWidth);
      // Font metrics can differ slightly from the WebView's inline layout. If
      // either URL has already wrapped, the pair is overflowing even when the
      // canvas estimate says it fits.
      const wrappedBeforeLayout=links.some(link=>{
        const prefixNode=link.querySelector('.notes-inline-link-prefix');
        const suffixNode=link.querySelector('.notes-inline-link-suffix');
        const prefixRect=prefixNode?prefixNode.getBoundingClientRect():null;
        const suffixRect=suffixNode?suffixNode.getBoundingClientRect():null;
        // A split Story link intentionally has two inline fragments; only treat
        // it as wrapped when the ID suffix moves to another visual line.
        return !!(prefixRect&&suffixRect&&(
          Math.abs(prefixRect.top-suffixRect.top)>0.5 || suffixRect.left<prefixRect.right-0.5
        ));
      });
      if(fullWidths[0]+fullWidths[1]+separatorWidth<=available+0.5&&!wrappedBeforeLayout)continue;

      const prefixSpace=Math.max(0,available-separatorWidth-details[0].suffixWidth-details[1].suffixWidth);
      const shorter=fullWidths[0]<=fullWidths[1]?0:1;
      const longer=1-shorter;
      const ellipsisWidth=measurePreviewText('…');
      const clearlyShorter=fullWidths[shorter]<=fullWidths[longer]*0.75;
      const canKeepShort=fullWidths[shorter]+separatorWidth+details[longer].suffixWidth+ellipsisWidth<=available;
      let prefixWidths;
      if(clearlyShorter&&canKeepShort) {
        const keep=Math.min(details[shorter].prefixWidth,prefixSpace);
        prefixWidths=[];
        prefixWidths[shorter]=keep;
        prefixWidths[longer]=Math.max(0,prefixSpace-keep);
      } else {
        const balanced=prefixSpace/2;
        prefixWidths=[balanced,balanced];
      }

      row.classList.add('notes-preview-paired');
      if(tags.length)row.classList.add('notes-preview-paired-tagged');
      pair.classList.add('notes-inline-pair-active');
      pair.style.width=available+'px';
      pair.style.flex='0 0 '+available+'px';
      for(let index=0;index<links.length;index++) {
        const prefixWidth=prefixWidths[index],suffixWidth=details[index].suffixWidth;
        links[index].style.width=(prefixWidth+suffixWidth)+'px';
        links[index].style.flex='0 0 '+(prefixWidth+suffixWidth)+'px';
        if(details[index].prefix)details[index].prefix.style.maxWidth=prefixWidth+'px';
        if(details[index].suffix)details[index].suffix.style.width=suffixWidth+'px';
      }
    }
  }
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
    rememberedPreviewScrollTop=preview.scrollTop;
    rememberedPreviewScrollLeft=preview.scrollLeft;
    editStartPreviewScrollTop=rememberedPreviewScrollTop;
    editStartPreviewScrollLeft=rememberedPreviewScrollLeft;
    previewScrollSyncReady=false;
    editorScrollSyncReady=false;
    field.classList.remove('is-preview');field.classList.add('is-editing');
    editor.focus({preventScroll:true});
    const a=Math.max(0,Math.min(Number.isInteger(start)?start:editor.value.length,editor.value.length));
    const b=Math.max(a,Math.min(Number.isInteger(end)?end:a,editor.value.length));
    editor.setSelectionRange(a,b);
    // Keep the textarea at the preview's visible region. Focusing and moving
    // the caret can otherwise trigger a native scroll-to-caret restoration.
    editor.scrollTop=rememberedPreviewScrollTop;
    editor.scrollLeft=rememberedPreviewScrollLeft;
  }
  function addTag(line,tag,group) {
    const wrap=document.createElement('span');wrap.className='notes-tag-control';
    wrap.__notesTag=tag;wrap.__notesGroup=group;
    const chip=document.createElement('button');
    chip.type='button';chip.className='notes-inline-tag'+(group?' notes-tag-copy':'');
    chip.textContent=tag.text;
    if(group) {
      const label=isEnglish?'Copy '+tag.text+' group ('+group.urls.length+' links)':tag.text+' grubundaki '+group.urls.length+' bağlantıyı kopyala';
      chip.setAttribute('aria-label',label);chip.title=label;
      chip.addEventListener('pointerdown',event=>event.preventDefault());
      chip.addEventListener('click',event=>{
        event.preventDefault();event.stopPropagation();
        const currentTag=wrap.__notesTag||tag;
        copyGroup(wrap.__notesGroup||group,currentTag.text);
      });
      const caret=document.createElement('span');caret.className='notes-inline-tag-caret-hit';
      caret.setAttribute('aria-label',isEnglish?'Edit '+tag.text+' tag':tag.text+' etiketini düzenle');
      caret.title=isEnglish?'Edit tag':'Etiketi düzenle';
      caret.addEventListener('pointerdown',event=>{
        event.preventDefault();event.stopPropagation();
        const currentTag=wrap.__notesTag||tag;
        enterEdit(currentTag.end,currentTag.end);
      });
      wrap.append(chip,caret);
    } else {
      chip.addEventListener('click',event=>{
        event.preventDefault();event.stopPropagation();
        const currentTag=wrap.__notesTag||tag;
        enterEdit(currentTag.start,currentTag.end);
      });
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
    const activeDialog=editor.closest('dialog');
    if(!activeDialog||!activeDialog.open)return;
    const value=editor.value;
    const preserveScrollTop=rememberedPreviewScrollTop;
    const preserveScrollLeft=rememberedPreviewScrollLeft;
    // Multiple callers may request the same preview during one save/cleanup cycle.
    // Keep the existing DOM when its source is unchanged, but remeasure inline
    // pairs because the preview may have been hidden while the editor was active.
    if(value===renderedValue&&preview.childNodes.length) {
      layoutInlinePairs();
      if(field.classList.contains('is-preview')) {
        preview.scrollTop=Math.min(preserveScrollTop,Math.max(0,preview.scrollHeight-preview.clientHeight));
        preview.scrollLeft=Math.min(preserveScrollLeft,Math.max(0,preview.scrollWidth-preview.clientWidth));
        rememberedPreviewScrollTop=preview.scrollTop;
        rememberedPreviewScrollLeft=preview.scrollLeft;
      }
      return;
    }
    const analysis=Builder.analyzeNotes(value);
    const links=analysis.previewLinks||[],tags=analysis.visualTags||[],groups=analysis.taggedLinkGroups||[];
    const sourceLines=value.split(/\r?\n/),lineStarts=[];let offset=0;
    for(const line of sourceLines){
      lineStarts.push(offset);
      offset+=line.length;
      if(offset<value.length) offset+=value.startsWith('\r\n',offset)?2:1;
    }
    const lineIndexFor=position=>{let low=0,high=lineStarts.length;while(low<high){const mid=(low+high)>>1;if(lineStarts[mid]<=position)low=mid+1;else high=mid;}return Math.max(0,low-1);};
    // Resolve preview items by source row once; each rendered row only visits its own entries.
    const lineIndexAtOrAfter=position=>{let low=0,high=lineStarts.length;while(low<high){const mid=(low+high)>>1;if(lineStarts[mid]<position)low=mid+1;else high=mid;}return low;};
    const linksByLine=new Map(),tagsByLine=new Map(),groupsByLine=new Map();
    const indexByLine=(map,index,item)=>{if(!map.has(index))map.set(index,[]);map.get(index).push(item);};
    for(const link of links)indexByLine(linksByLine,lineIndexFor(link.start),link);
    for(const tag of tags)indexByLine(tagsByLine,lineIndexFor(tag.start),tag);
    for(const group of groups)if(group.anchors.length)indexByLine(groupsByLine,lineIndexFor(group.anchors[0].start),group);
    const separatorOffsets=new Set((analysis.separatorGroups||[]).map(group=>group.offset));
    const joinAfter=new Map();
    let inlinePairPosition=0;
    for(let i=0;i+1<links.length;i++) {
      const current=links[i],next=links[i+1];
      const canPair=current.category===next.category &&
        !separatorOffsets.has(next.start) &&
        INLINE_PAIR_SEPARATOR.test(value.slice(current.end,next.start));
      if(!canPair){inlinePairPosition=0;continue;}
      if(inlinePairPosition%2===0)joinAfter.set(lineIndexFor(current.start),{start:current.end,end:next.start});
      inlinePairPosition++;
    }
    const separators=new Map();
    for(const group of analysis.separatorGroups||[]) {
      const key=lineIndexAtOrAfter(group.offset);
      if(!separators.has(key))separators.set(key,[]);
      separators.get(key).push(group);
    }

    // Describe the complete visual sequence, then replace only nodes whose rendered
    // content actually changed. Existing rows can survive upstream offset shifts:
    // their source offsets and interactive targets are refreshed in place below.
    const nextNodes=[];
    const addDividerDescriptor=divider=>{
      const signature=JSON.stringify([divider.offset,divider.count,!!divider.wall,!!divider.gap,!!divider.blankRow]);
      nextNodes.push({
        key:'divider:'+divider.offset+':'+(divider.wall?'wall':'group'),
        signature,
        create:()=>{
          const holder=document.createDocumentFragment();
          addDivider(holder,divider);
          return holder.firstChild;
        }
      });
    };
    let line=0;
    while(line<sourceLines.length) {
      const first=line;let last=line;
      while(joinAfter.has(last)&&last+1<sourceLines.length)last++;
      const rowDividers=separators.get(first)||[];
      for(const divider of rowDividers)addDividerDescriptor(divider);
      // A divider already occupies its reserved blank row. Rendering that
      // empty source line as well doubled the gap after format/section walls.
      if(!sourceLines[first].trim() && rowDividers.some(divider=>divider.blankRow)) {
        line=last+1;
        continue;
      }
      const start=lineStarts[first],end=lineStarts[last]+sourceLines[last].length;
      const rowGroups=[];
      for(let sourceLine=first;sourceLine<=last;sourceLine++) {
        for(const group of groupsByLine.get(sourceLine)||[]) {
          const representative=group.anchors[group.anchors.length-1];
          if(representative)rowGroups.push({tag:representative,group});
        }
      }
      const events=[];
      for(let sourceLine=first;sourceLine<=last;sourceLine++) {
        for(const link of linksByLine.get(sourceLine)||[])
          if(link.start>=start&&link.end<=end)events.push({start:link.start,end:link.end,type:'link',item:link});
        for(const tag of tagsByLine.get(sourceLine)||[])
          if(tag.start>=start&&tag.end<=end)events.push({start:tag.start,end:tag.end,type:'tag',item:tag});
      }
      for(let current=first;current<last;current++) {
        const join=joinAfter.get(current);
        if(join)events.push({start:join.start,end:join.end,type:'separator'});
      }
      const rank={link:0,separator:1,tag:2};events.sort((x,y)=>x.start-y.start||rank[x.type]-rank[y.type]);
      const rowLinks=events.filter(event=>event.type==='link').map(event=>event.item);
      const rowSourceStart=rowLinks.length?previewCaretStart(rowLinks[0]):start;
      const relativeState={
        text:value.slice(start,end),
        lineCount:last-first+1,
        links:rowLinks.map(item=>[item.start-start,item.end-start,item.text,item.category]),
        tags:events.filter(event=>event.type==='tag').map(event=>[event.start-start,event.end-start,event.item.text]),
        separators:events.filter(event=>event.type==='separator').map(event=>[event.start-start,event.end-start]),
        groups:rowGroups.map(item=>[item.tag.text,item.tag.start-start,item.tag.end-start,item.group.urls])
      };
      const signature=JSON.stringify(relativeState);
      const descriptor={
        key:'row:'+first,
        signature,
        create:()=>{
          const row=document.createElement('div');row.className='notes-preview-line';
          row.dataset.sourceStart=String(rowSourceStart);
          for(const item of rowGroups)addTag(row,item.tag,item.group);
          let cursor=start;
          const nonTagEvents=events.filter(event=>event.type!=='tag');
          const paired= rowLinks.length===2 && nonTagEvents.length===3 &&
            nonTagEvents[0].type==='link' && nonTagEvents[1].type==='separator' && nonTagEvents[2].type==='link' &&
            rowLinks[0].category==='stories' && rowLinks[1].category==='stories';
          if(paired) {
            row.classList.add('notes-preview-paired');
            if(rowGroups.length)row.classList.add('notes-preview-paired-tagged');
            appendText(row,value.slice(cursor,nonTagEvents[0].start));
            row.appendChild(createInlinePair(rowLinks));
            cursor=nonTagEvents[2].end;
            for(const event of events) {
              if(event.start<cursor)continue;
              appendText(row,value.slice(cursor,event.start));
              cursor=event.end;
            }
          } else {
            for(const event of events) {
              if(event.start<cursor)continue;
              appendText(row,value.slice(cursor,event.start));
              if(event.type==='link') {
                row.appendChild(createInlineLink(event.item));
                cursor=event.end;
              } else if(event.type==='separator') {
                const dot=document.createElement('span');dot.className='notes-inline-separator';dot.textContent=' · ';
                row.appendChild(dot);cursor=event.end;
              } else cursor=event.end;
            }
          }
          appendText(row,value.slice(cursor,end));
          if(!row.childNodes.length)row.appendChild(document.createTextNode('\u00a0'));
          return row;
        },
        update:row=>{
          row.dataset.sourceStart=String(rowSourceStart);
          const tagControls=row.querySelectorAll('.notes-tag-control');
          for(let index=0;index<tagControls.length;index++) {
            const item=rowGroups[index];
            if(item) {
              tagControls[index].__notesTag=item.tag;
              tagControls[index].__notesGroup=item.group;
            }
          }
          const linkElements=row.querySelectorAll('.notes-inline-link');
          for(let index=0;index<linkElements.length;index++)linkElements[index].__notesItem=rowLinks[index]||null;
        }
      };
      nextNodes.push(descriptor);
      line=last+1;
    }
    for(const divider of separators.get(sourceLines.length)||[])addDividerDescriptor(divider);

    for(let index=0;index<nextNodes.length;index++) {
      const descriptor=nextNodes[index];
      const current=preview.childNodes[index]||null;
      let node=current;
      if(!node||node.__notesRenderKey!==descriptor.key||node.__notesRenderSignature!==descriptor.signature)
        node=descriptor.create();
      if(descriptor.update)descriptor.update(node);
      node.__notesRenderKey=descriptor.key;
      node.__notesRenderSignature=descriptor.signature;
      if(node!==current) {
        if(current)preview.replaceChild(node,current);
        else preview.appendChild(node);
      }
    }
    while(preview.childNodes.length>nextNodes.length)preview.removeChild(preview.lastChild);
    renderedValue=value;
    layoutInlinePairs();
    if(field.classList.contains('is-preview')) {
      preview.scrollTop=preserveScrollTop;
      preview.scrollLeft=preserveScrollLeft;
      // Keep the requested offsets without synchronously reading layout-dependent scroll values.
      rememberedPreviewScrollTop=preserveScrollTop;
      rememberedPreviewScrollLeft=preserveScrollLeft;
    }
  }
  function addDivider(parent,item) {
    const divider=document.createElement('div');
    divider.className='notes-group-divider'+(item.wall?' notes-section-wall':'')+(item.gap?' notes-tag-group-gap':'');
    divider.setAttribute('aria-hidden','true');
    if(!item.wall){const count=document.createElement('span');count.className='notes-group-count';count.textContent=String(item.count);divider.appendChild(count);}
    parent.appendChild(divider);
  }
  preview.addEventListener('scroll',()=>{
    if(field.classList.contains('is-editing')||!previewScrollSyncReady)return;
    rememberedPreviewScrollTop=preview.scrollTop;
    rememberedPreviewScrollLeft=preview.scrollLeft;
  },{passive:true});
  preview.addEventListener('click',event=>{
    if(event.target.closest('.notes-inline-tag,.notes-inline-tag-caret-hit,.notes-inline-link'))return;
    const row=event.target.closest('.notes-preview-line')||Array.from(preview.querySelectorAll('.notes-preview-line')).at(-1);
    const caret=row?Number(row.dataset.sourceStart):editor.value.length;
    const sourceOffset=Number.isFinite(caret)?caret:editor.value.length;
    enterEdit(sourceOffset,sourceOffset);
  });
  preview.addEventListener('wheel',()=>{previewScrollSyncReady=true;},{passive:true});
  preview.addEventListener('touchstart',()=>{previewScrollSyncReady=true;},{passive:true});
  preview.addEventListener('touchmove',()=>{previewScrollSyncReady=true;},{passive:true});
  preview.addEventListener('pointerdown',()=>{previewScrollSyncReady=true;},{passive:true});
  preview.addEventListener('keydown',event=>{
    if(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(event.key))previewScrollSyncReady=true;
    if(event.key==='Enter'||event.key===' '){event.preventDefault();enterEdit(0,0);}
  });
  editor.addEventListener('scroll',()=>{
    if(!field.classList.contains('is-editing')||!editorScrollSyncReady)return;
    rememberedPreviewScrollTop=editor.scrollTop;
    rememberedPreviewScrollLeft=editor.scrollLeft;
  },{passive:true});
  // Focusing the textarea can scroll it to the caret without user input.
  // Do not let that automatic adjustment overwrite the preview's saved offset.
  // Only explicit scrolling gestures enable editor-to-preview synchronization.
  const enableEditorScrollSync=()=>{editorScrollSyncReady=true;};
  editor.addEventListener('wheel',enableEditorScrollSync,{passive:true});
  editor.addEventListener('touchstart',enableEditorScrollSync,{passive:true});
  editor.addEventListener('touchmove',enableEditorScrollSync,{passive:true});
  editor.addEventListener('pointerdown',enableEditorScrollSync,{passive:true});
  editor.addEventListener('focus',()=>{
    editorScrollSyncReady=false;previewScrollSyncReady=false;
    if(field.classList.contains('is-preview')) {
      rememberedPreviewScrollTop=preview.scrollTop;
      rememberedPreviewScrollLeft=preview.scrollLeft;
    }
    field.classList.remove('is-preview');field.classList.add('is-editing');
  });
  editor.addEventListener('blur',()=>{
    field.classList.remove('is-editing');field.classList.add('is-preview');
    // The editor can retain the last visible offset even if a delayed
    // preview scroll event has not updated the remembered coordinates yet.
    const restoreTop=editorScrollSyncReady?rememberedPreviewScrollTop:editStartPreviewScrollTop;
    const restoreLeft=editorScrollSyncReady?rememberedPreviewScrollLeft:editStartPreviewScrollLeft;
    preview.scrollTop=restoreTop;
    preview.scrollLeft=restoreLeft;
    renderNow();
    // The browser may apply the editor's pending focus/scroll adjustment after
    // blur handlers run. Restore once layout has settled, clamped to new bounds.
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      // Wait through the browser's focus/blur scroll restoration and the
      // resulting layout pass before applying the saved preview coordinates.
      preview.scrollTop=Math.min(restoreTop,Math.max(0,preview.scrollHeight-preview.clientHeight));
      preview.scrollLeft=Math.min(restoreLeft,Math.max(0,preview.scrollWidth-preview.clientWidth));
      rememberedPreviewScrollTop=preview.scrollTop;
      rememberedPreviewScrollLeft=preview.scrollLeft;
    }));
  });
  editor.addEventListener('input',render);
  let pairLayoutTimer=0;
  window.addEventListener('resize',()=>{
    if(pairLayoutTimer)return;
    pairLayoutTimer=setTimeout(()=>{
      pairLayoutTimer=0;
      layoutInlinePairs();
    },0);
  },{passive:true});
  // The dialog opener and every editor mutation already request a render.
  // A second open-attribute observer duplicates the first analysis on Android WebView.
  return {render,refreshNow:renderNow,enterEdit};
}};