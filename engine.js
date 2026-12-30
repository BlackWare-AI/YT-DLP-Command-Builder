/* Pure command construction. No DOM, network or platform dependencies. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Builder = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const defaults = Object.freeze({engine:'experimental', mode:'av',
    folder:'$HOME/storage/shared/Download/Apps/YT-DLPTemp',
    cookies:'$HOME/storage/shared/Download/Apps/YT-DLPTemp/cookies.txt',
    frameTime:'0.5', frameCustomTime:'',
    requests:'2', min:'6', max:'16', thumb:true, overwrite:true, copyAction:'clipboard'});
  function normalizeSettings(settings, schema) {
    const result = {...defaults, ...settings};
    if (schema !== 2 && schema !== 3 && result.mode === 'video') result.mode = 'av';
    if (schema === 2 && result.mode === 'frame') result.mode = 'frame_sclip';
    delete result.audioFormat;
    delete result.frameOutput;
    if (!['0.5','1.0','custom'].includes(result.frameTime)) result.frameTime='0.5';
    return result;
  }
  // Escape every expansion-sensitive character inside a double-quoted argument.
  const quote = value => '"' + String(value).replace(/[\\"$`]/g, c => '\\' + c) + '"';
  function shellPath(value) {
    const s = String(value).trim();
    if (/[\x00-\x1f\x7f]/.test(s) || !/^(?:\/|\$HOME(?:\/|$))/.test(s))
      throw Error('Yol / veya $HOME/ ile başlamalı; content:// adresi kullanılamaz.');
    // Only the leading HOME is expanded; user-supplied dollars remain literal.
    return s.startsWith('$HOME') ? '"$HOME' + quote(s.slice(5)).slice(1) : quote(s);
  }
  function engineExecutable(engine) {
    return engine==='normal' ? 'yt-dlp' : shellPath('$HOME/yt-dlp-0xvd/bin/yt-dlp');
  }
  const reservedProfiles = new Set(['accounts','settings','explore','direct','about','legal','developer','developers','web','challenge','oauth','api','emails','directory','reels','reel','stories','p','tv']);
  function collectionKindFromPath(path) {
    if (/^\/stories\/[\w.]+$/.test(path)) return 'stories';
    if (/^\/p\/[\w-]+$/.test(path)) return 'post';
    if (/^\/[\w.]+$/.test(path) && !reservedProfiles.has(path.slice(1).toLowerCase())) return 'profile';
    return null;
  }
  function collectionKind(url) { return collectionKindFromPath(new URL(url).pathname); }
  function selectionSpec(selection) {
    const values = {};
    for (const key of ['only','after','before']) {
      const raw = (selection || {})[key];
      const value = raw === undefined || raw === null ? '' : String(raw).trim();
      if (value && (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) >= Number.MAX_SAFE_INTEGER))
        throw Error('Öğe sırası 1 veya daha büyük bir tam sayı olmalı.');
      values[key] = value ? Number(value) : null;
    }
    if (values.only !== null) {
      if (values.after !== null || values.before !== null) throw Error('Yalnızca sıra ile sonrası/öncesi birlikte kullanılamaz.');
      return String(values.only);
    }
    if (values.after === null && values.before === null) return null;
    const start = values.after === null ? 1 : values.after + 1;
    const end = values.before === null ? null : values.before - 1;
    if (end !== null && end < start) throw Error('Sonrası/öncesi arasında seçilecek öğe yok.');
    return start + ':' + (end === null ? '' : end);
  }
  // Clean only Instagram URL tokens, preserving all surrounding free-form notes.
  const formatOnlyLine = /^(?:v\+\s*s|v\d+(?:s|sec)?|sclip|vs[a-z0-9]{0,3}|[vs][a-z0-9]{0,3})(?:\s*[:(].*)?$/i;
  const bareUsernameLine = /^(\s*)@?([a-z0-9._]{1,30})(.*)$/i;
  function normalizeBareUsernames(text) {
    return String(text).replace(/^([^\r\n]*)$/gm, line => {
      const match = line.match(bareUsernameLine);
      if (!match || formatOnlyLine.test(match[2]) || match[2].startsWith('.') || match[2].endsWith('.') || match[2].includes('..')) return line;
      const suffix=match[3];
      const storyIdSuffix=/^\/\d+(?:\s+.*)?$/.test(suffix);
      const formatSuffix=/^\s+(?:v\+\s*s|[vs][a-z0-9]*)(?:\b|(?=\())/i.test(suffix);
      if (suffix && !storyIdSuffix && !formatSuffix) return line;
      return match[1] + 'https://www.instagram.com/stories/' + match[2] + suffix;
    });
  }
  function expandInstagramUrls(text) {
    return String(text)
      .replace(/(^|[\s(])((?:www\.)?instagram\.com\/)/gi, '$1https://$2')
      .replace(/(^|[\s(])((?:stories\/[\w.]+(?:\/\d+)?|(?:reel|p|tv)\/[\w-]+)\/?)(?=$|[\s),;.!?])/gi, '$1https://www.instagram.com/$2')
      .replace(/(^|[\s(])([a-z0-9._]+\/\d+)(?=$|[\s),;.!?])/gi, '$1https://www.instagram.com/stories/$2');
  }
  function compactInstagramUrls(text, profileAsStory=true) {
    return String(text).replace(/https?:\/\/(?:(?!https?:\/\/)[^\s<>"'])+/gi, (token,offset,source) => {
      if(!/^https?:\/\/(?:www\.)?instagram\.com(?=\/|$)/i.test(token)) return token;
      const clean=token.replace(/[?#].*$/, '').replace(/\/+$/, '');
      let path=clean.replace(/^https?:\/\/(?:www\.)?instagram\.com\/?/i, '').replace(/^\/+/, '');
      // Pasted profile URLs keep the Story-account shortcut. Manual Link Notes
      // preserve the explicit profile path instead of inventing a Stories route.
      if (path && !/^(?:stories|reel|p|tv)\//i.test(path))
        path=profileAsStory ? 'stories/'+path : 'instagram.com/'+path;
      return path+(/^https?:\/\//i.test(source.slice(offset+token.length))?'\n':'');
    });
  }

  function separateNoteLinks(text) {
    const route=/(^|[\s(])((?:stories\/[a-z0-9._]+(?:\/\d+)?|[a-z0-9._]+\/\d+|(?:reel|p|tv)\/[a-z0-9_-]+|(?:www\.)?instagram\.com\/[a-z0-9._]+)\/?)/gi;
    return String(text).replace(route,(match,space,link,offset,whole)=>{
      const lineStart=Math.max(whole.lastIndexOf('\n',offset-1),whole.lastIndexOf('\r',offset-1))+1;
      if(offset===0 || !whole.slice(lineStart,offset).trim()) return space+link;
      return '\n'+(space==='(' ? '(' : '')+link;
    });
  }

  function noteFormatTag(line) {
    // Known download-format annotations remain group boundaries. Only compact
    // A/S/V labels are rendered as visual copy pills by noteVisualTags().
    const match=String(line).match(/^\s*(?:https?:\/\/(?:www\.)?instagram\.com\/)?(?:stories\/[a-z0-9._]+(?:\/[a-z0-9_-]+)?|[a-z0-9._]+\/\d+|[a-z0-9._]+\/\d+|(?:reel|p|tv)\/[a-z0-9_-]+|(?:www\.)?instagram\.com\/[a-z0-9._]+)\s+(v\+\s*s|sclip|vs2s|vxx|v[0-9]{1,2}s|[ASV](?:x[0-9]?|r|[0-9]{1,2}s?)?)(?=$|\s|[(:])/i);
    return match ? match[1].toLowerCase().replace(/\s+/g,'') : null;
  }

  function groupTaggedNotes(text) {
    const lines=String(text).split(/\r?\n/), tags=new Map(), slots=[];
    for(let i=0;i<lines.length;i++) {
      const tag=noteFormatTag(lines[i]);
      if(tag===null) continue;
      if(!tags.has(tag)) tags.set(tag,tags.size);
      slots.push({index:i,tag,order:slots.length,line:lines[i]});
    }
    const indexes=slots.map(item=>item.index);
    slots.sort((a,b)=>tags.get(a.tag)-tags.get(b.tag)||a.order-b.order);
    for(let i=0;i<slots.length;i++) lines[indexes[i]]=slots[i].line;
    return lines.join('\n');
  }
  // Content categories stay independent of download-format annotations (V, S, V7, VR, etc.).
  // Non-Story Instagram content (Reels, posts and TV) always belongs in the upper group.
  function noteCategory(line) {
    const link=noteLink(line);
    if(!link) return null;
    const path=new URL(link).pathname.toLowerCase();
    if(path.startsWith('/stories/')) return 'stories';
    if(/^\/(?:reel|p|tv)\//.test(path)) return 'reels';
    return null;
  }
  function sortNoteCategories(text) {
    const lines=String(text).split(/\r?\n/),slots=[],links=[];
    for(let i=0;i<lines.length;i++) {
      const category=noteCategory(lines[i]);
      if(category) {
        slots.push(i);
        links.push({category,line:lines[i],order:links.length});
      }
    }
    links.sort((a,b)=>(a.category===b.category ? 0 : a.category==='reels' ? -1 : 1) || a.order-b.order);
    for(let i=0;i<slots.length;i++) lines[slots[i]]=links[i].line;
    return lines.join('\n');
  }
  function cleanNoteText(text, profileAsStory) {
    return sortNoteCategories(groupTaggedNotes(separateNoteLinks(
      compactInstagramUrls(expandInstagramUrls(text),profileAsStory))));
  }
  // Pasted profile URLs keep the established Story-account shortcut.
  function cleanNoteUrls(text) { return cleanNoteText(text,true); }
  // Manually typed Link Notes stay literal unless the user enters an explicit route.
  // Legacy cleaner keeps the explicit bare-username Story-account shortcut.
  function cleanNotes(text) { return cleanNoteUrls(normalizeBareUsernames(text)); }
  // The live Link Notes editor uses this variant so manual text is never promoted to a Story URL.
  function cleanManualNotes(text) {
    return cleanNoteText(text,false).replace(/(^|[\s(])stories\/([a-z0-9._]+)(?:\/(\d+))?(?=$|[\s),;.!?])/gi,(_,prefix,user,id)=>prefix+user+(id?'/'+id:''));
  }
  // These helpers never read command history: a daily archive contains only notes.
  function noteLink(line) {
    const urls=parseNoteUrls(line,true);
    if(!urls.length) return null;
    return urls[0].replace(/(\/stories\/)([^/]+)/i,(_,prefix,user)=>prefix+user.toLowerCase());
  }

  // Archive only explicit Instagram routes and format tags; editor prose stays in notes.
  function dailyNoteRows(text) {
    const rows=[];
    const tag=/^(?:v\+\s*s|v\d+(?:s|sec)?|sclip|vs[a-z0-9]{0,3}|[vs][a-z0-9]{0,3})(?=$|[\s(:])/i;
    for(const line of cleanNoteText(text || '',false).split(/\r?\n/)) {
      const value=line.trim();
      const route=value.match(/^\(?((?:stories\/[a-z0-9._]+(?:\/\d+)?|[a-z0-9._]+\/\d+|(?:reel|p|tv)\/[a-z0-9_-]+|(?:www\.)?instagram\.com\/[a-z0-9._]+))\/?\)?(?=$|[\s,;])/i);
      if(route && noteLink(route[1])) {
        const annotation=value.slice(route[0].length).trim().match(tag);
        rows.push(route[1]+(annotation ? ' '+annotation[0].replace(/\s+/g,'') : ''));
      } else {
        const annotation=value.match(tag);
        if(annotation && annotation[0].length===value.length) rows.push(value.replace(/\s+/g,''));
      }
    }
    return rows;
  }
  function mergeDailyNotes(previous,current) {
    const entries=new Map();
    for(const text of [previous,current]) {
      let item=null;
      for(const line of dailyNoteRows(text)) {
        const link=noteLink(line);
        if(link) {
          item={key:link,lines:[line]};
          // Map insertion order keeps the first position; the newest annotation wins.
          entries.set(link,item);
        } else if(item) item.lines.push(line);
        else entries.set('tag:'+line.toLowerCase(),{lines:[line]});
      }
    }
    return sortNoteCategories(groupTaggedNotes(Array.from(entries.values(),item=>item.lines.join('\n')).join('\n'))).trim();
  }
  function spaceNoteGroups(text) {
    let lines=String(text).split('\n');
    // Reserve exactly one empty editor row for the static Reels/Stories divider.
    // The divider is visual-only; no dash characters are added to note text.
    const firstStory=lines.findIndex(line=>noteCategory(line)==='stories');
    let lastReel=-1;
    for(let i=0;i<firstStory;i++) if(noteCategory(lines[i])==='reels') lastReel=i;
    if(firstStory>=0 && lastReel>=0) {
      let gapStart=firstStory;
      while(gapStart>lastReel+1 && !lines[gapStart-1].trim()) gapStart--;
      lines.splice(gapStart,firstStory-gapStart,'');
    }
    // Normalize only whitespace between adjacent links of the same category.
    // Keep the single-row boundary gap between Reels and Stories.
    const rows=lines.filter((line,i)=>{
      if(line.trim()) return true;
      let before=i-1,after=i+1;
      while(before>=0 && !lines[before].trim()) before--;
      while(after<lines.length && !lines[after].trim()) after++;
      if(before<0 || after>=lines.length || !noteLink(lines[before]) || !noteLink(lines[after])) return true;
      if(noteCategory(lines[before])!==noteCategory(lines[after])) return true;
      // Empty rows between links in the same category are removed.
      // A format-tag change is re-spaced below; the Reels/Stories boundary stays intact.
      return false;
    });
    // Reserve one empty row for each format-tag change; the section boundary above
    // already owns its row, so adjacent Reels/Stories transitions are not duplicated.
    // Existing section-boundary rows are reused rather than duplicated.
    const result=[];let tag=null;
    for(const line of rows) {
      const next=noteFormatTag(line);
      if(next!==null) {
        if(tag!==null && next!==tag && result.length && result[result.length-1].trim()) result.push('');
        tag=next;
      }
      result.push(line);
    }
    // Keep one real empty editor row after the final tagged link group so its
    // closing divider occupies the same reserved row as every other group.
    while(result.length && !result[result.length-1].trim()) result.pop();
    if(result.length && (noteFormatTag(result[result.length-1])!==null ||
        (tag!==null && noteCategory(result[result.length-1])==='stories'))) result.push('');
    return result.join('\n');
  }
  function noteSeparatorGroups(text) {
    const source=String(text),groups=[];
    let position=0,tag=null,blank=null,count=0,category=null,terminalBlank=null;
    for(const line of source.split('\n')) {
      const next=noteFormatTag(line),nextCategory=noteCategory(line);
      const sectionBoundary=category==='reels' && nextCategory==='stories';
      const tagBoundary=next!==null && tag!==null && next!==tag;
      if(sectionBoundary || tagBoundary) {
        if(blank!==null || tagBoundary) {
          const group={offset:blank!==null ? blank : position,count};
          if(blank!==null) group.blankRow=true;
          if(sectionBoundary) group.wall=true;
          else if(tagBoundary && blank===null) group.gap=true;
          groups.push(group);
        }
        count=0;
      }
      if(next!==null) tag=next;
      if(nextCategory!==null) category=nextCategory;
      if(tag!==null) count+=parseNoteUrls(line,true).length;
      blank=line.trim() ? null : position;
      if(line.trim()) terminalBlank=null;
      else if(terminalBlank===null) terminalBlank=position;
      position+=line.length+1;
    }
    // For the final group, ignore extra empty rows and anchor the divider
    // to the first blank row immediately after the last non-empty line.
    if(tag!==null) {
      const group={offset:terminalBlank!==null ? terminalBlank : source.length,count,afterEnd:terminalBlank===null};
      if(terminalBlank!==null) group.blankRow=true;
      groups.push(group);
    }
    return groups;
  }
  function noteSeparatorOffsets(text) {
    return noteSeparatorGroups(text).map(group=>group.offset);
  }
  // Visual-only inline labels: A/S/V with an optional X or one/two-digit suffix.
  // immediately following a valid Instagram content URL on the same line.
  function noteVisualTags(text) {
    const ranges=[];
    const route=String.raw`(?:(?:https?:\/\/)?(?:www\.)?instagram\.com\/)?(?:stories\/[a-z0-9._]+(?:\/[a-z0-9_-]+)?|[a-z0-9._]+\/\d+|(?:reel|p|tv)\/[a-z0-9_-]+|(?:www\.)?instagram\.com\/[a-z0-9._]+)\/?(?:[?#][^\s)]*)?`;
    const pattern=new RegExp(String.raw`(^|[\s(])(${route})(\)?)\s+([ASV](?:X[0-9]?|[0-9]{0,2}))(?=$|\s|[(:])`,'gi');
    const routeValidityCache=new Map();
    let offset=0;
    for(const line of String(text).split(/\r?\n/)) {
      pattern.lastIndex=0;let match;
      while((match=pattern.exec(line))) {
        let validRoute=routeValidityCache.get(match[2]);
        if(validRoute===undefined) {
          validRoute=parseNoteUrls(match[2],true).length>0;
          routeValidityCache.set(match[2],validRoute);
        }
        if(!validRoute) continue;
        const start=offset+match.index+match[0].lastIndexOf(match[4]);
        ranges.push({start,end:start+match[4].length,text:match[4]});
      }
      offset+=line.length+1;
    }
    return ranges;
  }
  function noteTaggedLinkGroups(text, visualTags) {
    const source=String(text), tags=Array.isArray(visualTags) ? visualTags : noteVisualTags(source);
    const groups=[];let active=null,category=null,offset=0,tagIndex=0;
    const flush=()=>{
      if(active && active.urls.length && active.anchors.length)
        groups.push({tag:active.tag,urls:active.urls,anchors:active.anchors});
      active=null;
    };
    for(const line of source.split(/\r?\n/)) {
      const lineEnd=offset+line.length;
      while(tagIndex<tags.length && tags[tagIndex].start<offset) tagIndex++;
      const urls=parseNoteUrls(line,true);
      let nextCategory=null;
      if(urls.length) {
        const path=new URL(urls[0]).pathname.toLowerCase();
        if(path.startsWith('/stories/')) nextCategory='stories';
        else if(/^\/(?:reel|p|tv)\//.test(path)) nextCategory='reels';
      }
      const nextTag=noteFormatTag(line);
      const sectionBoundary=category==='reels' && nextCategory==='stories';
      const tagBoundary=nextTag!==null && active!==null && active.tag!==nextTag;
      if(sectionBoundary || tagBoundary) flush();
      if(nextTag!==null) {
        if(!active) active={tag:nextTag,urls:[],anchors:[],urlSet:new Set()};
        while(tagIndex<tags.length && tags[tagIndex].start<lineEnd) {
          if(tags[tagIndex].start>=offset) active.anchors.push(tags[tagIndex]);
          tagIndex++;
        }
      }
      if(active) for(const url of urls) {
        if(!active.urlSet.has(url)) {active.urlSet.add(url);active.urls.push(url);}
      }
      if(nextCategory!==null) category=nextCategory;
      offset=lineEnd+1;
    }
    flush();
    return groups;
  }
  function canonicalNoteRouteCandidate(raw) {
    try {
      let value=String(raw).replace(/[),;.!?\]}]+$/,'');
      if(!/^https?:\/\//i.test(value)) {
        value=value.replace(/^(?:www\.)?instagram\.com\//i,'');
        value='https://www.instagram.com/'+value;
      }
      const url=new URL(value);
      if(!/^(?:www\.)?instagram\.com$/i.test(url.hostname) || url.username || url.password || url.port) return null;
      const parts=url.pathname.split('/').filter(Boolean);
      if(parts.length===2 && /^\d+$/.test(parts[1]) && !/^(?:stories|reel|p|tv)$/i.test(parts[0]))
        parts.unshift('stories');
      url.hostname='www.instagram.com';url.protocol='https:';
      url.search='';url.hash='';
      url.pathname='/'+parts.join('/');
      url.pathname=url.pathname.replace(/\/+$/,'');
      if(!/^\/(?:stories\/[\w.]+(?:\/\d+)?|(?:reel|p|tv)\/[\w-]+)$/.test(url.pathname) && collectionKind(url.href)!=='profile') return null;
      return url.href;
    } catch(e) { return null; }
  }
const noteRoutePattern=String.raw`(?:(?:https?:\/\/)?(?:www\.)?instagram\.com\/)?(?:stories\/[a-z0-9._]+(?:\/[a-z0-9_-]+)?|[a-z0-9._]+\/\d+|(?:reel|p|tv)\/[a-z0-9_-]+|(?:www\.)?instagram\.com\/[a-z0-9._]+)\/?(?:[?#][^\s)]*)?`;
const noteVisualPattern=new RegExp(String.raw`(^|[\s(])(${noteRoutePattern})(\)?)\s+([ASV](?:X[0-9]?|[0-9]{0,2}))(?=$|\s|[(:])`,'gi');
const notePreviewRoutePattern=/(?:https?:\/\/(?:www\.)?instagram\.com\/)?(stories\/([a-z0-9._]+)\/(\d+)|([a-z0-9._]+)\/(\d+)|reel\/([a-z0-9_-]+)|(?:reels?|p|tv)\/([a-z0-9_-]+))\/?(?:[?#][^\s)]*)?/ig;
  // Shared one-entry analysis cache: the overlay and debounced link counter consume the same result.
  let notesAnalysisSource=null,notesAnalysisResult=null;
  function analyzeNotes(text) {
    const source=String(text);
    if(source===notesAnalysisSource && notesAnalysisResult) return notesAnalysisResult;
    const lines=source.split('\n'),separatorGroups=[],visualTags=[],taggedLinkGroups=[],previewLinks=[];
    let position=0,tag=null,blank=null,count=0,category=null,terminalBlank=null;
    let active=null,copyCategory=null;
    const canonicalPrefix='https://www.instagram.com',canonicalByRoute=new Map();
    const canonicalRoute=raw=>{
      if(!canonicalByRoute.has(raw))canonicalByRoute.set(raw,canonicalNoteRouteCandidate(raw));
      return canonicalByRoute.get(raw);
    };
    const flush=()=>{
      if(active && active.urls.length && active.anchors.length)
        taggedLinkGroups.push({tag:active.tag,urls:active.urls,anchors:active.anchors});
      active=null;
    };
    for(const line of lines) {
      const urls=parseNoteUrls(line,true);
      const lineUrlSet=new Set(urls);
      notePreviewRoutePattern.lastIndex=0;
      let previewMatch;
      while((previewMatch=notePreviewRoutePattern.exec(line))) {
        const raw=previewMatch[0],canonical=canonicalRoute(raw);
        if(!canonical || !lineUrlSet.has(canonical)) continue;
        const story=!!previewMatch[2]||!!previewMatch[4];
        const id=story?(previewMatch[2]?previewMatch[3]:previewMatch[5]):(previewMatch[6]||previewMatch[7]);
        let path;
        if(story) path=(previewMatch[2]||previewMatch[4])+'/...'+id.slice(-3);
        else {
          const canonicalPath=canonical.slice(canonicalPrefix.length),routeName=canonicalPath.slice(1,canonicalPath.indexOf('/',1));
          path=(routeName==='reels'?'reel':routeName)+'/'+id;
        }
        previewLinks.push({
          start:position+previewMatch.index,
          end:position+previewMatch.index+raw.length,
          raw,text:path,category:story?'stories':'reels'
        });
      }
      let nextCategory=null;
      if(urls.length) {
        const path=urls[0].slice(canonicalPrefix.length).toLowerCase();
        if(path.startsWith('/stories/')) nextCategory='stories';
        else if(path.startsWith('/reel/')||path.startsWith('/p/')||path.startsWith('/tv/')) nextCategory='reels';
      }
      const nextTag=noteFormatTag(line),lineEnd=position+line.length;
      const sectionBoundary=category==='reels' && nextCategory==='stories';
      const tagBoundary=nextTag!==null && tag!==null && nextTag!==tag;
      if(sectionBoundary || tagBoundary) {
        if(blank!==null || tagBoundary) {
          const group={offset:blank!==null ? blank : position,count};
          if(blank!==null) group.blankRow=true;
          if(sectionBoundary) group.wall=true;
          else if(tagBoundary && blank===null) group.gap=true;
          separatorGroups.push(group);
        }
        count=0;
      }
      if(nextTag!==null) tag=nextTag;
      if(nextCategory!==null) category=nextCategory;
      if(tag!==null) count+=urls.length;
      blank=line.trim() ? null : position;
      if(line.trim()) terminalBlank=null;
      else if(terminalBlank===null) terminalBlank=position;

      noteVisualPattern.lastIndex=0;
      const lineTags=[];
      let match;
      while((match=noteVisualPattern.exec(line))) {
        const validRoute=lineUrlSet.has(canonicalRoute(match[2]));
        if(!validRoute) continue;
        const start=position+match.index+match[0].lastIndexOf(match[4]);
        const range={start,end:start+match[4].length,text:match[4]};
        visualTags.push(range);lineTags.push(range);
      }

      const copySectionBoundary=copyCategory==='reels' && nextCategory==='stories';
      const copyTagBoundary=nextTag!==null && active!==null && active.tag!==nextTag;
      if(copySectionBoundary || copyTagBoundary) flush();
      if(nextTag!==null) {
        if(!active) active={tag:nextTag,urls:[],anchors:[],urlSet:new Set()};
        for(const anchor of lineTags) active.anchors.push(anchor);
      }
      if(active) for(const url of urls) {
        if(!active.urlSet.has(url)) {active.urlSet.add(url);active.urls.push(url);}
      }
      if(nextCategory!==null) copyCategory=nextCategory;
      position=lineEnd+1;
    }
    if(tag!==null) {
      const group={offset:terminalBlank!==null ? terminalBlank : source.length,count,afterEnd:terminalBlank===null};
      if(terminalBlank!==null) group.blankRow=true;
      separatorGroups.push(group);
    }
    flush();
    const cleaned=cleanManualNotes(source);
    const linkCount=cleaned.split(/\r?\n/).reduce((total,line)=>total+parseNoteUrls(line,true).length,0);
    notesAnalysisSource=source;
    notesAnalysisResult={separatorGroups,visualTags,taggedLinkGroups,previewLinks,linkCount};
    return notesAnalysisResult;
  }
  function parseInstagramUrls(text, skipInvalid, normalizeBare) {
    const urls = [], seen = new Set();
    const source = expandInstagramUrls(normalizeBare ? normalizeBareUsernames(String(text)) : String(text));
    // Stop at the next scheme, including when share links have no separator.
    const parts = source.match(/https?:\/\/(?:(?!https?:\/\/)[^\s<>"“”])+/gi) || [];
    for (let part of parts) {
      try {
        part = part.replace(/[),;.!?\]}]+$/, '');
        const u = new URL(part);
        if (!/^(?:www\.)?instagram\.com$/i.test(u.hostname) || u.username || u.password || u.port)
          throw Error('Yalnızca instagram.com içerik bağlantıları kabul edilir.');
        u.hostname = 'www.instagram.com'; u.protocol = 'https:'; u.search = ''; u.hash = '';
        u.pathname = u.pathname.replace(/\/+$/, '');
        if (!/^\/(?:stories\/[\w.]+(?:\/\d+)?|(?:reel|p|tv)\/[\w-]+)$/.test(u.pathname) && collectionKind(u.href) !== 'profile')
          throw Error('Instagram içerik bağlantısı girin (Story, Reels, gönderi veya TV).');
        if (!seen.has(u.href)) { seen.add(u.href); urls.push(u.href); }
      } catch (e) {
        if (!skipInvalid) throw Error(e.message || 'Geçersiz bağlantı.');
      }
    }
    return urls;
  }
  // Command parsing keeps bare-username compatibility; Link Notes only accepts explicit routes.
  function parseUrls(text, skipInvalid) { return parseInstagramUrls(text,skipInvalid,true); }
  function parseNoteUrls(text, skipInvalid) { return parseInstagramUrls(text,skipInvalid,false); }
  function countNoteLinks(text) { const source=String(text); return (source===notesAnalysisSource && notesAnalysisResult ? notesAnalysisResult : analyzeNotes(source)).linkCount; }
  function numeric(value, label) {
    if (!/^\d+(?:\.\d+)?$/.test(String(value).trim()) || !Number.isFinite(Number(value)))
      throw Error(label + ' sıfır veya pozitif bir sayı olmalı.');
    return Number(value);
  }
  function validateCut(c, i) {
    const start = String(c.start).trim(), raw = String(c.end).trim().toLowerCase();
    const end = raw === 'son' ? 'inf' : raw;
    const signed = /^-?\d+(?:\.\d+)?$/;
    if (!signed.test(start) || !Number.isFinite(Number(start)) ||
        (end !== 'inf' && (!signed.test(end) || !Number.isFinite(Number(end)))))
      throw Error('Kesit ' + (i+1) + ': saniye veya bitiş için inf/Son girin.');
    const a = Number(start), b = end === 'inf' ? Infinity : Number(end);
    if (b !== Infinity && ((a < 0) !== (b < 0)))
      throw Error('Kesit ' + (i+1) + ': süre bilinmeden baştan ve sondan zamanlar karşılaştırılamaz; aynı zaman yönünü veya inf kullanın.');
    if (b <= a) throw Error('Kesit ' + (i+1) + ': bitiş başlangıçtan büyük olmalı.');
    return {start:String(a), end:b === Infinity ? 'inf' : String(b)};
  }
  // Runs once per extracted item, so every Story URL supplies its own account name.
  const storyMetadata = String.raw`webpage_url:https?://(?:www\.)?instagram\.com/stories/(?P<channel>[^/?#]+)(?:/|$)`;
  function template() {
    // One counter increment per downloaded section/item, without IDs or mode suffixes.
    return '%(channel,uploader,creator|unknown)s-%(upload_date,timestamp>%Y%m%d|undated)s-%(timestamp>%H%M|0000)s-%(autonumber)02d.%(ext)s';
  }
  function frameTimestamp(settings) {
    const selected=String(settings.frameTime || '0.5');
    const raw=selected==='custom' ? String(settings.frameCustomTime || '').trim() : selected;
    if(!/^(?:0|[1-9]\d*)(?:\.\d+)?$/.test(raw) || !Number.isFinite(Number(raw)) || Number(raw)>1)
      throw Error('Frame zamanı 0 ile 1 saniye arasında olmalı.');
    return String(Number(raw));
  }
  function buildFrameSclipCommand(settings, urls, items, min, max, req, cookies, language, keepClip) {
    const message=(tr,en)=>language==='en' ? en : tr;
    const target=frameTimestamp(settings);
    // Keep every improving candidate, then take the last one: the global nearest frame.
    // Selection, timestamp normalization and reverse leave source pixels untouched.
    const filter="setpts=PTS-STARTPTS,select='isnan(prev_selected_t)+lt(abs(t-"+target+"),abs(prev_selected_t-"+target+"))',reverse,select='eq(n,0)'";
    const lines=[
      "#!/usr/bin/env bash",
      "set -u",
      'YTDLP=('+(engineExecutable(settings.engine))+')',
      "COMMON=(--ignore-config --no-playlist)",
      cookies ? 'COOKIES=(--cookies '+cookies+')' : 'COOKIES=()',
      items ? 'SELECT=(--playlist-items '+quote(items)+')' : 'SELECT=()',
      'SLEEP=(--sleep-requests '+req+' --sleep-interval '+min+' --max-sleep-interval '+max+')',
      'OUT='+shellPath(settings.folder.trim().replace(/\/+$/, '')+'/Frame'),
      'SCLIP_DIR='+shellPath(settings.folder.trim().replace(/\/+$/, '')+'/SClip'),
      ...(keepClip ? ['CLIP_OUT='+shellPath(settings.folder.trim().replace(/\/+$/, '')+'/SClip')] : []),
      'FILTER='+quote(filter),
      'URLS=('+urls.map(quote).join(' ')+')',
      "command -v ffmpeg >/dev/null 2>&1 && command -v ffprobe >/dev/null 2>&1 || { printf '%s\\n' '"+message("FFmpeg bulunamadı. Termux: pkg install ffmpeg","FFmpeg not found. Termux: pkg install ffmpeg")+"' >&2; exit 127; }",
      keepClip ? "mkdir -p -- \"$OUT\" \"$CLIP_OUT\" || exit 1" : "mkdir -p -- \"$OUT\" || exit 1",
      "PRIVATE_BASE=${PREFIX:-$HOME/.cache}/tmp",
      "if ! mkdir -p -- \"$PRIVATE_BASE\" 2>/dev/null || [[ ! -w \"$PRIVATE_BASE\" ]]; then",
      "  PRIVATE_BASE=\"$HOME/.cache/yt-dlp-frame\"",
      "  mkdir -p -- \"$PRIVATE_BASE\" || exit 1",
      "fi",
      "RUN_TMP=$(mktemp -d \"$PRIVATE_BASE/ytdlp-frame.XXXXXX\") || exit 1",
      "SCLIP_INDEX_DIR=\"$RUN_TMP/sclip-index\"",
      "declare -A FRAME_NUMBER_INDEX=() CLIP_NUMBER_INDEX=() SCLIP_HASH_CACHE=()",
      "index_output_numbers() {",
      "  local FILE NAME EXISTING_SIZE BUCKET",
      "  mkdir -p -- \"$SCLIP_INDEX_DIR\" || return 1",
      "  find \"$OUT\" -maxdepth 1 -type f -print0 > \"$RUN_TMP/frame-index.nul\" || return 1",
      "  while IFS= read -r -d '' FILE; do",
      "    NAME=\${FILE##*/}",
      "    if [[ \"$NAME\" =~ ^(.*)-([0-9]+)\\.jpg$ ]]; then FRAME_NUMBER_INDEX[\"\${BASH_REMATCH[1]}/\${BASH_REMATCH[2]}\"]=1; fi",
      "  done < \"$RUN_TMP/frame-index.nul\"",
      "  find \"$CLIP_OUT\" -maxdepth 1 -type f -print0 > \"$RUN_TMP/clip-index.nul\" || return 1",
      "  while IFS= read -r -d '' FILE; do",
      "    NAME=\${FILE##*/}",
      "    if [[ \"$NAME\" =~ ^(.*)-([0-9]+)\\.([^./]+)$ ]]; then CLIP_NUMBER_INDEX[\"\${BASH_REMATCH[1]}/\${BASH_REMATCH[2]}.\${BASH_REMATCH[3]}\"]=1; fi",
      "    EXISTING_SIZE=$(stat -c %s -- \"$FILE\" 2>/dev/null) || continue",
      "    [[ \"$EXISTING_SIZE\" =~ ^[0-9]+$ ]] || continue",
      "    BUCKET=\"$SCLIP_INDEX_DIR/$EXISTING_SIZE.nul\"",
      "    printf '%s\\0' \"$FILE\" >> \"$BUCKET\" || return 1",
      "  done < \"$RUN_TMP/clip-index.nul\"",
      "}",
      "index_output_numbers || { rm -rf -- \"$RUN_TMP\"; printf '%s\\n' 'Output number index could not be created' >&2; exit 1; }",
      "PUBLISH_TMP=\"\"",
      ...(keepClip ? ["CLIP_PUBLISH_TMP=\"\""] : []),
      "cleanup() {",
      "  [[ -z \"$PUBLISH_TMP\" ]] || rm -rf -- \"$PUBLISH_TMP\"",
      ...(keepClip ? ["  [[ -z \"$CLIP_PUBLISH_TMP\" ]] || rm -rf -- \"$CLIP_PUBLISH_TMP\""] : []),
      "  rm -rf -- \"$RUN_TMP\"",
      "}",
      "trap cleanup EXIT",
      "trap 'exit 130' HUP INT TERM",
      "video_dimensions() {",
      "  local SIZE",
      "  SIZE=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of default=noprint_wrappers=1:nokey=1 \"$1\" 2>/dev/null) || return 1",
      "  SIZE=${SIZE//$'\\n'/x}",
      "  [[ \"$SIZE\" =~ ^[1-9][0-9]*x[1-9][0-9]*$ ]] || return 1",
      "  printf '%s\\n' \"$SIZE\"",
      "}",
      "source_dimensions() {",
      "  local META KEY VALUE WIDTH= HEIGHT= ROTATION=0 SIZE",
      "  META=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height:stream_tags=rotate:stream_side_data=rotation -of default=noprint_wrappers=1 \"$1\" 2>/dev/null) || return 1",
      "  while IFS='=' read -r KEY VALUE; do",
      "    case \"$KEY\" in width) WIDTH=$VALUE;; height) HEIGHT=$VALUE;; rotation|TAG:rotate) ROTATION=$VALUE;; esac",
      "  done <<< \"$META\"",
      "  [[ \"$WIDTH\" =~ ^[1-9][0-9]*$ && \"$HEIGHT\" =~ ^[1-9][0-9]*$ ]] || return 1",
      "  SIZE=\"\${WIDTH}x\${HEIGHT}\"",
      "  case \"$ROTATION\" in",
      "    90|-90|270|-270|90.0*|-90.0*|270.0*|-270.0*) SIZE=\"\${SIZE#*x}x\${SIZE%x*}\";;",
      "  esac",
      "  printf '%s\\n' \"$SIZE\"",
      "}",
      "valid_jpg() {",
      "  [[ -s \"$JPG\" ]] || return 1",
      "  ffmpeg -hide_banner -loglevel error -nostdin -y -xerror -i \"$JPG\" -frames:v 1 -f null - >/dev/null 2>&1 || return 1",
      "  DIMENSIONS=$(video_dimensions \"$JPG\") || return 1",
      "  [[ \"$DIMENSIONS\" == \"$SOURCE_DIMENSIONS\" ]]",
      "}",
      "hash_file() {",
      "  local VALUE",
      "  VALUE=$(sha256sum < \"$1\" 2>/dev/null) || return 1",
      "  VALUE=${VALUE%% *}",
      "  [[ \"$VALUE\" =~ ^[[:xdigit:]]{64}$ ]] || return 1",
      "  printf '%s\\n' \"$VALUE\"",
      "}",
      "find_duplicate_clip() {",
      "  local EXPECTED=\"$1\" SOURCE_SIZE=\"$2\" EXISTING EXISTING_SIZE EXISTING_HASH CACHE_KEY BUCKET",
      "  [[ -d \"$SCLIP_DIR\" && -r \"$SCLIP_DIR\" && -x \"$SCLIP_DIR\" ]] || return 2",
      "  BUCKET=\"$SCLIP_INDEX_DIR/$SOURCE_SIZE.nul\"",
      "  [[ -f \"$BUCKET\" ]] || return 1",
      "  while IFS= read -r -d '' EXISTING; do",
      "    [[ -f \"$EXISTING\" ]] || continue",
      "    EXISTING_SIZE=$(stat -c %s -- \"$EXISTING\" 2>/dev/null) || continue",
      "    [[ \"$EXISTING_SIZE\" == \"$SOURCE_SIZE\" ]] || continue",
      "    CACHE_KEY=$EXISTING",
      "    if [[ \${SCLIP_HASH_CACHE[\"$CACHE_KEY\"]+cached} ]]; then",
      "      EXISTING_HASH=\${SCLIP_HASH_CACHE[\"$CACHE_KEY\"]}",
      "    else",
      "      EXISTING_HASH=$(hash_file \"$EXISTING\") || return 2",
      "      SCLIP_HASH_CACHE[\"$CACHE_KEY\"]=$EXISTING_HASH",
      "    fi",
      "    [[ \"$EXISTING_HASH\" == \"$EXPECTED\" ]] && return 0",
      "  done < \"$BUCKET\"",
      "  return 1",
      "}",
      "SUCCESS=0",
      "DUPLICATES=0",
      "FAILURES=0",
      "ERRORS=()",
      "FIRST_URL=1",
      "for URL in \"${URLS[@]}\"; do",
      '  if [[ $FIRST_URL -eq 0 ]]; then sleep '+min+'; fi',
      "  FIRST_URL=0",
      "  ITEM_TMP=$(mktemp -d \"$RUN_TMP/item.XXXXXX\") || { FAILURES=$((FAILURES+1)); ERRORS+=(\"$URL — "+message("geçici klasör oluşturulamadı","could not create temporary directory")+"\"); continue; }",
      "  META_ARGS=()",
      '  if [[ "$URL" =~ ^https://www\\.instagram\\.com/stories/([^/?#]+) ]]; then META_ARGS=(--parse-metadata '+quote(storyMetadata)+'); fi',
      '  "${YTDLP[@]}" "${COMMON[@]}" "${COOKIES[@]}" "${SLEEP[@]}" "${SELECT[@]}" "${META_ARGS[@]}" --no-overwrites -f "bv" --download-sections "*0-1" -P "$ITEM_TMP" -o '+quote(template())+' -- "$URL"',
      "  if [[ $? -ne 0 ]]; then",
      "    FAILURES=$((FAILURES+1)); ERRORS+=(\"$URL — "+message("indirme başarısız","download failed")+"\")",
      "    rm -rf -- \"$ITEM_TMP\"; continue",
      "  fi",
      "  VIDEO_FOUND=0",
      "  URL_SAVED=0",
      "  URL_DUPLICATES=0",
      "  URL_ITEM_FAILURES=0",
      "  for VIDEO in \"$ITEM_TMP\"/*; do",
      "    [[ -f \"$VIDEO\" ]] || continue",
      "    case \"$VIDEO\" in *.part|*.ytdl|*.jpg|*.json) continue;; esac",
      "    VIDEO_FOUND=1",
      "    SAVED=0",
      "    SOURCE_SIZE=$(stat -c %s -- \"$VIDEO\" 2>/dev/null) || { URL_ITEM_FAILURES=$((URL_ITEM_FAILURES+1)); ERRORS+=(\"$URL — "+message("kaynak dosya boyutu okunamadı","could not read source file size")+"\"); continue; }",
      "    SOURCE_HASH=$(hash_file \"$VIDEO\") || { URL_ITEM_FAILURES=$((URL_ITEM_FAILURES+1)); ERRORS+=(\"$URL — "+message("SHA-256 özeti okunamadı","could not read SHA-256 hash")+"\"); continue; }",
      "    find_duplicate_clip \"$SOURCE_HASH\" \"$SOURCE_SIZE\"",
      "    DUPLICATE_STATUS=$?",
      "    if [[ $DUPLICATE_STATUS -eq 0 ]]; then DUPLICATES=$((DUPLICATES+1)); URL_DUPLICATES=$((URL_DUPLICATES+1)); continue; fi",
      "    if [[ $DUPLICATE_STATUS -ne 1 ]]; then URL_ITEM_FAILURES=$((URL_ITEM_FAILURES+1)); ERRORS+=(\"$URL — "+message("SClip dosyaları okunamadı veya hash alınamadı","could not read or hash existing SClip files")+"\"); continue; fi",
      "    SOURCE_DIMENSIONS=$(source_dimensions \"$VIDEO\") || { URL_ITEM_FAILURES=$((URL_ITEM_FAILURES+1)); ERRORS+=(\"$URL — "+message("kaynak çözünürlüğü okunamadı","could not read source dimensions")+"\"); continue; }",
      "    [[ \"$SOURCE_DIMENSIONS\" =~ ^[1-9][0-9]*x[1-9][0-9]*$ ]] || { URL_ITEM_FAILURES=$((URL_ITEM_FAILURES+1)); ERRORS+=(\"$URL — "+message("kaynak çözünürlüğü okunamadı","could not read source dimensions")+"\"); continue; }",
      "    JPG=\"$ITEM_TMP/frame.jpg\"",
      "    if ! ffmpeg -hide_banner -loglevel error -nostdin -y -i \"$VIDEO\" -map 0:v:0 -vf \"$FILTER\" -frames:v 1 -q:v 1 -pix_fmt yuvj444p \"$JPG\" || ! valid_jpg; then",
      "      rm -f -- \"$JPG\"",
      "      if ! ffmpeg -hide_banner -loglevel error -nostdin -y -i \"$VIDEO\" -map 0:v:0 -frames:v 1 -q:v 1 -pix_fmt yuvj444p \"$JPG\" || ! valid_jpg; then URL_ITEM_FAILURES=$((URL_ITEM_FAILURES+1)); ERRORS+=(\"$URL — "+message("JPG oluşturulamadı veya doğrulanamadı","could not create or verify JPG")+"\"); continue; fi",
      "    fi",
      "    BASE=${VIDEO##*/}; BASE=${BASE%.*}; BASE=${BASE%-*}; EXT=${VIDEO##*.}",
      "    PUBLISH_TMP=$(mktemp -d \"$OUT/.frame-publish.XXXXXX\") || { URL_ITEM_FAILURES=$((URL_ITEM_FAILURES+1)); ERRORS+=(\"$URL — "+message("JPG veya SClip hedef klasöre aktarılamadı","could not publish JPG or SClip to output folders")+"\"); continue; }",
      "    CLIP_PUBLISH_TMP=$(mktemp -d \"$CLIP_OUT/.sclip-publish.XXXXXX\") || { rm -rf -- \"$PUBLISH_TMP\"; PUBLISH_TMP=\"\"; URL_ITEM_FAILURES=$((URL_ITEM_FAILURES+1)); ERRORS+=(\"$URL — "+message("JPG veya SClip hedef klasöre aktarılamadı","could not publish JPG or SClip to output folders")+"\"); continue; }",
      "    STAGED=\"$PUBLISH_TMP/frame.jpg\"",
      "    CLIP_STAGED=\"$CLIP_PUBLISH_TMP/clip.$EXT\"",
      "    if cp -- \"$JPG\" \"$STAGED\" && cmp -s -- \"$JPG\" \"$STAGED\" && cp -- \"$VIDEO\" \"$CLIP_STAGED\" && cmp -s -- \"$VIDEO\" \"$CLIP_STAGED\"; then",
      "      SEQUENCE=1",
      "      while :; do",
      "        SUFFIX=$(printf '%02d' \"$SEQUENCE\"); TARGET=\"$OUT/$BASE-$SUFFIX.jpg\"; CLIP_TARGET=\"$CLIP_OUT/$BASE-$SUFFIX.$EXT\"",
      "        KEY=\"$BASE/$SUFFIX\"; CLIP_KEY=\"$BASE/$SUFFIX.$EXT\"",
      "        if [[ \${FRAME_NUMBER_INDEX[\"$KEY\"]+x} || \${CLIP_NUMBER_INDEX[\"$CLIP_KEY\"]+x} || -e \"$TARGET\" || -L \"$TARGET\" || -e \"$CLIP_TARGET\" || -L \"$CLIP_TARGET\" ]]; then SEQUENCE=$((SEQUENCE+1)); continue; fi",
      "        mv -nT -- \"$CLIP_STAGED\" \"$CLIP_TARGET\" 2>/dev/null || break",
      "        if [[ -e \"$CLIP_STAGED\" ]]; then",
      "          if [[ -e \"$CLIP_TARGET\" || -L \"$CLIP_TARGET\" ]]; then SEQUENCE=$((SEQUENCE+1)); continue; fi",
      "          break",
      "        fi",
      "        mv -nT -- \"$STAGED\" \"$TARGET\" 2>/dev/null || true",
      "        if [[ ! -e \"$STAGED\" ]]; then FRAME_NUMBER_INDEX[\"$KEY\"]=1; CLIP_NUMBER_INDEX[\"$CLIP_KEY\"]=1; SCLIP_HASH_CACHE[\"$CLIP_TARGET\"]=\"$SOURCE_HASH\"; printf '%s\\0' \"$CLIP_TARGET\" >> \"$SCLIP_INDEX_DIR/$SOURCE_SIZE.nul\"; SAVED=1; URL_SAVED=1; SUCCESS=$((SUCCESS+1)); break; fi",
      "        rm -f -- \"$CLIP_TARGET\"",
      "        if [[ -e \"$TARGET\" || -L \"$TARGET\" ]]; then SEQUENCE=$((SEQUENCE+1)); continue; fi",
      "        break",
      "      done",
      "    fi",
      "    rm -rf -- \"$PUBLISH_TMP\" \"$CLIP_PUBLISH_TMP\"; PUBLISH_TMP=\"\"; CLIP_PUBLISH_TMP=\"\"",
      "    if [[ $SAVED -eq 0 ]]; then URL_ITEM_FAILURES=$((URL_ITEM_FAILURES+1)); ERRORS+=(\"$URL — "+message("JPG veya SClip hedef klasöre aktarılamadı","could not publish JPG or SClip to output folders")+"\"); fi",
      "  done",
      "  if [[ $VIDEO_FOUND -eq 0 ]]; then URL_ITEM_FAILURES=$((URL_ITEM_FAILURES+1)); ERRORS+=(\"$URL — "+message("video bulunamadı","video not found")+"\"); fi",
      "  FAILURES=$((FAILURES+URL_ITEM_FAILURES))",
      "  rm -rf -- \"$ITEM_TMP\"",
      "done",
      "cleanup",
      "trap - EXIT HUP INT TERM",
      "printf '"+message("Başarılı çift: %d | Tekrarlanan: %d | Başarısız: %d","Successful pairs: %d | Duplicates: %d | Failed: %d")+"\\n' \"$SUCCESS\" \"$DUPLICATES\" \"$FAILURES\"",
      "if [[ ${#ERRORS[@]} -gt 0 ]]; then printf '%s\\n' \"${ERRORS[@]}\" >&2; fi",
      "[[ $FAILURES -eq 0 ]]"
    ];
    // A single, isolated Bash invocation also completes cleanup when pasted into Termux.
    return "bash -c '"+lines.join('\n').replace(/'/g,"'\\''")+"'";
  }

  function buildFrameCommand(settings, urls, items, min, max, req, cookies, language, keepClip) {
    if (keepClip) return buildFrameSclipCommand(settings, urls, items, min, max, req, cookies, language, true);
    const message=(tr,en)=>language==='en' ? en : tr;
    const target=frameTimestamp(settings);
    // Keep every improving candidate, then take the last one: the global nearest frame.
    // Selection, timestamp normalization and reverse leave source pixels untouched.
    const filter="setpts=PTS-STARTPTS,select='isnan(prev_selected_t)+lt(abs(t-"+target+"),abs(prev_selected_t-"+target+"))',reverse,select='eq(n,0)'";
    const lines=[
      "#!/usr/bin/env bash",
      "set -u",
      'YTDLP=('+(engineExecutable(settings.engine))+')',
      "COMMON=(--ignore-config --no-playlist)",
      cookies ? 'COOKIES=(--cookies '+cookies+')' : 'COOKIES=()',
      items ? 'SELECT=(--playlist-items '+quote(items)+')' : 'SELECT=()',
      'SLEEP=(--sleep-requests '+req+' --sleep-interval '+min+' --max-sleep-interval '+max+')',
      'OUT='+shellPath(settings.folder.trim().replace(/\/+$/, '')+'/Frame'),
      ...(keepClip ? ['CLIP_OUT='+shellPath(settings.folder.trim().replace(/\/+$/, '')+'/SClip')] : []),
      'FILTER='+quote(filter),
      'URLS=('+urls.map(quote).join(' ')+')',
      "command -v ffmpeg >/dev/null 2>&1 && command -v ffprobe >/dev/null 2>&1 || { printf '%s\\n' '"+message("FFmpeg bulunamadı. Termux: pkg install ffmpeg","FFmpeg not found. Termux: pkg install ffmpeg")+"' >&2; exit 127; }",
      keepClip ? "mkdir -p -- \"$OUT\" \"$CLIP_OUT\" || exit 1" : "mkdir -p -- \"$OUT\" || exit 1",
      "PRIVATE_BASE=${PREFIX:-$HOME/.cache}/tmp",
      "if ! mkdir -p -- \"$PRIVATE_BASE\" 2>/dev/null || [[ ! -w \"$PRIVATE_BASE\" ]]; then",
      "  PRIVATE_BASE=\"$HOME/.cache/yt-dlp-frame\"",
      "  mkdir -p -- \"$PRIVATE_BASE\" || exit 1",
      "fi",
      "RUN_TMP=$(mktemp -d \"$PRIVATE_BASE/ytdlp-frame.XXXXXX\") || exit 1",
      "declare -A FRAME_NUMBER_INDEX=()",
      "index_frame_numbers() {",
      "  local FILE NAME",
      "  find \"$OUT\" -maxdepth 1 -type f -print0 > \"$RUN_TMP/frame-index.nul\" || return 1",
      "  while IFS= read -r -d '' FILE; do",
      "    NAME=\${FILE##*/}",
      "    if [[ \"$NAME\" =~ ^(.*)-([0-9]+)\\.jpg$ ]]; then FRAME_NUMBER_INDEX[\"\${BASH_REMATCH[1]}/\${BASH_REMATCH[2]}\"]=1; fi",
      "  done < \"$RUN_TMP/frame-index.nul\"",
      "}",
      "index_frame_numbers || { rm -rf -- \"$RUN_TMP\"; printf '%s\\n' 'Output number index could not be created' >&2; exit 1; }",
      "PUBLISH_TMP=\"\"",
      ...(keepClip ? ["CLIP_PUBLISH_TMP=\"\""] : []),
      "cleanup() {",
      "  [[ -z \"$PUBLISH_TMP\" ]] || rm -rf -- \"$PUBLISH_TMP\"",
      ...(keepClip ? ["  [[ -z \"$CLIP_PUBLISH_TMP\" ]] || rm -rf -- \"$CLIP_PUBLISH_TMP\""] : []),
      "  rm -rf -- \"$RUN_TMP\"",
      "}",
      "trap cleanup EXIT",
      "trap 'exit 130' HUP INT TERM",
      "video_dimensions() {",
      "  local SIZE",
      "  SIZE=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of default=noprint_wrappers=1:nokey=1 \"$1\" 2>/dev/null) || return 1",
      "  SIZE=${SIZE//$'\\n'/x}",
      "  [[ \"$SIZE\" =~ ^[1-9][0-9]*x[1-9][0-9]*$ ]] || return 1",
      "  printf '%s\\n' \"$SIZE\"",
      "}",
      "source_dimensions() {",
      "  local META KEY VALUE WIDTH= HEIGHT= ROTATION=0 SIZE",
      "  META=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height:stream_tags=rotate:stream_side_data=rotation -of default=noprint_wrappers=1 \"$1\" 2>/dev/null) || return 1",
      "  while IFS='=' read -r KEY VALUE; do",
      "    case \"$KEY\" in width) WIDTH=$VALUE;; height) HEIGHT=$VALUE;; rotation|TAG:rotate) ROTATION=$VALUE;; esac",
      "  done <<< \"$META\"",
      "  [[ \"$WIDTH\" =~ ^[1-9][0-9]*$ && \"$HEIGHT\" =~ ^[1-9][0-9]*$ ]] || return 1",
      "  SIZE=\"\${WIDTH}x\${HEIGHT}\"",
      "  case \"$ROTATION\" in",
      "    90|-90|270|-270|90.0*|-90.0*|270.0*|-270.0*) SIZE=\"\${SIZE#*x}x\${SIZE%x*}\";;",
      "  esac",
      "  printf '%s\\n' \"$SIZE\"",
      "}",
      "valid_jpg() {",
      "  [[ -s \"$JPG\" ]] || return 1",
      "  ffmpeg -hide_banner -loglevel error -nostdin -y -xerror -i \"$JPG\" -frames:v 1 -f null - >/dev/null 2>&1 || return 1",
      "  DIMENSIONS=$(video_dimensions \"$JPG\") || return 1",
      "  [[ \"$DIMENSIONS\" == \"$SOURCE_DIMENSIONS\" ]]",
      "}",
      "SUCCESS=0",
      "FAILURES=0",
      "ERRORS=()",
      "FIRST_URL=1",
      "for URL in \"${URLS[@]}\"; do",
      '  if [[ $FIRST_URL -eq 0 ]]; then sleep '+min+'; fi',
      "  FIRST_URL=0",
      "  ITEM_TMP=$(mktemp -d \"$RUN_TMP/item.XXXXXX\") || { FAILURES=$((FAILURES+1)); ERRORS+=(\"$URL — "+message("geçici klasör oluşturulamadı","could not create temporary directory")+"\"); continue; }",
      "  META_ARGS=()",
      '  if [[ "$URL" =~ ^https://www\\.instagram\\.com/stories/([^/?#]+) ]]; then META_ARGS=(--parse-metadata '+quote(storyMetadata)+'); fi',
      '  "${YTDLP[@]}" "${COMMON[@]}" "${COOKIES[@]}" "${SLEEP[@]}" "${SELECT[@]}" "${META_ARGS[@]}" --no-overwrites -f "bv" --download-sections "*0-1" -P "$ITEM_TMP" -o '+quote(template())+' -- "$URL"',
      "  if [[ $? -ne 0 ]]; then",
      "    FAILURES=$((FAILURES+1)); ERRORS+=(\"$URL — "+message("indirme başarısız","download failed")+"\")",
      "    rm -rf -- \"$ITEM_TMP\"; continue",
      "  fi",
      "  SAVED=0",
      "  REASON='"+message("video bulunamadı","video not found")+"'",
      "  for VIDEO in \"$ITEM_TMP\"/*; do",
      "    [[ -f \"$VIDEO\" ]] || continue",
      "    case \"$VIDEO\" in *.part|*.ytdl|*.jpg|*.json) continue;; esac",
      "    REASON='"+message("kaynak çözünürlüğü okunamadı","could not read source dimensions")+"'",
      "    SOURCE_DIMENSIONS=$(source_dimensions \"$VIDEO\") || continue",
      "    [[ \"$SOURCE_DIMENSIONS\" =~ ^[1-9][0-9]*x[1-9][0-9]*$ ]] || continue",
      "    JPG=\"$ITEM_TMP/frame.jpg\"",
      "    REASON='"+message("JPG oluşturulamadı veya doğrulanamadı","could not create or verify JPG")+"'",
      "    if ! ffmpeg -hide_banner -loglevel error -nostdin -y -i \"$VIDEO\" -map 0:v:0 -vf \"$FILTER\" -frames:v 1 -q:v 1 -pix_fmt yuvj444p \"$JPG\" || ! valid_jpg; then",
      "      rm -f -- \"$JPG\"",
      "      ffmpeg -hide_banner -loglevel error -nostdin -y -i \"$VIDEO\" -map 0:v:0 -frames:v 1 -q:v 1 -pix_fmt yuvj444p \"$JPG\" || continue",
      "      valid_jpg || continue",
      "    fi",
      ...(keepClip ? [
        "    BASE=${VIDEO##*/}; BASE=${BASE%.*}; BASE=${BASE%-*}; EXT=${VIDEO##*.}",
        "    REASON='"+message("JPG veya SClip hedef klasöre aktarılamadı","could not publish JPG or SClip to output folders")+"'",
        "    PUBLISH_TMP=$(mktemp -d \"$OUT/.frame-publish.XXXXXX\") || continue",
        "    CLIP_PUBLISH_TMP=$(mktemp -d \"$CLIP_OUT/.sclip-publish.XXXXXX\") || { rm -rf -- \"$PUBLISH_TMP\"; PUBLISH_TMP=\"\"; continue; }",
        "    STAGED=\"$PUBLISH_TMP/frame.jpg\"",
        "    CLIP_STAGED=\"$CLIP_PUBLISH_TMP/clip.$EXT\"",
        "    if cp -- \"$JPG\" \"$STAGED\" && cmp -s -- \"$JPG\" \"$STAGED\" && cp -- \"$VIDEO\" \"$CLIP_STAGED\" && cmp -s -- \"$VIDEO\" \"$CLIP_STAGED\"; then",
        "      SEQUENCE=1",
        "      while :; do",
        "        SUFFIX=$(printf '%02d' \"$SEQUENCE\"); TARGET=\"$OUT/$BASE-$SUFFIX.jpg\"; CLIP_TARGET=\"$CLIP_OUT/$BASE-$SUFFIX.$EXT\"",
        "        if [[ -e \"$TARGET\" || -L \"$TARGET\" || -e \"$CLIP_TARGET\" || -L \"$CLIP_TARGET\" ]]; then SEQUENCE=$((SEQUENCE+1)); continue; fi",
        "        mv -nT -- \"$CLIP_STAGED\" \"$CLIP_TARGET\" 2>/dev/null || break",
        "        if [[ -e \"$CLIP_STAGED\" ]]; then",
        "          if [[ -e \"$CLIP_TARGET\" || -L \"$CLIP_TARGET\" ]]; then SEQUENCE=$((SEQUENCE+1)); continue; fi",
        "          break",
        "        fi",
        "        mv -nT -- \"$STAGED\" \"$TARGET\" 2>/dev/null || true",
        "        if [[ ! -e \"$STAGED\" ]]; then SAVED=1; SUCCESS=$((SUCCESS+1)); break; fi",
        "        rm -f -- \"$CLIP_TARGET\"",
        "        if [[ -e \"$TARGET\" || -L \"$TARGET\" ]]; then SEQUENCE=$((SEQUENCE+1)); continue; fi",
        "        break",
        "      done",
        "    fi",
        "    rm -rf -- \"$PUBLISH_TMP\" \"$CLIP_PUBLISH_TMP\"; PUBLISH_TMP=\"\"; CLIP_PUBLISH_TMP=\"\"",
        "    [[ $SAVED -eq 0 ]] || break",
      ] : [
        "    BASE=${VIDEO##*/}; BASE=${BASE%.*}; BASE=${BASE%-*}",
        "    REASON='"+message("JPG hedef klasöre aktarılamadı","could not publish JPG to output folder")+"'",
        "    PUBLISH_TMP=$(mktemp -d \"$OUT/.frame-publish.XXXXXX\") || continue",
        "    STAGED=\"$PUBLISH_TMP/frame.jpg\"",
        "    if cp -- \"$JPG\" \"$STAGED\" && cmp -s -- \"$JPG\" \"$STAGED\"; then",
        "      SEQUENCE=1",
        "      while :; do",
        "        SUFFIX=$(printf '%02d' \"$SEQUENCE\"); TARGET=\"$OUT/$BASE-$SUFFIX.jpg\"",
        "KEY=\"$BASE/$SUFFIX\"",
        "if [[ \${FRAME_NUMBER_INDEX[\"$KEY\"]+x} || -e \"$TARGET\" || -L \"$TARGET\" ]]; then SEQUENCE=$((SEQUENCE+1)); continue; fi",
        "        mv -nT -- \"$STAGED\" \"$TARGET\" 2>/dev/null || break",
        "if [[ ! -e \"$STAGED\" ]]; then FRAME_NUMBER_INDEX[\"$KEY\"]=1; SAVED=1; SUCCESS=$((SUCCESS+1)); break; fi",
        "        [[ -e \"$TARGET\" || -L \"$TARGET\" ]] || break",
        "        SEQUENCE=$((SEQUENCE+1))",
        "      done",
        "    fi",
        "    rm -rf -- \"$PUBLISH_TMP\"; PUBLISH_TMP=\"\"",
        "    [[ $SAVED -eq 0 ]] || break",
      ]),
      "  done",
      "  if [[ $SAVED -eq 0 ]]; then FAILURES=$((FAILURES+1)); ERRORS+=(\"$URL — $REASON\"); fi",
      "  rm -rf -- \"$ITEM_TMP\"",
      "done",
      "cleanup",
      "trap - EXIT HUP INT TERM",
      "printf '"+message(keepClip ? "Başarılı çift: %d | Başarısız: %d" : "Başarılı JPG: %d | Başarısız JPG: %d", keepClip ? "Successful pairs: %d | Failed: %d" : "Successful JPGs: %d | Failed JPGs: %d")+"\\n' \"$SUCCESS\" \"$FAILURES\"",
      "if [[ ${#ERRORS[@]} -gt 0 ]]; then printf '%s\\n' \"${ERRORS[@]}\" >&2; fi",
      "[[ $FAILURES -eq 0 ]]"
    ];
    // A single, isolated Bash invocation also completes cleanup when pasted into Termux.
    return "bash -c '"+lines.join('\n').replace(/'/g,"'\\''")+"'";
  }
  function removeUrl(text, target) {
    const isTarget = part => parseUrls(part,true).includes(target);
    // Preserve the draft around each representation of the selected canonical URL.
    let remaining=String(text).replace(/(?:https?:\/\/|(?:www\.)?instagram\.com\/)(?:(?!https?:\/\/)[^\s<>"“”])+/gi,
      part=>isTarget(part) ? '' : part);
    remaining=remaining.replace(/(^|[\s(])((?:stories\/[\w.]+(?:\/\d+)?|(?:reel|p|tv)\/[\w-]+)\/?(?=$|[\s),;.!?])(?:\?[^\s<>"“”]*)?)/gi,
      (match,prefix,part)=>isTarget(part) ? prefix : match);
    remaining=remaining.replace(/^([^\r\n]*)$/gm,line=>{
      if(normalizeBareUsernames(line)===line || !isTarget(line)) return line;
      const match=line.match(bareUsernameLine);
      return match[1]+match[3];
    });
    return remaining.trim();
  }
  function build(input) {
    const s = {...defaults, ...input.settings};
    delete s.audioFormat;
    if (!['normal','experimental'].includes(s.engine) || !['av','video','audio','still','frame','frame_sclip'].includes(s.mode)) throw Error('Geçersiz motor veya biçim.');
    const urls = parseUrls(input.links);
    if (!urls.length) throw Error('En az bir Instagram içerik bağlantısı girin.');
    let hasCollection=false,hasStories=false;
    for(const url of urls) {
      const path=url.slice('https://www.instagram.com'.length);
      if(!hasCollection && collectionKindFromPath(path)) hasCollection=true;
      if(!hasStories && path.startsWith('/stories/')) hasStories=true;
      if(hasCollection && hasStories) break;
    }
    const items = hasCollection ? selectionSpec(input.selection) : null;
    const min = numeric(s.min, 'Sleep min'), max = numeric(s.max, 'Sleep max'), req = numeric(s.requests, 'Sleep requests');
    if (max < min) throw Error('Sleep max, minimumdan küçük olamaz.');
    shellPath(s.folder);
    const outputSubdir = s.mode === 'audio' ? 'Audio' : s.mode === 'still' ? 'SClip' : 'Video';
    const folder = ['frame','frame_sclip'].includes(s.mode) ? null : shellPath(s.folder.trim().replace(/\/+$/, '') + '/' + outputSubdir);
    const cookies = s.cookies.trim() ? shellPath(s.cookies) : null;
    const cuts = ['av','video'].includes(s.mode) ? (input.cuts || []).map(validateCut) :
      s.mode === 'still' ? [{start:'0',end:'1'}] : [];
    if(['frame','frame_sclip'].includes(s.mode)) return {command:buildFrameCommand(s,urls,items,min,max,req,cookies,input.language,s.mode==='frame_sclip'),urls,settings:s,cuts:[],selection:input.selection||{},commandCount:1};
    const args = [engineExecutable(s.engine), '--ignore-config', '--no-playlist'];
    if (items) args.push('--playlist-items ' + quote(items));
    if (cookies) args.push('--cookies ' + cookies);
    args.push('--sleep-requests ' + req, '--sleep-interval ' + min, '--max-sleep-interval ' + max,
      s.overwrite ? '--no-overwrites' : '--force-overwrites');
    if (s.mode === 'audio') {
      args.push('-f ' + quote('ba/b'), '-x', '--audio-format best');
      if (s.thumb) args.push('--embed-thumbnail', '--convert-thumbnails jpg');
    } else if (s.mode === 'still' || s.mode === 'video') args.push('-f ' + quote('bv'));
    else args.push('-f ' + quote('bv+ba/b'));
    for (const cut of cuts) args.push('--download-sections ' + quote('*' + cut.start + '-' + cut.end));
    if (hasStories) args.push('--parse-metadata ' + quote(storyMetadata));
    args.push('-P ' + folder,
      '-o ' + quote(template(s,cuts.length>0)), '--', ...urls.map(quote));
    return {command:args.join(' \\\n  '), urls, settings:s,
      cuts:['av','video'].includes(s.mode) ? cuts : [], selection:input.selection || {}, commandCount:1};
  }
  return {defaults, normalizeSettings, quote, shellPath, engineExecutable, collectionKind, selectionSpec, normalizeBareUsernames, cleanNoteUrls, cleanNotes, cleanManualNotes, mergeDailyNotes, spaceNoteGroups, noteFormatTag, noteSeparatorOffsets, noteSeparatorGroups, noteVisualTags, noteTaggedLinkGroups, analyzeNotes, countNoteLinks, parseUrls, parseNoteUrls, removeUrl, validateCut, template, storyMetadata, build};
});
