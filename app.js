'use strict';
const $ = id => document.getElementById(id);
const native = window.Android;
const notesView=NotesUI.attach($('notes'),{onCopy:copyTaggedNoteGroup});
let notesArchiveTimer=0, notesLogFailed=false,notesEditorSnapshot='',notesArchiveRevision=0;
const notesArchiveCheckedRevisions=new Map();
let state, storageError = '', copying = false;
function validState(v) {
  return v && typeof v.settings==='object' && v.settings && !Array.isArray(v.settings) &&
    Array.isArray(v.history) && Array.isArray(v.cuts) && typeof v.links==='string' &&
    (v.commandChain===undefined || Array.isArray(v.commandChain)) &&
    (v.notesDailyHistory===undefined || Array.isArray(v.notesDailyHistory)) &&
    (v.notes===undefined || typeof v.notes==='string') &&
    (v.notesReels===undefined || typeof v.notesReels==='string') &&
    (v.notesStories===undefined || typeof v.notesStories==='string') &&
    (v.activeNotesTab===undefined || ['stories','reels'].includes(v.activeNotesTab)) &&
    (v.settings.extraCommands===undefined || typeof v.settings.extraCommands==='string') &&
    (v.settings.engineCardHidden===undefined || typeof v.settings.engineCardHidden==='boolean') &&
    (v.settings.downloadCardHidden===undefined || typeof v.settings.downloadCardHidden==='boolean') &&
    (v.newLink===undefined || typeof v.newLink==='string');
}
function migrateStateSchema(value) {
  const sourceSchema=value.schema;
  value.settings=Builder.normalizeSettings(value.settings,sourceSchema);
  if(Array.isArray(value.history)) for(const record of value.history) {
    if(!record || typeof record!=='object') continue;
    const snapshot=record.snapshot;
    const snapshotSchema=snapshot && snapshot.schema!==undefined ? snapshot.schema : sourceSchema;
    if(snapshot && snapshot.settings && typeof snapshot.settings==='object') {
      snapshot.settings=Builder.normalizeSettings(snapshot.settings,snapshotSchema);
      if(snapshotSchema===2 && record.mode==='frame') record.mode='frame_sclip';
      snapshot.schema=3;
    } else if(sourceSchema===2 && record.mode==='frame') {
      record.mode='frame_sclip';
    }
  }
  value.schema=3;
  return value;
}
function splitLegacyLinkNotes(text) {
  const normalized=Builder.spaceNoteGroups(Builder.cleanManualNotes(String(text || '')));
  const grouped={reels:[],stories:[]};
  let active='stories',hasCategory=false;
  for(const line of normalized.split(/\r?\n/)) {
    let detected=null;
    const compactRoute=line.match(/^\s*(?:https?:\/\/(?:www\.)?instagram\.com\/)?(stories|reels?|p|tv)\//i);
    if(compactRoute) detected=compactRoute[1].toLowerCase()==='stories' ? 'stories' : 'reels';
    else for(const url of Builder.parseNoteUrls(line,true)) {
      const path=new URL(url).pathname.toLowerCase();
      if(path.startsWith('/stories/')) detected='stories';
      else if(path.startsWith('/reel/') || path.startsWith('/reels/') || path.startsWith('/p/') || path.startsWith('/tv/')) detected='reels';
    }
    if(detected) {
      if(hasCategory && detected!==active) {
        const previous=grouped[active];
        if(previous.length && previous[previous.length-1]==='') previous.pop();
      }
      active=detected;hasCategory=true;
    }
    grouped[active].push(line);
  }
  return {reels:grouped.reels.join('\n'),stories:grouped.stories.join('\n')};
}
function migrateLinkNotes(value) {
  const hadReels=typeof value.notesReels==='string',hadStories=typeof value.notesStories==='string';
  const previousNotes=typeof value.notes==='string' ? value.notes : '';
  const previousTab=value.activeNotesTab;
  let changed=!hadReels || !hadStories;
  if(changed) {
    const split=splitLegacyLinkNotes(previousNotes);
    if(!hadReels) value.notesReels=split.reels;
    if(!hadStories) value.notesStories=split.stories;
  }
  if(typeof value.notesReels!=='string') value.notesReels='';
  if(typeof value.notesStories!=='string') value.notesStories='';
  if(!['stories','reels'].includes(value.activeNotesTab)) value.activeNotesTab='stories';
  if(typeof value.settings.extraCommands!=='string') {value.settings.extraCommands='';changed=true;}
  const combined=[value.notesReels,value.notesStories].filter(value=>value.length>0).join('\n\n');
  if(value.notes!==combined) changed=true;
  value.notes=combined;
  if(previousTab!==value.activeNotesTab) changed=true;
  return changed;
}
let browserBaseExists=false;
function validDraftState(value) {
  return value && typeof value.settings==='object' && value.settings && !Array.isArray(value.settings) &&
    Array.isArray(value.cuts) && typeof value.links==='string' &&
    !Object.prototype.hasOwnProperty.call(value,'history') &&
    !Object.prototype.hasOwnProperty.call(value,'notesDailyHistory');
}
function readState() {
  try {
    const raw=native ? [native.getState()] : [localStorage.getItem('builder.state'),localStorage.getItem('builder.state.backup')];
    const candidates=[];
    for(const value of raw) if(value) {
      try {const v=JSON.parse(value);if(validState(v)) candidates.push(v);} catch(e) { /* Try the independent backup. */ }
    }
    if(candidates.length) {
      const base=candidates.sort((a,b)=>(b.storageRevision || 0)-(a.storageRevision || 0))[0];
      if(!native) {
        browserBaseExists=true;
        const draftRaw=[localStorage.getItem('builder.draft'),localStorage.getItem('builder.draft.backup')];
        const drafts=[];
        for(const value of draftRaw) if(value) {
          try {const draft=JSON.parse(value);if(validDraftState(draft)) drafts.push(draft);} catch(e) { /* Try the independent draft copy. */ }
        }
        if(draftRaw.some(Boolean) && !drafts.length) throw Error('Geçerli taslak kaydı bulunamadı.');
        if(drafts.length) {
          const draft=drafts.sort((a,b)=>(b.storageRevision || 0)-(a.storageRevision || 0))[0];
          if((draft.storageRevision || 0)>(base.storageRevision || 0)) {
            const merged={...base,...draft,history:base.history,notesDailyHistory:base.notesDailyHistory};
            if(!validState(merged)) throw Error('Taslak ile arşiv kaydı birleştirilemedi.');
            return merged;
          }
        }
      }
      return base;
    }
    if(raw.some(Boolean)) throw Error('Geçerli ana kayıt veya yedek bulunamadı.');
    if(!native && (localStorage.getItem('builder.draft') || localStorage.getItem('builder.draft.backup')))
      throw Error('Taslak kaydı var ancak ana arşiv kaydı bulunamadı.');
    const legacy={settings:JSON.parse(localStorage.getItem('builder.settings') || '{}'),
      links:'', cuts:[], history:JSON.parse(localStorage.getItem('builder.history') || '[]')};
    if(!validState(legacy)) throw Error('Eski kayıt yapısı geçersiz.');
    return legacy;
  } catch(e) {
    storageError='Kayıtlı veriler okunamadı; mevcut kayıtların üzerine yazılmayacak. '+e.message;
    return {settings:{},links:'',cuts:[],history:[]};
  }
}
state=readState();
migrateStateSchema(state);
let linkNotesMigrationPending=migrateLinkNotes(state);
// Apply saved card visibility before the first hydrated UI paint.
$('engines').hidden=Boolean(state.settings.engineCardHidden);
$('engines').closest('.setup').classList.toggle('engine-hidden',Boolean(state.settings.engineCardHidden));
$('modes').hidden=Boolean(state.settings.downloadCardHidden);
$('modes').closest('.setup').classList.toggle('download-hidden',Boolean(state.settings.downloadCardHidden));
state.selection={only:'',after:'',before:'',...state.selection};
state.notes=state.notes===undefined ? '' : state.notes;
state.newLink=state.newLink===undefined ? '' : state.newLink;
state.notesDailyHistory=Array.isArray(state.notesDailyHistory) ? state.notesDailyHistory : [];
state.commandChain=Array.isArray(state.commandChain) ? state.commandChain.filter(record =>
  record && typeof record.id==='string' && typeof record.command==='string' && record.command.trim() &&
  typeof record.summary==='string' && Number.isFinite(Number(record.createdAt))) : [];
let savedHistory=native ? null : state.history, savedDailyHistory=native ? null : state.notesDailyHistory;
function compactHistoryCommands() {
  let changed=false;
  const compacted=state.history.map(record=>{
    const snapshot=record && record.snapshot;
    const rebuildable=snapshot && snapshot.settings && typeof snapshot.settings==='object' &&
      typeof snapshot.links==='string' && Array.isArray(snapshot.cuts);
    if(rebuildable && typeof record.command==='string') {
      const compact={...record};delete compact.command;changed=true;return compact;
    }
    return record;
  });
  if(changed) state.history=compacted;
  return changed;
}
const historyCompactionPending=compactHistoryCommands();
if(historyCompactionPending) savedHistory=null;
function persist() {
  if(storageError) throw Error(storageError);
  if(native) {
    let saved;
    if(typeof native.saveDraftState==='function' && savedHistory===state.history && savedDailyHistory===state.notesDailyHistory) {
      const {history,notesDailyHistory,...draft}=state;
      saved=native.saveDraftState(JSON.stringify(draft));
    } else saved=native.saveState(JSON.stringify(state));
    if(!saved) throw Error('Veriler kaydedilemedi.');
    savedHistory=state.history;savedDailyHistory=state.notesDailyHistory;
  } else {
    state.storageRevision=Math.max(Date.now(),(state.storageRevision || 0)+1);
    const archiveUnchanged=browserBaseExists && savedHistory===state.history && savedDailyHistory===state.notesDailyHistory;
    if(archiveUnchanged) {
      const {history,notesDailyHistory,...draft}=state;
      const raw=JSON.stringify(draft);let saved=false;
      for(const key of ['builder.draft','builder.draft.backup']) {
        try {localStorage.setItem(key,raw);saved=true;} catch(e) { /* Keep the other draft copy available. */ }
      }
      if(!saved) throw Error('Taslak kaydedilemedi.');
    } else {
      const raw=JSON.stringify(state);let saved=false;
      for(const key of ['builder.state','builder.state.backup']) {
        try {localStorage.setItem(key,raw);saved=true;} catch(e) { /* The other archive slot can still save. */ }
      }
      if(!saved) throw Error('Veriler kaydedilemedi.');
      browserBaseExists=true;
      try {localStorage.removeItem('builder.draft');localStorage.removeItem('builder.draft.backup');} catch(e) { /* A newer base revision wins during recovery. */ }
      savedHistory=state.history;savedDailyHistory=state.notesDailyHistory;
    }
  }
}
let saveTimer=0,savePending=false,notesCountTimer=0,noteSavePending=false,previewTimer=0;
function activeNotesField() {return state.activeNotesTab==='reels' ? 'notesReels' : 'notesStories';}
function syncCombinedLinkNotes() {
  const combined=[String(state.notesReels || ''),String(state.notesStories || '')].filter(value=>value.length>0).join('\n\n');
  if(combined!==state.notes) {state.notes=combined;notesArchiveRevision++;}
}
function completePendingNoteSave() {
  if(!noteSavePending) return;
  noteSavePending=false;$('notesStatus').textContent='Kaydedildi';
}
function save() {
  try {persist();savePending=false;clearTimeout(saveTimer);saveTimer=0;completePendingNoteSave();return true;}
  catch(e) {$('status').textContent=e.message; return false;}
}
function scheduleSave() {savePending=true;clearTimeout(saveTimer);saveTimer=setTimeout(flushScheduledSave,160);}
function flushScheduledSave() {
  if(!savePending) return true;
  clearTimeout(saveTimer);saveTimer=0;
  try {persist();savePending=false;completePendingNoteSave();return true;}
  catch(e) {$('status').textContent=e.message; saveTimer=setTimeout(flushScheduledSave,1000);return false;}
}
const PREVIEW_DEBOUNCE_MS=140;
function schedulePreview() {
  clearTimeout(previewTimer);
  previewTimer=setTimeout(()=>{previewTimer=0;preview();},PREVIEW_DEBOUNCE_MS);
}
function flushPreview() {
  if(!previewTimer) return;
  clearTimeout(previewTimer);previewTimer=0;preview();
}
function renderEngineCardVisibility() {
  const hidden=Boolean(state.settings.engineCardHidden);
  $('engines').hidden=hidden;
  $('engines').closest('.setup').classList.toggle('engine-hidden',hidden);
  const button=$('engineVisibilityToggle');
  button.setAttribute('aria-pressed',String(hidden));
  button.setAttribute('aria-label',hidden ? 'Motor kartını göster' : 'Motor kartını gizle');
  button.title=hidden ? 'Motor kartını göster' : 'Motor kartını gizle';
  button.innerHTML=hidden
    ? '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8"/><path d="M9.9 5.2A11.7 11.7 0 0 1 12 5c5.2 0 8.8 4.8 9.5 6-.3.5-1.2 1.8-2.8 3.1M6.2 6.2C3.9 7.7 2.7 10 2.5 11c.7 1.2 4.3 6 9.5 6 1 0 1.9-.2 2.7-.5"/></svg>'
    : '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 12s3.5-7 9.5-7 9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7Z"/><circle cx="12" cy="12" r="2.5"/></svg>';
}
function renderDownloadCardVisibility() {
  const hidden=Boolean(state.settings.downloadCardHidden);
  $('modes').hidden=hidden;
  $('modes').closest('.setup').classList.toggle('download-hidden',hidden);
  const button=$('downloadVisibilityToggle');
  button.setAttribute('aria-pressed',String(hidden));
  button.setAttribute('aria-label',hidden ? 'İndirme kartını göster' : 'İndirme kartını gizle');
  button.title=hidden ? 'İndirme kartını göster' : 'İndirme kartını gizle';
  button.innerHTML=hidden
    ? '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8"/><path d="M9.9 5.2A11.7 11.7 0 0 1 12 5c5.2 0 8.8 4.8 9.5 6-.3.5-1.2 1.8-2.8 3.1M6.2 6.2C3.9 7.7 2.7 10 2.5 11c.7 1.2 4.3 6 9.5 6 1 0 1.9-.2 2.7-.5"/></svg>'
    : '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 12s3.5-7 9.5-7 9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7Z"/><circle cx="12" cy="12" r="2.5"/></svg>';
}
function renderButtons() {
  for (const [id,key] of [['engines','engine'],['modes','mode']]) {
    for (const b of $(id).querySelectorAll('button[data-value]')) {
      const active = b.dataset.value === state.settings[key];
      b.classList.toggle('active',active); b.setAttribute('aria-pressed',String(active));
    }
  }
  for(const button of $('frameTimes').querySelectorAll('button[data-frame-time]')) {
    const active=button.dataset.frameTime===state.settings.frameTime;
    button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));
  }
  $('modeHint').dataset.mode=state.settings.mode;
  const mode=state.settings.mode;
  $('frameTimeTitle').textContent=mode==='still' ? 'Kesit süresi' : 'Kare zamanı';
  $('frameTimeTag').textContent=mode==='still' ? 'Sessiz video · SClip' : 'JPG · özgün çözünürlük';
  const legacyCustom=state.settings.frameTime==='custom';
  $('frameCustomNote').hidden=!legacyCustom;
  $('frameCustomNote').textContent=legacyCustom
    ? 'Önceden kaydedilmiş özel zaman korunuyor: '+String(state.settings.frameCustomTime || '—')+' saniye. Yeni seçim için 0,5 veya 1,0 saniyeye dokunun.'
    : '';
  $('modeHint').textContent={av:'En iyi görüntü + en iyi ses. Uyumlu kapsayıcıyı yt-dlp seçer.',video:'En iyi sessiz video akışı. Ses eklenmez.',audio:'En iyi ses akışı, kaynak biçimi korunarak çıkarılır.',still:'En iyi sessiz video akışının ilk 1 saniyesi.',frame:'Seçilen zamanda tek JPG kare; geçici video silinir.',frame_sclip:'Kısa kesit ve kare birlikte kaydedilir.'}[mode];
}
function renderCuts() {
  $('cuts').textContent='';
  $('cutLabels').hidden=!state.cuts.length;
  $('cutCount').textContent=state.cuts.length ? state.cuts.length+' kesit' : 'Tam video';
  $('fullVideo').disabled=!state.cuts.length;
  $('cutHint').textContent=state.cuts.length ? 'Saniye gir; sondan saymak için -3 / inf kullan. Tüm linkler ve kesitler tek komutta, çıktılar ayrı dosyalarda. Yeniden kodlama zorlanmaz; başlangıç anahtar kareye kayabilir.' : 'Tam video seçili. İstersen birden fazla kesit ekleyebilirsin.';
  state.cuts.forEach((c,i) => {
    const row = document.createElement('div'); row.className='cut';
    for (const [key,label] of [['start','Başlangıç'],['end','Bitiş']]) {
      const inp = document.createElement('input'); inp.value=c[key]; inp.placeholder=label;
      inp.setAttribute('aria-label',label+' kesit '+(i+1));
      inp.oninput=()=>{ c[key]=inp.value; scheduleSave(); schedulePreview(); }; row.append(inp);
    }
    const del=document.createElement('button'); del.textContent='×';
    del.setAttribute('aria-label','Kesit '+(i+1)+' sil');
    del.onclick=()=>{ state.cuts.splice(i,1); renderCuts(); save(); preview(); };
    row.append(del); $('cuts').append(row);
  });
}
function renderNotesTabs() {
  const active=state.activeNotesTab==='reels' ? 'reels' : 'stories';
  $('notesTabs').dataset.active=active;
  for(const button of $('notesTabs').querySelectorAll('button[data-note-tab]')) {
    const selected=button.dataset.noteTab===active;
    button.classList.toggle('active',selected);
    button.setAttribute('aria-selected',String(selected));
    button.tabIndex=selected ? 0 : -1;
  }
}
function renderNotesCount(immediate=false) {
  const editor=$('notes'),empty=!editor.value.trim();editor.classList.toggle('notes-empty',empty);editor.parentElement.classList.toggle('notes-empty',empty);notesView.render();
  if(notesCountTimer) clearTimeout(notesCountTimer);
  const update=()=>{notesCountTimer=0;$('notesCount').textContent=Builder.countNoteLinks(editor.value)+' bağlantı';};
  if(immediate) update(); else notesCountTimer=setTimeout(update,500);
}
let renderedLinksKey=null;
function renderLinks(urls) {
  const key=JSON.stringify(urls);if(key===renderedLinksKey)return;renderedLinksKey=key;
  $('count').textContent=urls.length+' bağlantı';
  $('linkList').textContent='';
  const rows=document.createDocumentFragment();
  urls.forEach((url,i)=>{
    const u=new URL(url), parts=u.pathname.split('/').filter(Boolean);
    const row=document.createElement('div'); row.className='link-row';
    const index=document.createElement('span');index.className='link-index';index.textContent=i+1;
    const meta=document.createElement('div');meta.className='link-meta';
    const title=document.createElement('strong');
    title.textContent=parts[0]==='stories' ? '@'+parts[1]+' · Story' : (['reel','reels'].includes(parts[0]) ? 'Reels · '+parts[1] : u.hostname);
    const link=document.createElement('small');link.textContent=url;link.title=url;
    meta.append(title,link);
    const remove=document.createElement('button');remove.textContent='×';remove.setAttribute('aria-label','Bağlantı '+(i+1)+' sil');
    remove.onclick=()=>{state.links=Builder.removeUrl(state.links,url);$('links').value=state.links;save();preview();};
    row.append(index,meta,remove);rows.append(row);
  });
  $('linkList').append(rows);
}
let renderedSelectionKey=null;
function renderSelection(urls) {
  const key=JSON.stringify([urls,state.settings.mode,state.selection]);
  if(key===renderedSelectionKey)return;
  renderedSelectionKey=key;
  $('cutSection').hidden = !urls.length || !['av','video'].includes(state.settings.mode);
  $('frameSection').hidden = !urls.length || !['frame','frame_sclip'].includes(state.settings.mode);
  const kinds=urls.map(Builder.collectionKind).filter(Boolean);
  $('itemSection').hidden=!kinds.length;
  const active=kinds.length && Object.keys(state.selection).some(k=>String(state.selection[k]).trim());
  $('itemSection').classList.toggle('has-selection',Boolean(active));
  $('itemBadge').textContent=active ? 'Etkin' : 'İsteğe bağlı';
  const scope=kinds.includes('profile') ? 'Profil bağlantısı gönderi listesi içindir; motorun profil desteğine bağlıdır. Story listesi için /stories/hesap/ kullanın. Sıra, yt-dlp’nin döndürdüğü listedeki sıradır.' : 'Story hesap listesi veya post içindeki öğeler seçilir. Sıra, yt-dlp’nin döndürdüğü listedeki sıradır; tarih sırası garanti edilmez.';
  $('itemScope').textContent=scope+' Sıra numaraları yalnızca video içeriklerine göredir; fotoğraflar sayılmaz. Örneğin 6 hikâyenin 2. ve 5. öğeleri videoysa, burada 1 ve 2 kullanılır.';
}
function buildCommand(input) {
  const result=Builder.build(input);
  const extra=String(input.settings && input.settings.extraCommands || '').trim();
  if(extra) result.command=result.command.replace(/\s+$/,'')+' && '+extra;
  return result;
}
function preview() {
  if(previewTimer) {clearTimeout(previewTimer);previewTimer=0;}
  try {
    const result=buildCommand(state);
    renderLinks(result.urls);renderSelection(result.urls);
    if($('commandDetails').open) $('output').textContent=result.command; $('error').textContent=''; $('copy').disabled=copying; $('copy').setAttribute('aria-disabled',String(copying));
    $('commandCount').textContent=result.commandCount+' komut';$('commandTitle').textContent='Komut hazır';
    return result;
  } catch(e) {
    const urls=Builder.parseUrls(state.links,true);
    renderLinks(urls);renderSelection(urls);
    $('error').textContent=e.message; if($('commandDetails').open) $('output').textContent=''; $('copy').disabled=true; $('copy').setAttribute('aria-disabled','true');
    $('commandCount').textContent='—';$('commandTitle').textContent='Komut';
    return null;
  }
}
$('commandDetails').addEventListener('toggle',()=>{if($('commandDetails').open) preview();});
function hydrate() {
  $('links').value=state.links; $('newLink').value=state.newLink; $('notes').value=state[activeNotesField()] || '';notesEditorSnapshot=$('notes').value;
  renderNotesTabs();
  $('extraCommands').value=state.settings.extraCommands || '';
  for(const [key,id] of [['only','itemOnly'],['after','itemAfter'],['before','itemBefore']]) $(id).value=state.selection[key];
  for (const key of ['folder','cookies','requests','min','max','thumb','overwrite','extraCommands','copyAction'])
    $(key)[['thumb','overwrite'].includes(key)?'checked':'value']=state.settings[key];
  syncCopyActionTrigger();
  renderButtons(); renderEngineCardVisibility(); renderDownloadCardVisibility(); renderCuts(); renderNotesCount(true); preview(); renderCommandChain();
}
async function copyText(text) {
  if (native) { if (!native.copy(text)) throw Error('Pano işlemi başarısız.'); }
  else await navigator.clipboard.writeText(text);
}

const COMMAND_CHAIN_TTL_MS=60*60*1000;
function commandChainMessage(tr,en){return document.documentElement.lang==='en' ? en : tr;}
function formatChainTime(value) {
  const raw=String(value);
  if(raw==='inf') return commandChainMessage('Son','End');
  const seconds=Number(raw);
  if(!Number.isFinite(seconds)) return raw+'s';
  if(seconds<0) return raw+'s';
  const whole=Math.floor(seconds),fraction=seconds-whole;
  const sec=String(whole%60).padStart(2,'0')+(fraction ? String(fraction).slice(1) : '');
  const minutes=Math.floor(whole/60)%60,hours=Math.floor(whole/3600);
  return hours ? String(hours).padStart(2,'0')+':'+String(minutes).padStart(2,'0')+':'+sec :
    String(minutes).padStart(2,'0')+':'+sec;
}
function commandChainSummary(result) {
  const settings=result.settings||{},mode=settings.mode;
  const motor=settings.engine==='normal' ? commandChainMessage('Normal','Normal') : commandChainMessage('Deneysel','Experimental');
  const modes={
    av:commandChainMessage('Tam Video','Full Video'),
    video:commandChainMessage('Yalnızca Video','Video Only'),
    audio:commandChainMessage('Yalnızca Ses','Audio Only'),
    still:commandChainMessage('Yalnızca Kesit','Clip Only'),
    frame:commandChainMessage('Yalnızca Kare','Single Frame'),
    frame_sclip:commandChainMessage('Kesit ve Kare','Clip and Frame')
  };
  let range='';
  if(Array.isArray(result.cuts)&&result.cuts.length) {
    range=result.cuts.map(c=>formatChainTime(c.start)+'–'+formatChainTime(c.end)).join(', ');
  } else if(mode==='still') {
    range=formatChainTime('0')+'–'+formatChainTime('1');
  } else if(mode==='frame'||mode==='frame_sclip') {
    const time=settings.frameTime==='custom' ? settings.frameCustomTime : (settings.frameTime || '0.5');
    range=formatChainTime(time);
  }
  const urls=(result.urls||[]).map(value=>{
    try {
      const url=new URL(value);
      const parts=url.pathname.split('/').filter(Boolean);
      if(parts[0]==='stories' && parts.length>=3)
        return parts[1]+'/...'+parts[2].slice(-3);
      if(parts[0]==='reel' && parts[1])
        return 'reel/'+parts[1];
      return parts.length>1 ? parts.slice(0,2).join('/')+'/...' : (parts[0]||'...')+'/...';
    } catch(e) { return String(value); }
  });
  return motor+' · '+(modes[mode]||mode)+(range ? ' · '+range : '')+'\n'+urls.join(' · ');
}
function renderCommandChain() {
  const list=$('chainList'),records=state.commandChain||[];
  list.textContent='';
  $('chainCount').textContent=records.length+' '+commandChainMessage('komut','commands');
  $('chainEmpty').hidden=records.length>0;
  $('chainCopy').disabled=!records.length;
  $('chainClear').disabled=!records.length;
  const additions=document.createDocumentFragment();
  records.forEach(record=>{
    const wrap=document.createElement('div');wrap.className='chain-record-wrap';
    const item=document.createElement('div');item.className='chain-record';
    item.contentEditable='true';item.spellcheck=false;item.textContent=record.summary;
    item.setAttribute('role','textbox');
    item.setAttribute('aria-label',commandChainMessage('Komut kaydı. Bir bölümünü silmek tüm komutu kaldırır.','Command entry. Deleting any part removes the entire command.'));
    const remove=()=>removeCommandChainEntry(record.id);
    item.addEventListener('beforeinput',event=>{
      if(event.inputType&&event.inputType.startsWith('delete')) {event.preventDefault();remove();}
      else event.preventDefault();
    });
    item.addEventListener('keydown',event=>{
      if(event.key==='Backspace'||event.key==='Delete') {event.preventDefault();remove();}
      else if(event.key==='Enter') event.preventDefault();
    });
    item.addEventListener('cut',event=>{event.preventDefault();remove();});
    wrap.appendChild(item);additions.appendChild(wrap);
  });
  list.append(additions);
}
function pruneCommandChain() {
  const previous=state.commandChain||[],now=Date.now();
  const active=previous.filter(record=>now-Number(record.createdAt)<COMMAND_CHAIN_TTL_MS);
  if(active.length===previous.length) return true;
  state.commandChain=active;
  if(!save()) {state.commandChain=previous;return false;}
  if($('chainDialog').open) renderCommandChain();
  return true;
}
function removeCommandChainEntry(id) {
  const previous=state.commandChain;
  state.commandChain=previous.filter(record=>record.id!==id);
  if(!save()) {state.commandChain=previous;$('chainStatus').textContent=$('status').textContent;return;}
  renderCommandChain();
}
function openCommandChain() {
  pruneCommandChain();
  closeHistory();closeSettings();
  renderCommandChain();
  if(!$('chainDialog').open) $('chainDialog').showModal();
}
function closeCommandChain() {
  if($('chainDialog').open) $('chainDialog').close();
  $('chainBtn').focus();
}
function addCommandToChain(result) {
  const now=Date.now();
  const current=(state.commandChain||[]).filter(record=>now-Number(record.createdAt)<COMMAND_CHAIN_TTL_MS);
  const record={id:now.toString(36)+'-'+Math.random().toString(36).slice(2,9),
    createdAt:now,command:result.command,summary:commandChainSummary(result)};
  state.commandChain=[...current,record];
}
async function copyCommandChain() {
  if(!pruneCommandChain()) return;
  const commands=(state.commandChain||[]).map(record=>record.command).filter(command=>typeof command==='string'&&command.trim());
  if(!commands.length) return;
  try {
    await copyText(commands.join(' && '));
    $('chainStatus').textContent=commandChainMessage('Komut zinciri kopyalandı.','Command chain copied.');
  } catch(e) {
    $('chainStatus').textContent=e.message||commandChainMessage('Komut zinciri kopyalanamadı.','Could not copy command chain.');
  }
}
$('chainClose').onclick=closeCommandChain;
$('chainDialog').addEventListener('cancel',event=>{event.preventDefault();closeCommandChain();});
$('chainClear').onclick=()=>{
  const previous=state.commandChain;
  state.commandChain=[];
  if(!save()) {state.commandChain=previous;$('chainStatus').textContent=$('status').textContent;return;}
  renderCommandChain();
};
$('chainCopy').onclick=copyCommandChain;
$('chainBtn').onclick=openCommandChain;

async function copyTaggedNoteGroup(text,tag,count) {
  try {await copyText(text);$('notesStatus').textContent=tag+' grubu kopyalandı · '+count+' bağlantı';}
  catch(e) {$('notesStatus').textContent=e.message || 'Grup panoya kopyalanamadı.';}
}
function exportText(text,filename) {
  if (native) { native.exportText(text,filename); return; }
  const url=URL.createObjectURL(new Blob([text],{type:filename.endsWith('.json') ? 'application/json;charset=utf-8' : 'text/plain;charset=utf-8'}));
  const a=document.createElement('a'); a.href=url; a.download=filename; a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
const historyCommandCache=new WeakMap();
function historyCommand(record) {
  const cached=historyCommandCache.get(record);
  if(cached!==undefined) return cached;
  const snapshot=record.snapshot;
  let command;
  if(!snapshot || !snapshot.settings || typeof snapshot.links!=='string' || !Array.isArray(snapshot.cuts))
    command=typeof record.command==='string' ? record.command : '';
  else command=buildCommand({...snapshot,settings:Builder.normalizeSettings(snapshot.settings,snapshot.schema)}).command;
  historyCommandCache.set(record,command);
  return command;
}
function historyText(records) {
  return records.map(h=>new Date(h.date).toLocaleString('tr-TR')+' | '+(Array.isArray(h.urls) ? h.urls.length : h.count)+' bağlantı | '+({video:'Yalnızca Video',frame:'Yalnızca Kare',frame_sclip:'Kesit ve Kare',still:'Yalnızca Kesit'}[h.mode] || h.mode)+' | '+h.engine+
    '\nYalnızca komut oluşturuldu ve kopyalandı.\n'+(h.urls || []).join('\n')+'\n'+
    (h.snapshot ? JSON.stringify(h.snapshot.settings,null,2)+'\nÖğe seçimi: '+JSON.stringify(h.snapshot.selection || {})+'\nKesitler: '+JSON.stringify(h.snapshot.cuts)+'\n' : '')+historyCommand(h)).join('\n\n');
}
let notesDailyHistoryCacheSource=null,notesDailyHistoryCacheRecords=[];
function getNotesDailyHistoryRecords() {
  const source=state.notesDailyHistory;
  if(source===notesDailyHistoryCacheSource) return notesDailyHistoryCacheRecords;
  notesDailyHistoryCacheSource=source;
  notesDailyHistoryCacheRecords=source.map(record=>{
    const notes=Builder.mergeDailyNotes('',record.notes);
    return {...record,notes,linkCount:Builder.countNoteLinks(notes)};
  }).filter(record=>record.notes).sort((a,b)=>b.date.localeCompare(a.date));
  return notesDailyHistoryCacheRecords;
}
function allHistoryText() {
  syncCombinedLinkNotes();
  const notes=getNotesDailyHistoryRecords().map(record=>{
    const [year,month,day]=record.date.split('-').map(Number);
    return new Date(year,month-1,day).toLocaleDateString('tr-TR',{day:'numeric',month:'long',year:'numeric'})+
      ' | '+record.linkCount+' bağlantı'+'\n'+(record.notes||'');
  }).join('\n\n');
  return ['İŞLEM GEÇMİŞİ',historyText(state.history),'NOT GÜNLÜĞÜ',notes,'LİNK NOTLARI',state.notes||''].join('\n\n');
}
function button(label, icon, action) {
  const b=document.createElement('button');
  b.className='history-icon-button';b.setAttribute('aria-label',label);b.title=label;
  let svg;
  if(icon==='edit') {
    svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');
    svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.5');
    svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');
    const path=document.createElementNS('http://www.w3.org/2000/svg','path');
    path.setAttribute('d','M14.5 5.5l4 4M5 20l3.4-.7a3 3 0 0 0 1.5-.8L19 9.4a3 3 0 0 0-4.2-4.2l-9.1 9.1a3 3 0 0 0-.8 1.5L4.2 19.2a.7.7 0 0 0 .8.8Z');
    svg.append(path);
  } else svg=$(icon==='copy'?'copy':'notesClear').querySelector('svg').cloneNode(true);
  svg.setAttribute('aria-hidden','true');b.append(svg);
  b.onclick=async()=>{ try { await action(); } catch(e) { $('status').textContent=e.message; alert(e.message); } };
  return b;
}
function askConfirm(message,{title='Silme işlemi',accept='Sil',bottom=false}={}) {
  const dialog=$('confirmDialog');dialog.classList.toggle('bottom-positioned',bottom);
  $('confirmTitle').textContent=title;$('confirmMessage').textContent=message;$('confirmAccept').textContent=accept;
  return new Promise(resolve=>{
    let settled=false;
    const onClose=()=>{
      // close events are queued; ignore an earlier prompt's event if a new prompt has already opened.
      if(dialog.open)return;
      dialog.removeEventListener('close',onClose);
      dialog.classList.remove('bottom-positioned');
      if(!settled){settled=true;resolve(false);}
    };
    const finish=value=>{if(settled)return;settled=true;dialog.close();resolve(value);};
    $('confirmCancel').onclick=()=>finish(false);$('confirmAccept').onclick=()=>finish(true);
    dialog.addEventListener('close',onClose);
    dialog.showModal();$('confirmCancel').focus();
  });
}
const HISTORY_PAGE_SIZE=50;
let historyVisibleCount=HISTORY_PAGE_SIZE,historyRenderedDays=new Map(),historyRenderedCount=0;
function showHistory(keepPage=false) {
  const root=$('history');
  if(!keepPage) {
    historyVisibleCount=HISTORY_PAGE_SIZE;historyRenderedDays=new Map();historyRenderedCount=0;root.textContent='';
  } else {
    const more=root.querySelector('#historyMore');if(more)more.remove();
  }
  if(!state.history.length) {root.textContent='Henüz kayıt yok.';return;}
  const end=Math.min(state.history.length,historyVisibleCount);
  if(historyRenderedCount>=end) return;
  const additions=document.createDocumentFragment();
  for(let i=historyRenderedCount;i<end;i++) {
    const h=state.history[i],d=new Date(h.date),key=d.toLocaleDateString('tr-TR');
    let day=historyRenderedDays.get(key);
    if(!day) {
      day=document.createElement('details');day.className='history-day';
      const title=document.createElement('summary');
      title.textContent=d.toLocaleDateString('tr-TR',{day:'numeric',month:'long',year:'numeric'});
      day.append(title);historyRenderedDays.set(key,day);additions.append(day);
    }
    const item=document.createElement('details');item.className='history-item';
    const summary=document.createElement('summary');
    summary.textContent=d.toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit'})+' | '+(Array.isArray(h.urls) ? h.urls.length : h.count)+' bağlantı | '+
      ({av:'Tam Video',video:'Yalnızca Video',audio:'Yalnızca Ses',still:'Yalnızca Kesit',frame:'Yalnızca Kare',frame_sclip:'Kesit ve Kare'}[h.mode] || h.mode)+' | '+(h.engine==='normal'?'Normal':'Deneysel');
    item.append(summary);
    let loaded=false;
    item.addEventListener('toggle',()=>{
      if(!item.open || loaded)return;loaded=true;
      const pre=document.createElement('pre');pre.textContent=historyText([h]);item.append(pre);
      const actions=document.createElement('div');actions.className='group history-item-actions';
      actions.append(button('Tekrar düzenle','edit',()=>{
        if(!h.snapshot) {alert('Eski prototip kaydında düzenleme bilgisi bulunmuyor. Komutu kopyalayabilirsiniz.');return;}
        state.settings=Builder.normalizeSettings(h.snapshot.settings,h.snapshot.schema);state.schema=3;state.links=h.snapshot.links;
        state.cuts=JSON.parse(JSON.stringify(h.snapshot.cuts));state.selection={only:'',after:'',before:'',...h.snapshot.selection};save();hydrate();closeHistory();window.scrollTo(0,0);
      }),
      button('Kopyala','copy',()=>{
        const command=historyCommand(h);if(!command)throw Error('Bu eski kaydı güncel kurallarla oluşturmak için bağlantılarını yeniden girin.');
        return copyText(command);
      }),
      button('Sil','delete',async()=>{
        if(!await askConfirm('Bu işlem geçmişi kaydı silinsin mi?',{title:'Kaydı sil'}))return;
        const old=state.history;state.history=old.filter((_,n)=>n!==i);
        try {persist();} catch(e) {state.history=old;throw e;}
        showHistory();
      }));
      item.append(actions);
    });
    day.append(item);
  }
  root.append(additions);historyRenderedCount=end;
  if(historyVisibleCount<state.history.length) {
    const remaining=state.history.length-historyVisibleCount;
    const moreButton=document.createElement('button');moreButton.id='historyMore';moreButton.type='button';moreButton.className='quiet';
    moreButton.textContent=Math.min(HISTORY_PAGE_SIZE,remaining)+' kayıt daha göster';
    moreButton.onclick=()=>{historyVisibleCount=Math.min(state.history.length,historyVisibleCount+HISTORY_PAGE_SIZE);showHistory(true);};
    root.append(moreButton);
  }
}
function showNotesDailyHistory() {
  const root=$('notesDailyHistory');root.textContent='';
  const records=getNotesDailyHistoryRecords();
  if(!records.length) {root.textContent='Henüz not günlüğü kaydı yok.';return;}
  const entries=document.createDocumentFragment();
  for(const record of records) {
    const section=document.createElement('details');section.className='daily-note-item';
    const title=document.createElement('summary');
    const [year,month,day]=record.date.split('-').map(Number);
    title.textContent=new Date(year,month-1,day).toLocaleDateString('tr-TR',{day:'numeric',month:'long',year:'numeric'})+
      ' · '+record.linkCount+' bağlantı';
    section.append(title);
    section.addEventListener('toggle',()=>{
      if(!section.open || section.querySelector('pre'))return;
      const body=document.createElement('pre');body.textContent=record.notes;section.append(body);
    });
    entries.append(section);
  }
  root.append(entries);
}
function showHistoryPanel(panel) {
  const notes=panel==='notes';
  $('historyView').hidden=notes;$('notesLogView').hidden=!notes;
  $('historyTab').classList.toggle('active',!notes);$('historyTab').setAttribute('aria-selected',String(!notes));
  $('notesLogTab').classList.toggle('active',notes);$('notesLogTab').setAttribute('aria-selected',String(notes));
  if(notes) showNotesDailyHistory(); else showHistory();
}
for (const key of ['folder','cookies','requests','min','max','thumb','overwrite','extraCommands','copyAction']) {
  $(key).oninput=()=>{ state.settings[key]=['thumb','overwrite'].includes(key)?$(key).checked:$(key).value; scheduleSave(); schedulePreview(); };
}
function syncCopyActionTrigger(){
  const value=$('copyAction').value;
  $('copyActionCurrent').textContent=value==='chain'
    ? (document.documentElement.lang==='en'?'New · Add to Command Chain':'Yeni İşlev · Komut Zincirine Ekle')
    : (document.documentElement.lang==='en'?'Classic · Copy to clipboard':'Eski İşlev · Panoya Kopyala');
  document.querySelectorAll('.copy-action-option').forEach(option=>{
    const selected=option.dataset.copyAction===value;
    option.classList.toggle('selected',selected);
    option.setAttribute('aria-pressed',String(selected));
  });
}
$('copyActionTrigger').onclick=()=>{syncCopyActionTrigger();$('copyActionDialog').showModal();};

$('copyActionDialog').addEventListener('click',e=>{
  if(e.target===$('copyActionDialog')) $('copyActionDialog').close();
});
$('copyActionDialog').querySelectorAll('[data-copy-action]').forEach(option=>{
  option.onclick=()=>{
    $('copyAction').value=option.dataset.copyAction;
    $('copyAction').dispatchEvent(new Event('change',{bubbles:true}));
    $('copyActionDialog').close();
  };
});
$('copyAction').onchange=()=>{state.settings.copyAction=$('copyAction').value;save();syncCopyActionTrigger();};
$('engineVisibilityToggle').onclick=()=>{ state.settings.engineCardHidden=!state.settings.engineCardHidden; if(!save()) state.settings.engineCardHidden=!state.settings.engineCardHidden; renderEngineCardVisibility(); };
$('downloadVisibilityToggle').onclick=()=>{ state.settings.downloadCardHidden=!state.settings.downloadCardHidden; if(!save()) state.settings.downloadCardHidden=!state.settings.downloadCardHidden; renderDownloadCardVisibility(); };
for (const [id,key] of [['engines','engine'],['modes','mode']]) $(id).onclick=e=>{
  const b=e.target.closest('button[data-value]'); if (!b) return;
  state.settings[key]=b.dataset.value; save(); renderButtons(); preview();
};
$('frameTimes').onclick=e=>{
  const button=e.target.closest('button[data-frame-time]');if(!button)return;
  state.settings.frameTime=button.dataset.frameTime;save();renderButtons();preview();
};
function appendLinks(text, fromClipboard) {
  const urls=Builder.parseUrls(text,fromClipboard);
  if(!urls.length) throw Error(fromClipboard ? 'Panoda uygun Instagram bağlantısı yok.' : 'Eklemek için bir Instagram bağlantısı girin.');
  const existing=new Set(Builder.parseUrls(state.links,true));
  const added=urls.filter(url=>!existing.has(url));
  if(added.length) {
    // Preserve even an unfinished/manual draft; append only new canonical URLs.
    state.links=(state.links+'\n'+added.join('\n')).trim();
    $('links').value=state.links; preview();
  }
  $('linkStatus').textContent=added.length ? added.length+' bağlantı eklendi.' : 'Bu bağlantılar zaten listede.';
  return added.length;
}
$('addLink').onclick=()=>{
  const previousLinks=state.links,previousDraft=state.newLink;
  try {
    appendLinks($('newLink').value,false);
    state.newLink='';$('newLink').value='';
    if(!save()) throw Error($('status').textContent || 'Veriler kaydedilemedi.');
  } catch(e) {
    state.links=previousLinks;state.newLink=previousDraft;
    $('links').value=previousLinks;$('newLink').value=previousDraft;preview();
    $('linkStatus').textContent=e.message;
  }
};
$('paste').onclick=async()=>{
  try {
    const text=native ? native.readClipboard() : await navigator.clipboard.readText();
    if(!text || !text.trim()) throw Error('Pano boş veya metin içermiyor.');
    const previousLinks=state.links;
    if(appendLinks(text,true) && !save()) {
      state.links=previousLinks;$('links').value=previousLinks;preview();
      throw Error($('status').textContent || 'Veriler kaydedilemedi.');
    }
  } catch(e) {$('linkStatus').textContent=e.message || 'Pano okunamadı.';}
};
$('newLink').oninput=()=>{state.newLink=$('newLink').value;scheduleSave();};
$('newLink').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('addLink').click();}};
for(const [key,id] of [['only','itemOnly'],['after','itemAfter'],['before','itemBefore']]) $(id).oninput=()=>{state.selection[key]=$(id).value;scheduleSave();schedulePreview();};
$('fullVideo').onclick=()=>{state.cuts=[];renderCuts();save();preview();};
$('links').oninput=e=>{
  let value=$('links').value;
  if(e.inputType==='insertFromPaste') {
    const normalized=Builder.normalizeBareUsernames(value);
    if(normalized!==value) {$('links').value=normalized;value=normalized;}
  }
  state.links=value; scheduleSave(); schedulePreview();
};
$('links').addEventListener('blur',()=>{
  const normalized=Builder.normalizeBareUsernames($('links').value);
  if(normalized!==$('links').value) {$('links').value=normalized;state.links=normalized;scheduleSave();schedulePreview();}
  flushScheduledSave();flushPreview();
});
document.addEventListener('focusout',e=>{
  if(e.target && e.target.matches('input,textarea')) {
    flushScheduledSave();
    if(e.target.id!=='notes') flushPreview();
  }
});
document.addEventListener('change',e=>{if(e.target && e.target.id!=='notes') flushPreview();});
$('addCut').onclick=()=>{state.cuts.push({start:'0',end:'1'}); renderCuts(); save(); preview();};
$('copy').onclick=async()=>{
  if(copying) return;
  const result=preview(); if (!result) return;
  const snapshot=JSON.parse(JSON.stringify({schema:3,settings:state.settings,links:state.links,cuts:state.cuts,selection:state.selection}));
  copying=true; $('copy').disabled=true;
  try {
    // Require pending edits to be durably saved before attempting any destructive post-copy change.
    if(!flushScheduledSave()) throw Error($('status').textContent || 'Veriler kaydedilemedi.');
    const oldCommandChain=state.commandChain;
    const chainOnly=state.settings.copyAction==='chain';
    if(chainOnly) addCommandToChain(result);
    else await copyText(result.command);
    const oldHistory=state.history, oldLinks=state.links, oldCuts=state.cuts, oldSelection=state.selection, oldSettings=state.settings;
    const latestRecord=state.history[0];
    const duplicate=Boolean(latestRecord) && historyCommand(latestRecord)===result.command;
    if(!duplicate) {
      const record={date:new Date().toISOString(),count:result.urls.length,urls:result.urls,
        engine:result.settings.engine,mode:result.settings.mode,snapshot};
      state.history=[record,...state.history];
    }
    // Do not erase text added while the asynchronous clipboard operation ran.
    if(state.links===snapshot.links) state.links='';
    if(JSON.stringify(state.cuts)===JSON.stringify(snapshot.cuts)) state.cuts=[];
    if(JSON.stringify(state.selection)===JSON.stringify(snapshot.selection)) state.selection={only:'',after:'',before:''};
    try { persist(); }
    catch(e) {
      state.history=oldHistory; state.links=oldLinks; state.cuts=oldCuts; state.selection=oldSelection;
      state.settings=oldSettings;
      state.commandChain=oldCommandChain;
      throw Error((chainOnly ? commandChainMessage('Komut zincire eklendi, kayıt tamamlanamadı; bağlantılar korundu: ','Command added to chain, but saving failed; links were kept: ') : commandChainMessage('Komut kopyalandı, kayıt tamamlanamadı; bağlantılar korundu: ','Command copied, but saving failed; links were kept: '))+e.message);
    }
    hydrate();renderCommandChain();
    $('status').textContent=chainOnly ? commandChainMessage('Komut zincire eklendi · Geçmişte kayıtlı','Command added to chain · Saved in history') : commandChainMessage('Komut kopyalandı · Geçmişte kayıtlı','Command copied · Saved in history');
  } catch(e) { $('status').textContent=e.message; }
  finally {copying=false;preview();}
};
function closeHistory() {
  $('historyPanel').hidden=true;
  $('historyBtn').setAttribute('aria-expanded','false');
}
function closeSettings() {
  $('settingsPanel').hidden=true;
  $('settingsBtn').setAttribute('aria-expanded','false');
}
$('settingsBtn').onclick=()=>{
  const expanded=$('settingsPanel').hidden;
  if(expanded) closeHistory();
  $('settingsPanel').hidden=!expanded;
  $('settingsBtn').setAttribute('aria-expanded',String(expanded));
};
$('historyBtn').onclick=()=>{
  if(!$('historyPanel').hidden) {closeHistory();return;}
  closeSettings();
  showHistoryPanel('commands');
  $('historyPanel').hidden=false;
  $('historyBtn').setAttribute('aria-expanded','true');
};
$('historyTab').onclick=()=>showHistoryPanel('commands');
$('notesLogTab').onclick=()=>showHistoryPanel('notes');
$('clear').onclick=()=>{
  askConfirm('Tüm işlem geçmişi kalıcı olarak silinsin mi?',{title:'İşlem geçmişini temizle',accept:'Tümünü sil'}).then(confirmed=>{
  if (!confirmed) return;
  const old=state.history; state.history=[];
  try { persist(); showHistory(); } catch(e) { state.history=old; alert(e.message); }
  });
};
function validateImportedBackup(raw) {
  if(typeof raw!=='string' || raw.length>20*1024*1024) throw Error('Yedek dosyası çok büyük veya geçersiz.');
  const backup=JSON.parse(raw);
  if(!backup || backup.app!=='YT-DLP Command Builder' || !validState(backup.state)) throw Error('Bu dosya geçerli bir YT-DLP Command Builder JSON yedeği değil.');
  const incoming=backup.state;
  if(!Array.isArray(incoming.notesDailyHistory) || typeof incoming.notes!=='string' ||
     !Array.isArray(incoming.history) || !Array.isArray(incoming.cuts) ||
     !incoming.history.every(h=>h && typeof h==='object') ||
     !incoming.notesDailyHistory.every(n=>n && typeof n.date==='string' && typeof n.notes==='string'))
    throw Error('Yedek eksik veya bozuk; mevcut kayıtlar korunuyor.');
  return JSON.parse(JSON.stringify(incoming));
}
function hasImportedShellCommands(incoming) {
  return Boolean(incoming.settings.extraCommands && incoming.settings.extraCommands.trim()) ||
    (Array.isArray(incoming.commandChain) && incoming.commandChain.length>0) ||
    incoming.history.some(record=>record && (typeof record.command==='string' ||
      (record.snapshot && record.snapshot.settings && typeof record.snapshot.settings.extraCommands==='string' && record.snapshot.settings.extraCommands.trim())));
}
function stripImportedShellCommands(incoming) {
  incoming.settings.extraCommands='';
  incoming.commandChain=[];
  for(const record of incoming.history) if(record && typeof record==='object') {
    delete record.command;
    if(record.snapshot && record.snapshot.settings) record.snapshot.settings.extraCommands='';
  }
}
async function importBackupText(raw) {
  try {
    const imported=validateImportedBackup(raw);
    if(!await askConfirm('JSON yedeğindeki ayarlar, işlem geçmişi, Not Günlüğü, Link Notları ve taslaklar geri yüklensin mi? Komutlar ayrıca onaylanmadıkça içe aktarılmaz.',{title:'Yedeği içe aktar',accept:'Geri yükle'})) return;
    if(hasImportedShellCommands(imported)) {
      const approve=await askConfirm('Bu yedek Ek Komutlar, komut zinciri veya işlem geçmişinde özel kabuk komutları içeriyor. Bunları geri yüklemek güvenilmeyen komutları kopyalanabilir alanlara taşıyabilir. Bu komutları yine de içe aktarmak istiyor musunuz?',{title:'Kabuk komutlarını geri yükle?',accept:'Komutları geri yükle'});
      if(!approve) stripImportedShellCommands(imported);
    }
    if(storageError) throw Error(storageError);
    if(!flushScheduledSave()) throw Error($('status').textContent || 'Veriler kaydedilemedi.');
    clearTimeout(notesArchiveTimer);
    const previous=state, prevHistory=savedHistory, prevDaily=savedDailyHistory;
    try {
      state=imported;
      notesArchiveRevision++;notesArchiveCheckedRevisions.clear();
      migrateStateSchema(state);
      migrateLinkNotes(state);
      state.selection={only:'',after:'',before:'',...state.selection};
      savedHistory=null;savedDailyHistory=null;
      persist();
    } catch(e) {state=previous;savedHistory=prevHistory;savedDailyHistory=prevDaily;throw e;}
    hydrate();showHistoryPanel('commands');
    $('notesStatus').textContent='Yedek geri yüklendi.';
    alert('Yedek başarıyla içe aktarıldı.');
  } catch(e) {alert('İçe aktarma başarısız: '+e.message);}
}
window.receiveBackupImport=importBackupText;
$('importSettings').onclick=()=>{if(native && typeof native.importBackup==='function') native.importBackup();else $('importFile').click();};
$('importFile').onchange=async e=>{const file=e.target.files[0];e.target.value='';if(!file)return;try{if(file.size>20*1024*1024)throw Error('Dosya 20 MB sınırını aşıyor.');await importBackupText(await file.text());}catch(err){alert(err.message);}};
$('exportSettings').onclick=()=>{syncCombinedLinkNotes();exportText(JSON.stringify({app:'YT-DLP Command Builder',version:window.APP_VERSION,exportedAt:new Date().toISOString(),state},null,2),'yt-dlp-builder-backup.json');};
$('export').onclick=()=>exportText(allHistoryText(),'yt-dlp-history.txt');
function saveNotes() {
  notesEditorSnapshot=$('notes').value;
  const field=activeNotesField(),value=$('notes').value;
  if(state[field]!==value) notesArchiveRevision++;
  state[field]=value;
  state.notesDraftDate=localDateKey(new Date());
  noteSavePending=true;scheduleSave();clearTimeout(notesArchiveTimer);notesArchiveTimer=setTimeout(flushNotesDailyLog,700);
  $('notesStatus').textContent='Kaydediliyor…';renderNotesCount();
}
function cleanNoteUrls() {
  const editor=$('notes'), raw=editor.value, cleaned=Builder.spaceNoteGroups(Builder.cleanManualNotes(raw));
  if(raw===cleaned) {notesEditorSnapshot=raw;notesView.render();return false;}
  const mapPosition=position=>{
    const lineStart=Math.max(raw.lastIndexOf('\n',position-1),raw.lastIndexOf('\r',position-1))+1;
    const lineEndRaw=raw.indexOf('\n',position),lineEnd=lineEndRaw<0?raw.length:lineEndRaw;
    const line=raw.slice(lineStart,lineEnd),urls=Builder.parseNoteUrls(line,true);
    let offset=0;
    for(const candidate of cleaned.split(/\r?\n/)) {
      if((urls.length===1 && Builder.parseNoteUrls(candidate,true).includes(urls[0])) ||
          (!urls.length && line.trim() && candidate===line))
        return offset+Math.min(position-lineStart,candidate.length);
      offset+=candidate.length+1;
    }
    return Builder.spaceNoteGroups(Builder.cleanManualNotes(raw.slice(0,position))).length;
  };
  const selectionStart=editor.selectionStart,selectionEnd=editor.selectionEnd;
  const start=mapPosition(selectionStart),end=selectionEnd===selectionStart ? start : mapPosition(selectionEnd);
  editor.value=cleaned;editor.setSelectionRange(Math.min(start,cleaned.length),Math.min(end,cleaned.length));saveNotes();return true;
}
let noteNativePastePending=false,noteNativePasteFrame=0;
function clearPendingNotePaste() {
  noteNativePastePending=false;
  if(noteNativePasteFrame) cancelAnimationFrame(noteNativePasteFrame);
  noteNativePasteFrame=0;
}
function normalizePastedNotesNow() {
  clearPendingNotePaste();
  if(!cleanNoteUrls()) saveNotes();
}
function scheduleNativeNotePasteNormalization() {
  noteNativePastePending=true;
  if(noteNativePasteFrame) cancelAnimationFrame(noteNativePasteFrame);
  noteNativePasteFrame=requestAnimationFrame(()=>{
    noteNativePasteFrame=requestAnimationFrame(()=>{
      noteNativePasteFrame=0;
      if(noteNativePastePending) normalizePastedNotesNow();
    });
  });
}
$('notes').addEventListener('beforeinput',e=>{
  if(/^insertFromPaste/.test(e.inputType||'')) scheduleNativeNotePasteNormalization();
  if(e.inputType==='deleteByCut' || $('notes').selectionStart!==$('notes').selectionEnd) flushNotesDailyLog();
});
function insertedNoteText(previous,next) {
  let start=0;
  while(start<previous.length && start<next.length && previous[start]===next[start]) start++;
  let suffix=0;
  while(suffix<previous.length-start && suffix<next.length-start &&
      previous[previous.length-1-suffix]===next[next.length-1-suffix]) suffix++;
  return next.slice(start,next.length-suffix);
}
function isPastedInstagramContent(previous,next) {
  if(next===previous) return false;
  const inserted=insertedNoteText(previous,next);
  // Some Android WebView/IME clipboard paths report insertText instead of
  // insertFromPaste and omit the paste event. Detect a complete route in the
  // actual value difference without running the cleaner for normal keystrokes.
  return inserted.length>=8 && Builder.parseNoteUrls(inserted,true).length>0;
}
$('notes').oninput=e=>{
  const inputType=e.inputType||'',editor=$('notes');
  const previousValue=notesEditorSnapshot,currentValue=editor.value;
  // Android WebView may report clipboard insertion as insertText and skip
  // both the paste event and insertFromPaste inputType. Compare the value
  // delta so pasted Instagram routes are cleaned before focus changes.
  if(noteNativePastePending || /^insertFromPaste/.test(inputType) ||
      (!e.isComposing && isPastedInstagramContent(previousValue,currentValue))) {
    normalizePastedNotesNow();
    return;
  }
  // Defer expensive route checks until a structural boundary. Character-by-character
  // URL/tag entry must not repeatedly parse or normalize the complete note.
  const structuralEdit=e.inputType==='insertFromPaste' ||
    /^(?:insertLineBreak|insertParagraph|delete.*|historyUndo|historyRedo)$/.test(inputType) ||
    /[\s\r\n]/.test(e.data||'');
  if(!e.isComposing && structuralEdit) {
    const editor=$('notes');
    // Restore a real empty row as soon as a new tag group or section boundary is completed.
    if(Builder.spaceNoteGroups(editor.value)!==editor.value) {cleanNoteUrls();return;}
    const position=editor.selectionStart;
    const lineStart=Math.max(editor.value.lastIndexOf('\n',position-1),editor.value.lastIndexOf('\r',position-1))+1;
    const lineEndRaw=editor.value.indexOf('\n',position),lineEnd=lineEndRaw<0?editor.value.length:lineEndRaw;
    const line=editor.value.slice(lineStart,lineEnd);
    const looksLikeRoute=/^\s*(?:(?:(?:https?:\/\/)?(?:www\.)?instagram\.com\/)?(?:stories|reels?|p|tv)\/|(?:https?:\/\/)?(?:www\.)?instagram\.com\/[a-z0-9._]+(?:\/|[?#\s]|$))/i.test(line);
    if(looksLikeRoute && Builder.parseNoteUrls(line,true).length) {
      const route=line.trim().match(/^(?:(?:https?:\/\/)?(?:www\.)?instagram\.com\/)?(stories|reels?|p|tv)\//i);
      const before=editor.value.slice(0,lineStart),after=editor.value.slice(lineEnd);
      const category=route && route[1].toLowerCase();
      const needsCategorySort=category==='stories'
        ? /(?:^|\n)\s*(?:(?:https?:\/\/)?(?:www\.)?instagram\.com\/)?(?:reel|reels|p|tv)\//i.test(after)
        : Boolean(category) && /(?:^|\n)\s*(?:(?:https?:\/\/)?(?:www\.)?instagram\.com\/)?stories\//i.test(before);
      // Format-tag grouping is normalized on blur/paste, not on every tag keystroke.
      if(needsCategorySort && cleanNoteUrls())return;
    }
  }
  saveNotes();
};
$('notes').addEventListener('blur',()=>{cleanNoteUrls();flushScheduledSave();});
function insertNoteText(text) {
  if(!flushNotesDailyLog()) return;
  const editor=$('notes'), start=editor.selectionStart, end=editor.selectionEnd;
  const prefix=editor.value.slice(0,start);
  const lineStart=Math.max(prefix.lastIndexOf('\n'),prefix.lastIndexOf('\r'))+1;
  const previousLine=prefix.slice(lineStart).trim();
  const cleaned=Builder.cleanNoteUrls(text);
  const firstLine=(cleaned.split(/\r?\n/).find(line=>line.trim()) || '').trim();
  const addLineBreak=Boolean(previousLine && !/\s$/.test(prefix) && Builder.parseNoteUrls(firstLine,true).length);
  editor.setRangeText((addLineBreak?'\n':'')+cleaned,start,end,'end');
  if(!cleanNoteUrls()) saveNotes();
}
$('notes').addEventListener('paste',e=>{
  const text=e.clipboardData && e.clipboardData.getData('text/plain');
  if(!text) {scheduleNativeNotePasteNormalization();return;}
  e.preventDefault();
  clearPendingNotePaste();
  insertNoteText(text);
});
// Keep the text selection when pressing the in-editor clipboard button.
$('notesPaste').addEventListener('pointerdown',e=>e.preventDefault());
$('notesPaste').onclick=async()=>{
  try {
    const text=native ? native.readClipboard() : await navigator.clipboard.readText();
    if(!text) throw Error('Pano boş veya metin içermiyor.');
    insertNoteText(text);
  } catch(e) {$('notesStatus').textContent=e.message || 'Pano okunamadı.';}
};
$('notesClear').onclick=async()=>{
  if(!$('notes').value) return;
  const field=activeNotesField(),section=state.activeNotesTab==='reels' ? 'Reel' : 'Stories';
  if(!await askConfirm('Seçili '+section+' notları tamamen silinsin mi? Not Günlüğü ve işlem geçmişi korunur.',{title:section+' notlarını temizle',accept:'Bölümü sil',bottom:true})) return;
  if(!flushNotesDailyLog()) return;
  const old=state[field];state[field]='';syncCombinedLinkNotes();$('notes').value='';notesEditorSnapshot='';
  if(!save()) {state[field]=old;syncCombinedLinkNotes();$('notes').value=old;notesEditorSnapshot=old;renderNotesCount(true);$('notesStatus').textContent=$('status').textContent;return;}
  renderNotesCount(true);
  $('notesStatus').textContent=section+' notları silindi · Günlük kayıtlar korundu';
};
let notePointer=null,notePointerMirror=null,notePointerMirrorEnd=null;
$('notes').addEventListener('pointerdown',e=>{
  const notesField=$('notes').closest('.notes-field');
  if(!notesField || !notesField.classList.contains('is-editing'))return;
  notePointer={id:e.pointerId,x:e.clientX,y:e.clientY,scroll:$('notes').scrollTop};
});
$('notes').addEventListener('pointercancel',()=>{notePointer=null;});
$('notes').addEventListener('pointerup',e=>{
  const down=notePointer;notePointer=null;
  const editor=$('notes');
  const notesField=editor.closest('.notes-field');
  if(!notesField || !notesField.classList.contains('is-editing'))return;
  if(!down || down.id!==e.pointerId || Math.hypot(e.clientX-down.x,e.clientY-down.y)>8 ||
      Math.abs(editor.scrollTop-down.scroll)>2 || editor.selectionStart!==editor.selectionEnd) return;
  const style=getComputedStyle(editor), lineHeight=parseFloat(style.lineHeight);
  // Reuse one hidden mirror instead of creating and removing a measurement subtree per tap.
  if(!notePointerMirror) {
    notePointerMirror=document.createElement('div');
    notePointerMirror.className='notes-pointer-measure-mirror';
    notePointerMirrorEnd=document.createElement('span');notePointerMirrorEnd.textContent='\u200b';
    Object.assign(notePointerMirror.style,{position:'fixed',left:'-10000px',top:'0',visibility:'hidden',
      boxSizing:'border-box',whiteSpace:'pre-wrap',overflowWrap:'break-word',border:'0'});
    notePointerMirror.append(notePointerMirrorEnd);document.body.append(notePointerMirror);
  }
  Object.assign(notePointerMirror.style,{width:editor.clientWidth+'px',font:style.font,
    letterSpacing:style.letterSpacing,padding:style.padding});
  while(notePointerMirror.firstChild) notePointerMirror.removeChild(notePointerMirror.firstChild);
  notePointerMirror.appendChild(document.createTextNode(editor.value));
  notePointerMirror.appendChild(notePointerMirrorEnd);
  const padding=parseFloat(style.paddingTop);
  const lastLine=Math.floor((notePointerMirrorEnd.getBoundingClientRect().top-notePointerMirror.getBoundingClientRect().top-padding)/lineHeight);
  const targetLine=Math.floor((e.clientY-editor.getBoundingClientRect().top-parseFloat(style.borderTopWidth)+editor.scrollTop-padding)/lineHeight);
  if(targetLine>lastLine) {
    editor.setRangeText('\n'.repeat(targetLine-lastLine),editor.value.length,editor.value.length,'end');
    saveNotes();
  }
});
function setFooterHelp(open) {
  const button=$('footerInfo'),panel=$('footerHelp'),expanded=Boolean(open);
  panel.hidden=!expanded;button.setAttribute('aria-expanded',String(expanded));
}
$('footerInfo').onclick=()=>setFooterHelp($('footerHelp').hidden);
function setNotesHelp(open) {
  const button=$('notesInfo'),panel=$('notesHelp'),expanded=Boolean(open);
  panel.hidden=!expanded;button.setAttribute('aria-expanded',String(expanded));
}
$('notesInfo').onclick=()=>setNotesHelp($('notesHelp').hidden);
function waitForNotesCover(field,editor) {
  return new Promise(resolve=>{
    let coverReady=false,blurReady=false,finished=false;
    let timeout=0;
    const finish=()=>{
      if(finished)return;
      finished=true;
      field.removeEventListener('transitionend',onEnd);
      editor.removeEventListener('transitionend',onEnd);
      if(timeout)clearTimeout(timeout);
      resolve();
    };
    const onEnd=event=>{
      if(event.target===editor && event.propertyName==='filter') blurReady=true;
      if(event.target===field && event.propertyName==='opacity' &&
          (!event.pseudoElement || event.pseudoElement==='::after')) coverReady=true;
      if(coverReady && blurReady) finish();
    };
    field.addEventListener('transitionend',onEnd);
    editor.addEventListener('transitionend',onEnd);
    const duration=Math.max(...getComputedStyle(editor).transitionDuration.split(',').map(value=>{
      const amount=parseFloat(value)||0;
      return value.trim().endsWith('ms')?amount:amount*1000;
    }));
    timeout=setTimeout(finish,Math.max(120,duration+80));
    if(!duration || window.matchMedia('(prefers-reduced-motion: reduce)').matches)
      requestAnimationFrame(()=>requestAnimationFrame(finish));
  });
}
let notesSwitchBusy=false,notesSwitchTarget=null;
function switchNotesTab(tab) {
  if(!['stories','reels'].includes(tab)) return;
  if(notesSwitchBusy) {notesSwitchTarget=tab;return;}
  if(tab===state.activeNotesTab) return;
  cleanNoteUrls();
  syncCombinedLinkNotes();
  if(!flushScheduledSave()) return;
  const editor=$('notes'),surface=editor.closest('.notes-editor'),field=editor.parentElement;
  notesSwitchTarget=tab;
  notesSwitchBusy=true;
  // Keep the current links visible until both the blur and inner dark cover finish.
  // Only then replace the text and redraw tags/dividers under the cover.
  surface.classList.add('notes-switching');
  waitForNotesCover(field,editor).then(()=>{
    const applyPendingSwitch=()=>{
      const next=notesSwitchTarget;
      notesSwitchTarget=null;
      if(next && next!==state.activeNotesTab) {
        const previous=state.activeNotesTab;
        state.activeNotesTab=next;
        editor.value=state[activeNotesField()] || '';
        cleanNoteUrls();
        renderNotesTabs();renderNotesCount(true);notesView.refreshNow();
        if(!save()) {
          state.activeNotesTab=previous;
          editor.value=state[activeNotesField()] || '';
          renderNotesTabs();renderNotesCount(true);notesView.refreshNow();
          $('notesStatus').textContent=$('status').textContent;
        }
      }
      requestAnimationFrame(()=>{
        if(notesSwitchTarget && notesSwitchTarget!==state.activeNotesTab) {
          applyPendingSwitch();
          return;
        }
        notesSwitchTarget=null;
        surface.classList.remove('notes-switching');
        notesSwitchBusy=false;
      });
    };
    applyPendingSwitch();
  });
}
$('notesTabs').onclick=e=>{
  const button=e.target.closest('button[data-note-tab]');
  if(button) switchNotesTab(button.dataset.noteTab);
};
let notesScrollY=0;
function closeNotes() {
  cleanNoteUrls();
  setNotesHelp(false);
  if(!flushNotesDailyLog()) return;
  if(!flushScheduledSave()) {$('notesStatus').textContent=$('status').textContent;return;}
  $('notesDialog').close();document.documentElement.classList.remove('notes-open');$('notesBtn').focus();window.scrollTo(0,notesScrollY);
}
$('notesBtn').onclick=()=>{notesScrollY=window.scrollY;document.documentElement.classList.add('notes-open');$('notesDialog').showModal();setNotesHelp(false);cleanNoteUrls();};
$('notesClose').onclick=closeNotes;
$('notesDialog').addEventListener('cancel',e=>{e.preventDefault();closeNotes();});
window.handleBack=()=>{
  if($('confirmDialog').open) {$('confirmCancel').click();return true;}
  if($('chainDialog').open) {closeCommandChain();return true;}
  if($('notesDialog').open) {closeNotes();return true;}
  if(!$('historyPanel').hidden) {closeHistory();return true;}
  if(!$('settingsPanel').hidden) {closeSettings();return true;}
  return false;
};
window.prepareExit=()=>pruneCommandChain() && flushNotesDailyLog() && flushScheduledSave();
const NOTES_DAILY_CHECK_MS=10*60*1000;
function localDateKey(date) {
  return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
}
function checkNotesDailyLog(date=new Date()) {
  notesLogFailed=false;
  const key=localDateKey(date);
  syncCombinedLinkNotes();
  const revision=notesArchiveRevision;
  if(notesArchiveCheckedRevisions.get(key)===revision) return false;
  if(!state.notes.trim()) {notesArchiveCheckedRevisions.set(key,revision);return false;}
  const previous=state.notesDailyHistory;
  const index=previous.findIndex(record=>record.date===key);
  const notes=Builder.mergeDailyNotes(index>=0 ? previous[index].notes : '',state.notes);
  if(!notes || (index>=0 && previous[index].notes===notes)) {notesArchiveCheckedRevisions.set(key,revision);return false;}
  const next=previous.map(record=>({...record}));
  if(index>=0) next[index]={date:key,notes};
  else next.push({date:key,notes});
  next.sort((a,b)=>b.date.localeCompare(a.date));
  state.notesDailyHistory=next;
  try {persist();notesArchiveCheckedRevisions.set(key,revision);return true;}
  catch(e) {notesLogFailed=true;state.notesDailyHistory=previous;$('notesStatus').textContent='Günlük not kaydı yapılamadı: '+e.message;return false;}
}
function flushNotesDailyLog() {
  clearTimeout(notesArchiveTimer);
  if(!flushScheduledSave()) return false;
  // Replay the last saved draft under its edit date after a kill/restart across midnight.
  const draft=state.notesDraftDate;
  if(/^\d{4}-\d{2}-\d{2}$/.test(draft || '') && draft!==localDateKey(new Date())) {
    const [year,month,day]=draft.split('-').map(Number);
    checkNotesDailyLog(new Date(year,month-1,day));
    if(notesLogFailed) return false;
  }
  checkNotesDailyLog();
  return !notesLogFailed;
}
window.checkNotesDailyLog=checkNotesDailyLog;
window.setInterval(flushNotesDailyLog,NOTES_DAILY_CHECK_MS);
document.addEventListener('visibilitychange',()=>{pruneCommandChain();flushNotesDailyLog();});
window.addEventListener('pagehide',()=>{pruneCommandChain();flushNotesDailyLog();});
window.setInterval(pruneCommandChain,15000);
// Pending edits are flushed before lifecycle transitions; archive writes remain atomic.
hydrate();
pruneCommandChain();
if((linkNotesMigrationPending || historyCompactionPending) && !save()) $('notesStatus').textContent=$('status').textContent;
linkNotesMigrationPending=false;
if(storageError) $('status').textContent=storageError;
flushNotesDailyLog();

window.setUpdateStatus=(message,busy,available=false)=>{
  $('updateStatus').textContent=message;
  const button=$('checkUpdate');
  button.disabled=Boolean(busy);
  button.classList.toggle('update-available',Boolean(available));
  button.setAttribute('aria-label',message ? 'Güncelle. '+message : 'Güncelle');
};
$('checkUpdate').onclick=()=>{
  if(window.Android && typeof Android.checkUpdates==='function') {
    const available=$('checkUpdate').classList.contains('update-available');
    window.setUpdateStatus('Güncelleme kontrol ediliyor…',true,available);
    Android.checkUpdates();
  } else window.setUpdateStatus('Güncelleme kontrolü Android uygulamasında kullanılabilir.',false);
};
