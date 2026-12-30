'use strict';
// Product copy is localized explicitly; notes, URLs and saved commands stay untouched.
const language='en';
const english={
  "Motor seç": "Choose engine",
  "Çevrimdışı": "Offline",
  "Normal": "Normal",
  "Deneysel": "Experimental",
  "Ne indireceksin?": "What will you download?",
  "En iyi kalite": "Best quality",
  "Video + Ses": "Full Video",
  "Tek dosyada": "In one file",
  "Sessiz Video": "Video Only",
  "Yalnızca görüntü": "Video only",
  "Yalnızca Ses": "Audio Only",
  "En iyi kaynak sesi": "Best source audio",
  "Tam Video": "Full Video",
  "Kesit ve Kare": "Clip and Frame",
  "Kısa Kesit": "Clip Only",
  "İlk saniye · sessiz": "First second · silent",
  "Yalnızca Kare": "Single Frame",
  "Tek JPG kare": "One JPG frame",
  "Kare + SClip": "Clip and Frame",
  "1 sn video + JPG kare": "1 sec clip + JPG",
  "Link Notları": "Link Notes",
  "Komutu kopyala": "Copy command",
  "Çoklu bağlantı": "Multiple links",
  "0 bağlantı": "0 links",
  "Bir veya birden fazla içerik bağlantısı": "One or more content links",
  "Panodan bağlantı ekle": "Add links from clipboard",
  "Tam adres veya stories/... / reel/... · Yapışık Instagram bağlantıları otomatik ayrılır.": "Full URL or stories/... / reel/... · Joined Instagram links are separated automatically.",
  "Listeye yeni bağlantı ekle": "Add a new link to the list",
  "Bir bağlantı daha…": "Another link…",
  "Bağlantı ekle": "Add link",
  "+ Ekle": "+ Add",
  "İşlenecek bağlantılar": "Links to process",
  "Story / post sırası": "Story / post position",
  "İsteğe bağlı": "Optional",
  "Yalnızca sıra": "Exact position",
  "Bu sıradan sonra": "After this position",
  "Bu sıradan önce": "Before this position",
  "Boş": "Empty",
  "Sıra 1’den başlar; içerik kimliği değildir. Boşken seçim uygulanmaz. Sonrası/öncesi belirtilen öğeyi içermez. Örnek: 3 sonrası, 4. öğeden başlar. Aynı seçim listedeki hesap ve post bağlantılarına uygulanır; tüm biçimlerde geçerlidir.": "Positions start at 1; they are not content IDs. Leave blank to skip selection. After/before excludes the specified item: after 3 starts at item 4. The same selection applies to account and post links in the list, in every mode.",
  "Video kesitleri": "Video segments",
  "Tam video": "Full video",
  "+ Kesit ekle": "+ Add segment",
  "Başlangıç / sn": "Start / seconds",
  "Bitiş / sn veya Son": "End / seconds or inf",
  "Tam video seçili. İstersen birden fazla kesit ekleyebilirsin.": "Full video selected. You can add multiple segments.",
  "Kare zamanı": "Frame time",
  "JPG · özgün çözünürlük": "JPG · original resolution",
  "Frame zamanı": "Frame time",
  "Saniye cinsinden zaman": "Time in seconds",
  "Tek JPG · geçici video otomatik silinir. FFmpeg gerekir.": "One JPG frame · temporary video is deleted. Requires FFmpeg.",
  "JPG + 1 sn video · FFmpeg gerekir.": "JPG + 1 sec clip · Requires FFmpeg.",
  "İlk saniyeden seçilen zamanda tek JPG kare; geçici video silinir.": "One JPG frame at the selected time in the first second; temporary video is deleted.",
  "İlk saniyeden bir JPG kare ve aynı 1 saniyelik sessiz video birlikte kaydedilir.": "One JPG frame and the same first-second silent video are saved together.",
  "Kısa kesit ve kare birlikte kaydedilir.": "Short clip and frame are saved together.",
  "İlk saniyeden seçilen JPG + aynı 1 saniyelik video; SClip ve Frame klasörlerine kaydedilir.": "A selected JPG frame from the first second and the same one-second clip, saved in the Clip and Frame folders.",
  "Komut": "Command",
  "Komutu göster": "Show command",
  "Gelişmiş ayarlar": "Advanced settings",
  "Yollar ve bekleme": "Paths and delays",
  "Ana indirme klasörü": "Main download folder",
  "Cookies dosyası": "Cookies file",
  "$HOME/... veya /storage/emulated/0/... · Boş cookies yolu kullanılmaz.": "$HOME/... or /storage/emulated/0/... · An empty cookies path is omitted.",
  "İstek arası / sn": "Request delay / sec",
  "İndirme min / sn": "Download min / sec",
  "İndirme max / sn": "Download max / sec",
  "Ses dosyasına kapak göm": "Embed audio artwork",
  "Kaynak kapak görseli varsa": "If source artwork is available",
  "Mevcut dosyaları atla": "Skip existing files",
  "Aynı dosyayı yeniden indirme": "Do not download the same file again",
  "Komutu Termux'a yapıştır. yt-dlp ve ffmpeg gerekir.": "Paste the command into Termux. Requires yt-dlp and ffmpeg.",
  "Güncelle": "Update",
  "İşlem geçmişi": "Command history",
  "KAYITLAR": "RECORDS",
  "Kayıt türü": "Record type",
  "İşlem Geçmişi": "Command History",
  "Not Günlüğü": "Notes Log",
  "Geçmişi kapat": "Close history",
  "İndirme sonucu kaydedilmez.": "Download results are not recorded.",
  "Tüm ayarları dışa aktar (JSON)": "Export all settings (JSON)",
  "Motor, biçim, yollar, beklemeler, taslak bağlantılar, sıra/kesit seçimleri, link notları ve geçmiş birlikte kaydedilir. Cookies dosyasının içeriği alınmaz.": "Engine, format, paths, delays, draft links, item/segment selections, link notes and history are saved together. Cookies file contents are not included.",
  "TXT dışa aktar": "Export TXT",
  "Tümünü temizle": "Clear all",
  "Link Notları’ndaki temizlenmiş bağlantılar ve etiketler gün içinde tek kayıtta birikir. Tekrarlar eklenmez; son etiket kullanılır. Notlardan silinen satırlar günlükte korunur. Değişiklikler kısa bir bekleme sonrası ve kapanışta kaydedilir; 10 dakikalık kontrol de sürer.": "Cleaned links and tags from Link Notes accumulate in one daily record. Duplicate links are skipped; the latest tag is kept. Removing a note does not remove it from the log. Changes are archived after a short pause and on exit, with a 10-minute backup check.",
  "Link notlarını kapat": "Close link notes",
  "Bağlantıları, indirme biçimlerini ve özel isteklerini buraya yaz. Boş bir satıra dokunup yapıştırabilirsin. Instagram adresleri kısa yola çevrilir; biçim notların korunur.": "Write links, download formats and special requests here. Tap an empty line to paste. Instagram URLs become short paths; your format notes are preserved.",
  "Kalıcı bağlantı ve biçim notları": "Saved link and format notes",
  "Tüm notları sil": "Delete all notes",
  "Notlara panodan yapıştır": "Paste clipboard into notes",
  "Seçili yere yapıştır": "Paste at selection",
  "Otomatik kaydedilir": "Saved automatically",
  "Onay": "Confirm",
  "Vazgeç": "Cancel",
  "Sil": "Delete",
  "Geçerli ana kayıt veya yedek bulunamadı.": "No valid main record or backup was found.",
  "Eski kayıt yapısı geçersiz.": "The legacy record structure is invalid.",
  "Veriler kaydedilemedi.": "Data could not be saved.",
  "En iyi görüntü + en iyi ses. Uyumlu kapsayıcıyı yt-dlp seçer.": "Best video + best audio. yt-dlp chooses a compatible container.",
  "En iyi sessiz video akışı. Ses eklenmez.": "Best silent video stream. No audio is added.",
  "En iyi ses akışı, kaynak biçimi korunarak çıkarılır.": "The best audio stream is extracted in its source format.",
  "En iyi sessiz video akışından seçilen süre.": "A silent clip of the selected duration from the best video stream.",
  "Seçilen zamanda tek JPG kare; geçici video silinir.": "One JPG frame at the selected time; the temporary video is deleted.",
  "İlk saniyeden tek JPG; geçici video silinir.": "One JPG from the first second; the temporary video is deleted.",
  "İlk saniyenin sonunda tek JPG kare; geçici video silinir.": "One JPG frame at the end of the first second; the temporary video is deleted.",
  "Saniye gir; sondan saymak için -3 / inf kullan. Tüm linkler ve kesitler tek komutta, çıktılar ayrı dosyalarda. Yeniden kodlama zorlanmaz; başlangıç anahtar kareye kayabilir.": "Enter seconds; use -3 / inf to count from the end. All links and segments use one command with separate output files. Re-encoding is not forced; the start may shift to a keyframe.",
  "Başlangıç": "Start",
  "Bitiş": "End",
  "Etkin": "Active",
  "Profil bağlantısı gönderi listesi içindir; motorun profil desteğine bağlıdır. Story listesi için /stories/hesap/ kullanın. Sıra, yt-dlp’nin döndürdüğü listedeki sıradır.": "Profile links request a post list, depending on engine support. Use /stories/username/ for Stories. Positions follow the list returned by yt-dlp.",
  "Story hesap listesi veya post içindeki öğeler seçilir. Sıra, yt-dlp’nin döndürdüğü listedeki sıradır; tarih sırası garanti edilmez.": "Select items in a Story account list or a post. Positions follow the list returned by yt-dlp; chronological order is not guaranteed.",
  "Sıra numaraları yalnızca video içeriklerine göredir; fotoğraflar sayılmaz. Örneğin 6 hikâyenin 2. ve 5. öğeleri videoysa, burada 1 ve 2 kullanılır.": "Positions count video items only; photos are skipped. For example, if items 2 and 5 of 6 Stories are videos, enter 1 and 2.",
  "Komut hazır": "Command ready",
  "Pano işlemi başarısız.": "Clipboard operation failed.",
  "Silme işlemi": "Delete confirmation",
  "Henüz kayıt yok.": "No records yet.",
  "Ses": "Audio",
  "Bu eski kaydı güncel kurallarla oluşturmak için bağlantılarını yeniden girin.": "Re-enter the links to rebuild this older record using current rules.",
  "Kopyala": "Copy",
  "Tekrar düzenle": "Edit again",
  "Eski prototip kaydında düzenleme bilgisi bulunmuyor. Komutu kopyalayabilirsiniz.": "This older prototype record has no editing data. You can copy its command.",
  "Bu işlem geçmişi kaydı silinsin mi?": "Delete this command history record?",
  "Kaydı sil": "Delete record",
  "Henüz not günlüğü kaydı yok.": "No daily notes yet.",
  "Panoda uygun Instagram bağlantısı yok.": "No supported Instagram links in the clipboard.",
  "Eklemek için bir Instagram bağlantısı girin.": "Enter an Instagram link to add.",
  "Bu bağlantılar zaten listede.": "These links are already in the list.",
  "Pano boş veya metin içermiyor.": "The clipboard is empty or contains no text.",
  "Pano okunamadı.": "Could not read the clipboard.",
  "Komut kopyalandı · Geçmişte kayıtlı": "Command copied · Saved in history",
  "Tüm işlem geçmişi kalıcı olarak silinsin mi?": "Permanently delete all command history?",
  "İşlem geçmişini temizle": "Clear command history",
  "Tümünü sil": "Delete all",
  "Kaydedildi": "Saved",
  "Link Notları tamamen silinsin mi? Not Günlüğü ve işlem geçmişi korunur.": "Delete all Link Notes? The Notes Log and command history will be kept.",
  "Link Notlarını temizle": "Clear Link Notes",
  "Notları sil": "Delete notes",
  "Notlar silindi · Günlük kayıtlar korundu": "Notes deleted · Daily records kept",
  "Güncelleme indiriliyor…": "Downloading update…",
  "Güncelleme kontrol ediliyor…": "Checking for updates…",
  "Güncelleme kontrolü Android uygulamasında kullanılabilir.": "Update checks are available in the Android app.",
  "Uygulama güncel.": "The app is up to date.",
  "Yayımlanmış uygun bir APK bulunamadı.": "No suitable published APK was found.",
  "Güncelleme kontrol edilemedi. İnternet bağlantısını kontrol edip yeniden deneyin.": "Could not check for updates. Check your internet connection and try again.",
  "Güncelleme indirildi.": "Update downloaded.",
  "Güncelleme indirilemedi veya doğrulanamadı. Yeniden deneyin.": "The update could not be downloaded or verified. Try again.",
  "APK bulunamadı; yeniden kontrol edin.": "APK not found; check again.",
  "Yükleme iznini açıp uygulamaya geri dönün.": "Allow installation, then return to the app.",
  "Kurulumu Android ekranında onaylayın.": "Confirm installation on the Android screen.",
  "Yükleme ekranı açılamadı. Yeniden deneyin.": "Could not open the installer. Try again.",
  "Yükleme izni verilmedi. Güncelleme için yeniden kontrol edin.": "Installation permission was not granted. Check for updates again.",
  "Tamam": "OK",
  "Önce açık dışa aktarma işlemini bitirin.": "Finish the current export first.",
  "Dışa aktarma açılamadı.": "Could not open export.",
  "Dışa aktarma iptal edildi.": "Export cancelled.",
  "TXT dosyası kaydedildi.": "TXT file saved.",
  "TXT kaydedilemedi; yeniden deneyin.": "Could not save TXT; try again.",
  "Veriler kaydedilemedi; uygulama açık tutuldu.": "Data could not be saved; the app was kept open.",
  "Çıkmak için tekrar geri basın.": "Press Back again to exit.",
  "Yol / veya $HOME/ ile başlamalı; content:// adresi kullanılamaz.": "The path must start with / or $HOME/; content:// is not supported.",
  "Öğe sırası 1 veya daha büyük bir tam sayı olmalı.": "Item position must be an integer of 1 or greater.",
  "Yalnızca sıra ile sonrası/öncesi birlikte kullanılamaz.": "Exact position cannot be combined with after/before.",
  "Sonrası/öncesi arasında seçilecek öğe yok.": "There are no items between the after/before boundaries.",
  "Yalnızca instagram.com içerik bağlantıları kabul edilir.": "Only instagram.com content links are accepted.",
  "Instagram içerik bağlantısı girin (Story, Reels, gönderi veya TV).": "Enter an Instagram content link (Story, Reels, post or TV).",
  "Geçersiz bağlantı.": "Invalid link.",
  "Frame zamanı 0 ile 1 saniye arasında olmalı.": "Frame time must be between 0 and 1 second.",
  "Geçersiz motor veya biçim.": "Invalid engine or format.",
  "En az bir Instagram içerik bağlantısı girin.": "Enter at least one Instagram content link.",
  "Sleep max, minimumdan küçük olamaz.": "Sleep max cannot be less than the minimum.",
  " bağlantı": " links",
  " bağlantı | ": " links | ",
  " bağlantı eklendi.": " links added.",
  " kesit": " segments",
  " kesit ": " segment ",
  "Kesit ": "Segment ",
  " sil": " delete",
  "Bağlantı ": "Link ",
  " komut": " command",
  "Komut kopyalandı, kayıt tamamlanamadı; bağlantılar korundu: ": "Command copied, but saving failed; links were kept: ",
  "Kayıtlı veriler okunamadı; mevcut kayıtların üzerine yazılmayacak. ": "Saved data could not be read; existing records will not be overwritten. ",
  "Günlük not kaydı yapılamadı: ": "Could not save daily notes: ",
  "Güncelle. ": "Update. ",
  "Güncelleme mevcut: ": "Update available: ",
  "Güncelleme indiriliyor: %": "Downloading update: %",
  "\nYalnızca komut oluşturuldu ve kopyalandı.\n": "\nOnly the command was created and copied.\n",
  "\nÖğe seçimi: ": "\nItem selection: ",
  "\nKesitler: ": "\nSegments: ",
  "Bağlantılarını buraya topluca yapıştır…\n\nhttps://www.instagram.com/stories/hesap/123\nhttps://www.instagram.com/reel/ABC/": "Paste your links here…\n\nhttps://www.instagram.com/stories/username/123\nhttps://www.instagram.com/reel/ABC/",
  "stories/hesap/123\nBiçim: V+S / V / S / SClip\nÖzel istek: …": "stories/username/123\nFormat: Full Video / Video Only / Audio Only / Clip Only\nSpecial request: …"
};
const locale=()=>language==='en' ? 'en-US' : 'tr-TR';
const quantity=(n,tr,en)=>n+(language==='en' ? ' '+en+(n===1 ? '' : 's') : tr);
const linkCount=n=>quantity(n,' bağlantı','link');
function t(value) {
  if(language!=='en' || typeof value!=='string')return value;
  if(Object.prototype.hasOwnProperty.call(english,value))return english[value];
  const patterns=[
    [/^(Sleep (?:min|max|requests)) sıfır veya pozitif bir sayı olmalı\.$/,'$1 must be zero or a positive number.'],
    [/^Kesit (\d+): saniye veya bitiş için inf\/Son girin\.$/,'Segment $1: enter seconds, or inf for the end.'],
    [/^Kesit (\d+): süre bilinmeden baştan ve sondan zamanlar karşılaştırılamaz; aynı zaman yönünü veya inf kullanın\.$/,'Segment $1: times from the start and end cannot be compared without a duration; use the same time direction or inf.'],
    [/^Kesit (\d+): bitiş başlangıçtan büyük olmalı\.$/,'Segment $1: the end must be greater than the start.'],
    [/^Güncelleme mevcut: (.*)$/,'Update available: $1'],
    [/^Güncelleme indiriliyor: %(\d+)$/,'Downloading update: %$1']
  ];
  for(const [pattern,replacement] of patterns)if(pattern.test(value))return value.replace(pattern,replacement);
  const prefix='Kayıtlı veriler okunamadı; mevcut kayıtların üzerine yazılmayacak. ';
  if(value.startsWith(prefix))return english[prefix]+t(value.slice(prefix.length));
  return value;
}
// Capture packaged labels once. This never traverses notes/history rendered from user data.
const staticCopy=[];
const textWalker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
while(textWalker.nextNode()) {
  const node=textWalker.currentNode, source=node.textContent.trim();
  if(english[source])staticCopy.push({node,source,leading:node.textContent.match(/^\s*/)[0],trailing:node.textContent.match(/\s*$/)[0]});
}
const attributeCopy=[];
for(const node of document.querySelectorAll('[placeholder],[aria-label],[title]')) {
  for(const name of ['placeholder','aria-label','title']) {
    const source=node.getAttribute(name);
    if(english[source])attributeCopy.push({node,name,source});
  }
}
function applyLanguage() {
  document.documentElement.lang=language;
  document.querySelector('#modes [data-value=av] strong').style.fontSize='clamp(10px,3vw,12px)';
  for(const {node,source,leading,trailing} of staticCopy)node.textContent=leading+t(source)+trailing;
  for(const {node,name,source} of attributeCopy)node.setAttribute(name,t(source));
  const status=document.getElementById('updateStatus');
  if(status.dataset.message!==undefined) {
    status.textContent=t(status.dataset.message);
    document.getElementById('checkUpdate').setAttribute('aria-label',t('Güncelle. ')+t(status.dataset.message));
  }
  // Clear ephemeral messages rather than carrying a previous-language notification.
  for(const id of ['status','linkStatus','notesStatus'])document.getElementById(id).textContent='';
}
const $ = id => document.getElementById(id);
const native = window.Android;
const notesView=NotesUI.attach($('notes'),{onCopy:copyTaggedNoteGroup});
let notesArchiveTimer=0, notesLogFailed=false,notesArchiveRevision=0;
const notesArchiveCheckedRevisions=new Map();
let state, storageError = '', copying = false;
function validState(v) {
  return v && typeof v.settings==='object' && v.settings && !Array.isArray(v.settings) &&
    Array.isArray(v.history) && Array.isArray(v.cuts) && typeof v.links==='string' &&
    (v.commandChain===undefined || Array.isArray(v.commandChain)) &&
    (v.notesDailyHistory===undefined || Array.isArray(v.notesDailyHistory)) &&
    (v.notes===undefined || typeof v.notes==='string') && (v.newLink===undefined || typeof v.newLink==='string');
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
    if(raw.some(Boolean)) throw Error(t('Geçerli ana kayıt veya yedek bulunamadı.'));
    if(!native && (localStorage.getItem('builder.draft') || localStorage.getItem('builder.draft.backup')))
      throw Error('Taslak kaydı var ancak ana arşiv kaydı bulunamadı.');
    const legacy={settings:JSON.parse(localStorage.getItem('builder.settings') || '{}'),
      links:'', cuts:[], history:JSON.parse(localStorage.getItem('builder.history') || '[]')};
    if(!validState(legacy)) throw Error(t('Eski kayıt yapısı geçersiz.'));
    return legacy;
  } catch(e) {
    storageError=t('Kayıtlı veriler okunamadı; mevcut kayıtların üzerine yazılmayacak. ')+t(e.message);
    return {settings:{},links:'',cuts:[],history:[]};
  }
}
state=readState();
applyLanguage();
state.settings=Builder.normalizeSettings(state.settings,state.schema);
state.schema=2;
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
    if(!saved) throw Error(t('Veriler kaydedilemedi.'));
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
      if(!saved) throw Error(t('Taslak kaydedilemedi.'));
    } else {
      const raw=JSON.stringify(state);let saved=false;
      for(const key of ['builder.state','builder.state.backup']) {
        try {localStorage.setItem(key,raw);saved=true;} catch(e) { /* The other archive slot can still save. */ }
      }
      if(!saved) throw Error(t('Veriler kaydedilemedi.'));
      browserBaseExists=true;
      try {localStorage.removeItem('builder.draft');localStorage.removeItem('builder.draft.backup');} catch(e) { /* A newer base revision wins during recovery. */ }
      savedHistory=state.history;savedDailyHistory=state.notesDailyHistory;
    }
  }
}
let saveTimer=0,savePending=false,notesCountTimer=0,noteSavePending=false;
function completePendingNoteSave() {
  if(!noteSavePending) return;
  noteSavePending=false;$('notesStatus').textContent='Saved';
}
function save() {
  try {persist();savePending=false;clearTimeout(saveTimer);saveTimer=0;completePendingNoteSave();return true;}
  catch(e) {$('status').textContent=t(e.message); return false;}
}
function scheduleSave() {savePending=true;clearTimeout(saveTimer);saveTimer=setTimeout(flushScheduledSave,160);}
function flushScheduledSave() {
  if(!savePending) return true;
  clearTimeout(saveTimer);saveTimer=0;
  try {persist();savePending=false;completePendingNoteSave();return true;}
  catch(e) {$('status').textContent=t(e.message); saveTimer=setTimeout(flushScheduledSave,1000);return false;}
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
  $('frameTimeTitle').textContent='Frame time';
  $('frameTimeTag').textContent='JPG · original resolution';
  const legacyCustom=state.settings.frameTime==='custom';
  $('frameCustomNote').hidden=!legacyCustom;
  const savedCustomTime=String(state.settings.frameCustomTime || '—');
  $('frameCustomNote').textContent=legacyCustom
    ? 'Previously saved custom time is preserved: '+savedCustomTime+' seconds. Select 0.5 or 1.0 seconds to switch.'
    : '';
  $('modeHint').textContent={av:t('En iyi görüntü + en iyi ses. Uyumlu kapsayıcıyı yt-dlp seçer.'),video:t('En iyi sessiz video akışı. Ses eklenmez.'),audio:t('En iyi ses akışı, kaynak biçimi korunarak çıkarılır.'),still:'The first second of the best silent video stream.',frame:t('Seçilen zamanda tek JPG kare; geçici video silinir.'),frame_sclip:t('Kısa kesit ve kare birlikte kaydedilir.')}[mode];
}
function renderCuts() {
  $('cuts').textContent='';
  $('cutLabels').hidden=!state.cuts.length;
  $('cutCount').textContent=state.cuts.length ? quantity(state.cuts.length,' kesit','segment') : t('Tam video');
  $('fullVideo').disabled=!state.cuts.length;
  $('cutHint').textContent=state.cuts.length ? t('Saniye gir; sondan saymak için -3 / inf kullan. Tüm linkler ve kesitler tek komutta, çıktılar ayrı dosyalarda. Yeniden kodlama zorlanmaz; başlangıç anahtar kareye kayabilir.') : t('Tam video seçili. İstersen birden fazla kesit ekleyebilirsin.');
  state.cuts.forEach((c,i) => {
    const row = document.createElement('div'); row.className='cut';
    for (const [key,label] of [['start',t('Başlangıç')],['end',t('Bitiş')]]) {
      const inp = document.createElement('input'); inp.value=c[key]; inp.placeholder=label;
      inp.setAttribute('aria-label',label+t(' kesit ')+(i+1));
      inp.oninput=()=>{ c[key]=inp.value; scheduleSave(); preview(); }; row.append(inp);
    }
    const del=document.createElement('button'); del.textContent='×';
    del.setAttribute('aria-label',language==='en' ? 'Delete segment '+(i+1) : 'Kesit '+(i+1)+' sil');
    del.onclick=()=>{ state.cuts.splice(i,1); renderCuts(); save(); preview(); };
    row.append(del); $('cuts').append(row);
  });
}
function renderNotesCount(immediate=false) {
  const editor=$('notes'),empty=!editor.value.trim();editor.classList.toggle('notes-empty',empty);editor.parentElement.classList.toggle('notes-empty',empty);notesView.render();
  if(notesCountTimer) clearTimeout(notesCountTimer);
  const update=()=>{notesCountTimer=0;$('notesCount').textContent=linkCount(Builder.countNoteLinks(editor.value));};
  if(immediate) update(); else notesCountTimer=setTimeout(update,180);
}
let renderedLinksKey=null;
function renderLinks(urls) {
  const key=language+JSON.stringify(urls);if(key===renderedLinksKey)return;renderedLinksKey=key;
  $('count').textContent=linkCount(urls.length);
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
    const remove=document.createElement('button');remove.textContent='×';remove.setAttribute('aria-label',language==='en' ? 'Delete link '+(i+1) : 'Bağlantı '+(i+1)+' sil');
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
  $('itemBadge').textContent=active ? t('Etkin') : t('İsteğe bağlı');
  const scope=kinds.includes('profile') ? t('Profil bağlantısı gönderi listesi içindir; motorun profil desteğine bağlıdır. Story listesi için /stories/hesap/ kullanın. Sıra, yt-dlp’nin döndürdüğü listedeki sıradır.') : t('Story hesap listesi veya post içindeki öğeler seçilir. Sıra, yt-dlp’nin döndürdüğü listedeki sıradır; tarih sırası garanti edilmez.');
  $('itemScope').textContent=scope+' '+t('Sıra numaraları yalnızca video içeriklerine göredir; fotoğraflar sayılmaz. Örneğin 6 hikâyenin 2. ve 5. öğeleri videoysa, burada 1 ve 2 kullanılır.');
}
function preview() {
  try {
    const result=Builder.build({...state,language});
    renderLinks(result.urls);renderSelection(result.urls);
    if($('commandDetails').open) $('output').textContent=result.command; $('error').textContent=''; $('copy').disabled=copying; $('copy').setAttribute('aria-disabled',String(copying));
    $('commandCount').textContent=quantity(result.commandCount,' komut','command');$('commandTitle').textContent=t('Komut hazır');
    return result;
  } catch(e) {
    const urls=Builder.parseUrls(state.links,true);
    renderLinks(urls);renderSelection(urls);
    $('error').textContent=t(e.message); if($('commandDetails').open) $('output').textContent=''; $('copy').disabled=true; $('copy').setAttribute('aria-disabled','true');
    $('commandCount').textContent='—';$('commandTitle').textContent=t('Komut');
    return null;
  }
}
$('commandDetails').addEventListener('toggle',()=>{if($('commandDetails').open) preview();});
function hydrate() {
  $('links').value=state.links; $('newLink').value=state.newLink; $('notes').value=state.notes;
  for(const [key,id] of [['only','itemOnly'],['after','itemAfter'],['before','itemBefore']]) $(id).value=state.selection[key];
  for (const key of ['folder','cookies','requests','min','max','thumb','overwrite','copyAction'])
    $(key)[['thumb','overwrite'].includes(key)?'checked':'value']=state.settings[key];
  syncCopyActionButtons();
  renderButtons(); renderCuts(); renderNotesCount(true); preview(); renderCommandChain();
}
async function copyText(text) {
  if (native) { if (!native.copy(text)) throw Error(t('Pano işlemi başarısız.')); }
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
  const motor=settings.engine==='normal' ? 'Normal' : 'Experimental';
  const modes={av:'Full Video',video:'Video Only',audio:'Audio Only',still:'Clip Only',frame:'Single Frame',frame_sclip:'Clip and Frame'};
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
  const count=Array.isArray(result.urls) ? result.urls.length : 0;
  const linkLabel=commandChainMessage(count+' link',count===1?'1 link':count+' links');
  return motor+' · '+(modes[mode]||mode)+' · '+linkLabel+(range ? ' · '+range : '')+'\n'+urls.join(' · ');
}
function renderCommandChain() {
  const list=$('chainList'),records=state.commandChain||[];
  list.textContent='';
  $('chainCount').textContent=records.length+' '+commandChainMessage('komut','commands');
  $('chainEmpty').hidden=records.length>0;
  $('chainCopy').disabled=!records.length;
  $('chainClear').disabled=!records.length;
  records.forEach((record,index)=>{
    const wrap=document.createElement('div');wrap.className='chain-record-wrap';
    const item=document.createElement('div');item.className='chain-record';
    item.contentEditable='true';item.spellcheck=false;
    const summary=String(record.summary||''),lines=summary.split('\n');
    if(!/ · \d+ links?/.test(lines[0])) {
      const shownLinks=(lines[1]||'').trim();
      const count=Number.isFinite(Number(record.linkCount)) ? Number(record.linkCount) : (shownLinks ? shownLinks.split(' · ').length : 0);
      const label=commandChainMessage(count+' link',count===1?'1 link':count+' links');
      const parts=lines[0].split(' · ');
      parts.splice(Math.min(2,parts.length),0,label);
      lines[0]=parts.join(' · ');
    }
    item.textContent=lines.join('\n');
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
    wrap.appendChild(item);list.appendChild(wrap);

  });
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
    createdAt:now,command:result.command,linkCount:Array.isArray(result.urls)?result.urls.length:0,summary:commandChainSummary(result)};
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
  try {await copyText(text);$('notesStatus').textContent='Copied '+tag+' group · '+count+' links';}
  catch(e) {$('notesStatus').textContent=e.message || 'Could not copy link group.';}
}
function exportText(text,filename) {
  if (native) { native.exportText(text,filename); return; }
  const url=URL.createObjectURL(new Blob([text],{type:filename.endsWith('.json') ? 'application/json;charset=utf-8' : 'text/plain;charset=utf-8'}));
  const a=document.createElement('a'); a.href=url; a.download=filename; a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function historyCommand(record) {
  const snapshot=record.snapshot;
  if(!snapshot) return typeof record.command==='string' ? record.command : '';
  if(!snapshot.settings || typeof snapshot.links!=='string' || !Array.isArray(snapshot.cuts)) return typeof record.command==='string' ? record.command : '';
  return Builder.build({...snapshot,language,settings:Builder.normalizeSettings(snapshot.settings,snapshot.schema)}).command;
}
function historyText(records) {
  return records.map(h=>new Date(h.date).toLocaleString(locale())+' | '+linkCount(Array.isArray(h.urls) ? h.urls.length : h.count)+' | '+({video:t('Yalnızca Video'),frame:t('Yalnızca Kare'),frame_sclip:t('Kesit ve Kare'),still:t('Yalnızca Kesit')}[h.mode] || h.mode)+' | '+h.engine+
    t('\nYalnızca komut oluşturuldu ve kopyalandı.\n')+(h.urls || []).join('\n')+'\n'+
    (h.snapshot ? JSON.stringify(h.snapshot.settings,null,2)+t('\nÖğe seçimi: ')+JSON.stringify(h.snapshot.selection || {})+t('\nKesitler: ')+JSON.stringify(h.snapshot.cuts)+'\n' : '')+historyCommand(h)).join('\n\n');
}
let notesDailyHistoryCacheSource=null,notesDailyHistoryCacheRecords=[];
function getNotesDailyHistoryRecords() {
  const source=state.notesDailyHistory;
  if(source===notesDailyHistoryCacheSource) return notesDailyHistoryCacheRecords;
  notesDailyHistoryCacheSource=source;
  notesDailyHistoryCacheRecords=source.map(record=>({...record,notes:Builder.mergeDailyNotes('',record.notes)}))
    .filter(record=>record.notes).sort((a,b)=>b.date.localeCompare(a.date));
  return notesDailyHistoryCacheRecords;
}
function allHistoryText() {
  const notes=getNotesDailyHistoryRecords().map(record=>{
    const [year,month,day]=record.date.split('-').map(Number);
    return new Date(year,month-1,day).toLocaleDateString(locale(),{day:'numeric',month:'long',year:'numeric'})+
      ' | '+linkCount(Builder.countNoteLinks(record.notes||''))+'\n'+(record.notes||'');
  }).join('\n\n');
  return ['COMMAND HISTORY',historyText(state.history),'NOTES LOG',notes,'LINK NOTES',state.notes||''].join('\n\n');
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
  b.onclick=async()=>{ try { await action(); } catch(e) { $('status').textContent=t(e.message); alert(t(e.message)); } };
  return b;
}
function askConfirm(message,{title=t('Silme işlemi'),accept=t('Sil')}={}) {
  const dialog=$('confirmDialog');
  $('confirmTitle').textContent=title;$('confirmMessage').textContent=message;$('confirmAccept').textContent=accept;
  return new Promise(resolve=>{
    let settled=false;
    const onClose=()=>{
      // close events are queued; ignore an earlier prompt's event if a new prompt has already opened.
      if(dialog.open)return;
      dialog.removeEventListener('close',onClose);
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
  if(!keepPage) {historyVisibleCount=HISTORY_PAGE_SIZE;historyRenderedDays=new Map();historyRenderedCount=0;root.textContent='';}
  else {const more=root.querySelector('#historyMore');if(more)more.remove();}
  if(!state.history.length) {root.textContent=t('Henüz kayıt yok.');return;}
  const end=Math.min(state.history.length,historyVisibleCount);
  if(historyRenderedCount>=end)return;
  const additions=document.createDocumentFragment();
  for(let i=historyRenderedCount;i<end;i++) {
    const h=state.history[i],d=new Date(h.date),key=d.toLocaleDateString(locale());
    let day=historyRenderedDays.get(key);
    if(!day) {
      day=document.createElement('details');day.className='history-day';
      const title=document.createElement('summary');title.textContent=d.toLocaleDateString(locale(),{day:'numeric',month:'long',year:'numeric'});
      day.append(title);historyRenderedDays.set(key,day);additions.append(day);
    }
    const item=document.createElement('details');item.className='history-item';
    const summary=document.createElement('summary');
    summary.textContent=d.toLocaleTimeString(locale(),{hour:'2-digit',minute:'2-digit'})+' | '+linkCount(Array.isArray(h.urls)?h.urls.length:h.count)+' | '+
      ({av:t('Tam Video'),video:t('Yalnızca Video'),audio:t('Yalnızca Ses'),still:t('Yalnızca Kesit'),frame:t('Yalnızca Kare'),frame_sclip:t('Kesit ve Kare')}[h.mode]||h.mode)+' | '+(h.engine==='normal'?t('Normal'):t('Deneysel'));
    item.append(summary);let loaded=false;
    item.addEventListener('toggle',()=>{
      if(!item.open||loaded)return;loaded=true;
      const pre=document.createElement('pre');pre.textContent=historyText([h]);item.append(pre);
      const actions=document.createElement('div');actions.className='group history-item-actions';
      actions.append(button(t('Tekrar düzenle'),'edit',()=>{
        if(!h.snapshot){alert(t('Eski prototip kaydında düzenleme bilgisi bulunmuyor. Komutu kopyalayabilirsiniz.'));return;}
        state.settings=Builder.normalizeSettings(h.snapshot.settings,h.snapshot.schema);state.schema=3;state.links=h.snapshot.links;
        state.cuts=JSON.parse(JSON.stringify(h.snapshot.cuts));state.selection={only:'',after:'',before:'',...h.snapshot.selection};save();hydrate();closeHistory();window.scrollTo(0,0);
      }),
      button(t('Kopyala'),'copy',()=>{const command=historyCommand(h);if(!command)throw Error(t('Bu eski kaydı güncel kurallarla oluşturmak için bağlantılarını yeniden girin.'));return copyText(command);}),
      button(t('Sil'),'delete',async()=>{
        if(!await askConfirm(t('Bu işlem geçmişi kaydı silinsin mi?'),{title:t('Kaydı sil')}))return;
        const old=state.history;state.history=old.filter((_,n)=>n!==i);
        try{persist();}catch(e){state.history=old;throw e;}showHistory();
      }));
      item.append(actions);
    });
    day.append(item);
  }
  root.append(additions);historyRenderedCount=end;
  if(historyVisibleCount<state.history.length) {
    const remaining=state.history.length-historyVisibleCount,moreButton=document.createElement('button');
    moreButton.id='historyMore';moreButton.type='button';moreButton.className='quiet';
    const nextCount=Math.min(HISTORY_PAGE_SIZE,remaining);
    moreButton.textContent=nextCount+(nextCount===1?' more record':' more records');
    moreButton.onclick=()=>{historyVisibleCount=Math.min(state.history.length,historyVisibleCount+HISTORY_PAGE_SIZE);showHistory(true);};root.append(moreButton);
  }
}
function showNotesDailyHistory() {
  const root=$('notesDailyHistory');root.textContent='';
  const records=getNotesDailyHistoryRecords();
  if(!records.length) {root.textContent=t('Henüz not günlüğü kaydı yok.');return;}
  const entries=document.createDocumentFragment();
  for(const record of records) {
    const section=document.createElement('details');section.className='daily-note-item';
    const title=document.createElement('summary');
    const [year,month,day]=record.date.split('-').map(Number);
    title.textContent=new Date(year,month-1,day).toLocaleDateString(locale(),{day:'numeric',month:'long',year:'numeric'})+
      ' · '+linkCount(Builder.countNoteLinks(record.notes||''));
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
for (const key of ['folder','cookies','requests','min','max','thumb','overwrite','copyAction']) {
  $(key).oninput=()=>{ state.settings[key]=['thumb','overwrite'].includes(key)?$(key).checked:$(key).value; scheduleSave(); preview(); };
}
function syncCopyActionButtons(){
  const value=$('copyAction').value;
  for(const button of document.querySelectorAll('.settings-action-button[data-copy-action]')){
    const selected=button.dataset.copyAction===value;
    button.classList.toggle('selected',selected);
    button.setAttribute('aria-pressed',String(selected));
  }
}
function selectCopyAction(value){
  $('copyAction').value=value;
  $('copyAction').dispatchEvent(new Event('change',{bubbles:true}));
}
$('settingsCopyToClipboard').onclick=()=>selectCopyAction('clipboard');
$('settingsAddToChain').onclick=()=>selectCopyAction('chain');
$('copyAction').onchange=()=>{state.settings.copyAction=$('copyAction').value;save();syncCopyActionButtons();};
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
  if(!urls.length) throw Error(fromClipboard ? t('Panoda uygun Instagram bağlantısı yok.') : t('Eklemek için bir Instagram bağlantısı girin.'));
  const existing=new Set(Builder.parseUrls(state.links,true));
  const added=urls.filter(url=>!existing.has(url));
  if(added.length) {
    // Preserve even an unfinished/manual draft; append only new canonical URLs.
    state.links=(state.links+'\n'+added.join('\n')).trim();
    $('links').value=state.links; persist(); preview();
  }
  $('linkStatus').textContent=added.length ? (language==='en' ? linkCount(added.length)+' added.' : added.length+' bağlantı eklendi.') : t('Bu bağlantılar zaten listede.');
}
$('addLink').onclick=()=>{
  try { appendLinks($('newLink').value,false); state.newLink=''; $('newLink').value='';save(); }
  catch(e) {$('linkStatus').textContent=t(e.message);}
};
$('paste').onclick=async()=>{
  try {
    const text=native ? native.readClipboard() : await navigator.clipboard.readText();
    if(!text || !text.trim()) throw Error(t('Pano boş veya metin içermiyor.'));
    appendLinks(text,true);
  } catch(e) {$('linkStatus').textContent=t(e.message) || t('Pano okunamadı.');}
};
$('newLink').oninput=()=>{state.newLink=$('newLink').value;scheduleSave();};
$('newLink').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('addLink').click();}};
for(const [key,id] of [['only','itemOnly'],['after','itemAfter'],['before','itemBefore']]) $(id).oninput=()=>{state.selection[key]=$(id).value;scheduleSave();preview();};
$('fullVideo').onclick=()=>{state.cuts=[];renderCuts();save();preview();};
$('links').oninput=e=>{
  let value=$('links').value;
  if(e.inputType==='insertFromPaste') {
    const normalized=Builder.normalizeBareUsernames(value);
    if(normalized!==value) {$('links').value=normalized;value=normalized;}
  }
  state.links=value; scheduleSave(); preview();
};
$('links').addEventListener('blur',()=>{
  const normalized=Builder.normalizeBareUsernames($('links').value);
  if(normalized!==$('links').value) {$('links').value=normalized;state.links=normalized;scheduleSave();preview();}
  flushScheduledSave();
});
document.addEventListener('focusout',e=>{if(e.target && e.target.matches('input,textarea')) flushScheduledSave();});
$('addCut').onclick=()=>{state.cuts.push({start:'0',end:'1'}); renderCuts(); save(); preview();};
$('copy').onclick=async()=>{
  if(copying) return;
  const result=preview(); if (!result) return;
  const snapshot=JSON.parse(JSON.stringify({schema:2,settings:state.settings,links:state.links,cuts:state.cuts,selection:state.selection}));
  copying=true; $('copy').disabled=true;
  try {
    // Require a saved draft before attempting any destructive post-copy change.
    persist();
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
    // Do not erase text added while the command was being processed.
    if(state.links===snapshot.links) state.links='';
    if(JSON.stringify(state.cuts)===JSON.stringify(snapshot.cuts)) state.cuts=[];
    if(JSON.stringify(state.selection)===JSON.stringify(snapshot.selection)) state.selection={only:'',after:'',before:''};
    try { persist(); }
    catch(e) {
      state.history=oldHistory; state.links=oldLinks; state.cuts=oldCuts; state.selection=oldSelection;
      state.settings=oldSettings;
      state.commandChain=oldCommandChain;
      throw Error((chainOnly ? commandChainMessage('Komut zincire eklendi, kayıt tamamlanamadı; bağlantılar korundu: ','Command added to chain, but saving failed; links were kept: ') : commandChainMessage('Komut kopyalandı, kayıt tamamlanamadı; bağlantılar korundu: ','Command copied, but saving failed; links were kept: '))+t(e.message));
    }
    hydrate();renderCommandChain();
    $('status').textContent=chainOnly ? commandChainMessage('Komut zincire eklendi · Geçmişte kayıtlı','Command added to chain · Saved in history') : commandChainMessage('Komut kopyalandı · Geçmişte kayıtlı','Command copied · Saved in history');
  } catch(e) { $('status').textContent=t(e.message); }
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
  askConfirm(t('Tüm işlem geçmişi kalıcı olarak silinsin mi?'),{title:t('İşlem geçmişini temizle'),accept:t('Tümünü sil')}).then(confirmed=>{
  if (!confirmed) return;
  const old=state.history; state.history=[];
  try { persist(); showHistory(); } catch(e) { state.history=old; alert(t(e.message)); }
  });
};
function validateImportedBackup(raw) {
  if(typeof raw!=='string' || raw.length>20*1024*1024) throw Error('Backup file is too large or invalid.');
  const backup=JSON.parse(raw);
  if(!backup || backup.app!=='YT-DLP Command Builder' || !validState(backup.state)) throw Error('This is not a valid YT-DLP Command Builder JSON backup.');
  const incoming=backup.state;
  if(!Array.isArray(incoming.notesDailyHistory) || typeof incoming.notes!=='string' ||
     !Array.isArray(incoming.history) || !Array.isArray(incoming.cuts) ||
     !incoming.history.every(h=>h && typeof h==='object') ||
     !incoming.notesDailyHistory.every(n=>n && typeof n.date==='string' && typeof n.notes==='string'))
    throw Error('Backup is incomplete or damaged; existing data is unchanged.');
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
    if(!await askConfirm('Restore settings, command history, Notes Log, Link Notes and drafts from this backup? Shell commands are excluded unless you approve them separately.',{title:'Import backup',accept:'Restore'})) return;
    if(hasImportedShellCommands(imported)) {
      const approve=await askConfirm('This backup contains custom shell commands in Extra Commands, the command chain or command history. Restoring them can place untrusted commands in copyable fields. Restore these commands anyway?',{title:'Restore shell commands?',accept:'Restore commands'});
      if(!approve) stripImportedShellCommands(imported);
    }
    if(storageError) throw Error(storageError);
    if(!flushScheduledSave()) throw Error($('status').textContent || 'Veriler kaydedilemedi.');
    clearTimeout(notesArchiveTimer);
    const previous=state, prevHistory=savedHistory, prevDaily=savedDailyHistory;
    try {
      state=imported;
      notesArchiveRevision++;notesArchiveCheckedRevisions.clear();
      state.settings=Builder.normalizeSettings(state.settings,state.schema);
      state.schema=2;
      state.selection={only:'',after:'',before:'',...state.selection};
      savedHistory=null;savedDailyHistory=null;
      persist();
    } catch(e) {state=previous;savedHistory=prevHistory;savedDailyHistory=prevDaily;throw e;}
    hydrate();showHistoryPanel('commands');
    $('notesStatus').textContent='Backup restored.';
    alert('Backup imported successfully.');
  } catch(e) {alert('Import failed: '+e.message);}
}
window.receiveBackupImport=importBackupText;
$('importSettings').onclick=()=>{if(native && typeof native.importBackup==='function') native.importBackup();else $('importFile').click();};
$('importFile').onchange=async e=>{const file=e.target.files[0];e.target.value='';if(!file)return;try{if(file.size>20*1024*1024)throw Error('File exceeds 20 MB.');await importBackupText(await file.text());}catch(err){alert(err.message);}};
$('exportSettings').onclick=()=>exportText(JSON.stringify({app:'YT-DLP Command Builder',version:window.APP_VERSION,exportedAt:new Date().toISOString(),state},null,2),'yt-dlp-builder-backup.json');
$('export').onclick=()=>exportText(allHistoryText(),'yt-dlp-history.txt');
function saveNotes() {
  const value=$('notes').value;
  if(state.notes!==value) notesArchiveRevision++;
  state.notes=value;state.notesDraftDate=localDateKey(new Date());
  noteSavePending=true;scheduleSave();clearTimeout(notesArchiveTimer);notesArchiveTimer=setTimeout(flushNotesDailyLog,700);
  $('notesStatus').textContent='Saving…';renderNotesCount();
}
function cleanNoteUrls() {
  const editor=$('notes'), raw=editor.value, cleaned=Builder.spaceNoteGroups(Builder.cleanManualNotes(raw));
  if(raw===cleaned) {notesView.render();return false;}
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
  noteNativePasteFrame=requestAnimationFrame(()=> {
    noteNativePasteFrame=requestAnimationFrame(()=> {
      noteNativePasteFrame=0;
      if(noteNativePastePending) normalizePastedNotesNow();
    });
  });
}
$('notes').addEventListener('beforeinput',e=>{
  if(/^insertFromPaste/.test(e.inputType||'')) scheduleNativeNotePasteNormalization();
  if(e.inputType==='deleteByCut' || $('notes').selectionStart!==$('notes').selectionEnd) flushNotesDailyLog();
});
$('notes').oninput=e=>{
  const inputType=e.inputType||'';
  // Android WebView may expose paste as beforeinput plus insertReplacementText.
  if(noteNativePastePending || /^insertFromPaste/.test(inputType)) {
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
  const prefix=editor.value.slice(0,start),suffix=editor.value.slice(end);
  const lineStart=Math.max(prefix.lastIndexOf('\n'),prefix.lastIndexOf('\r'))+1;
  const previousLine=prefix.slice(lineStart).trim();
  const cleaned=Builder.cleanNoteUrls(text);
  const insertedLines=cleaned.split(/\r?\n/).filter(line=>line.trim());
  const firstLine=(insertedLines[0] || '').trim(),lastLine=(insertedLines[insertedLines.length-1] || '').trim();
  const pastedLink=Builder.parseNoteUrls(firstLine,true).length>0;
  const addLineBreakBefore=Boolean(previousLine && !/\s$/.test(prefix) && pastedLink);
  const addLineBreakAfter=Boolean(suffix && !/^\s/.test(suffix) && Builder.parseNoteUrls(lastLine,true).length);
  editor.setRangeText((addLineBreakBefore?'\n':'')+cleaned+(addLineBreakAfter?'\n':''),start,end,'end');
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
    if(!text) throw Error(t('Pano boş veya metin içermiyor.'));
    insertNoteText(text);
  } catch(e) {$('notesStatus').textContent=t(e.message) || t('Pano okunamadı.');}
};
$('notesClear').onclick=async()=>{
  if(!$('notes').value) return;
  if(!await askConfirm(t('Link Notları tamamen silinsin mi? Not Günlüğü ve işlem geçmişi korunur.'),{title:t('Link Notlarını temizle'),accept:t('Notları sil')})) return;
  if(!flushNotesDailyLog()) return;
  const old=state.notes;state.notes='';$('notes').value='';
  if(!save()) {state.notes=old;$('notes').value=old;renderNotesCount(true);$('notesStatus').textContent=$('status').textContent;return;}
  renderNotesCount(true);
  $('notesStatus').textContent=t('Notlar silindi · Günlük kayıtlar korundu');
};
let notePointer=null,notePointerMirror=null,notePointerMirrorEnd=null;
$('notes').addEventListener('pointerdown',e=>{
  const field=$('notes').closest('.notes-field');
  if(!field || !field.classList.contains('is-editing'))return;
  notePointer={id:e.pointerId,x:e.clientX,y:e.clientY,scroll:$('notes').scrollTop};
});
$('notes').addEventListener('pointercancel',()=>{notePointer=null;});
$('notes').addEventListener('pointerup',e=>{
  const down=notePointer;notePointer=null;
  const editor=$('notes'),field=editor.closest('.notes-field');
  if(!field || !field.classList.contains('is-editing'))return;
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
if(window.APP_VERSION) {
  const footerHelp=$('footerHelp');
  footerHelp.textContent=footerHelp.textContent.replace(/(Version |Sürüm )[^ ·]+/,(_,prefix)=>prefix+window.APP_VERSION);
}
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
let notesScrollY=0;
function closeNotes() {
  cleanNoteUrls();
  setNotesHelp(false);
  if(!flushNotesDailyLog()) return;
  if(!save()) {$('notesStatus').textContent=$('status').textContent;return;}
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
window.prepareExit=()=>pruneCommandChain() && flushNotesDailyLog() && save();
const NOTES_DAILY_CHECK_MS=10*60*1000;
function localDateKey(date) {
  return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
}
function checkNotesDailyLog(date=new Date()) {
  notesLogFailed=false;
  const key=localDateKey(date),revision=notesArchiveRevision;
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
  catch(e) {notesLogFailed=true;state.notesDailyHistory=previous;$('notesStatus').textContent=t('Günlük not kaydı yapılamadı: ')+t(e.message);return false;}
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
// Every mutation saves synchronously; lifecycle handlers must not overwrite newer disk state.
hydrate();
pruneCommandChain();
if(historyCompactionPending && !save()) $('notesStatus').textContent=$('status').textContent;
if(storageError) $('status').textContent=t(storageError);
flushNotesDailyLog();

window.setUpdateStatus=(message,busy,available=false)=>{
  const canonical=Object.keys(english).find(key=>english[key]===message);
  if(canonical)message=canonical;
  else if(message.startsWith('Update available: '))message='Güncelleme mevcut: '+message.slice(18);
  else if(message.startsWith('Downloading update: %'))message='Güncelleme indiriliyor: %'+message.slice(21);
  $('updateStatus').dataset.message=message;
  $('updateStatus').textContent=t(message);
  const button=$('checkUpdate');
  button.disabled=Boolean(busy);
  button.classList.toggle('update-available',Boolean(available));
  button.setAttribute('aria-label',message ? t('Güncelle. ')+t(message) : t('Güncelle'));
};
$('checkUpdate').onclick=()=>{
  if(window.Android && typeof Android.checkUpdates==='function') {
    const available=$('checkUpdate').classList.contains('update-available');
    window.setUpdateStatus('Güncelleme kontrol ediliyor…',true,available);
    Android.checkUpdates();
  } else window.setUpdateStatus('Güncelleme kontrolü Android uygulamasında kullanılabilir.',false);
};
