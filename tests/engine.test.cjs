const {test} = require('node:test');
const assert = require('node:assert/strict');
const {execFileSync,spawnSync} = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const B = require('../engine.js');
const ffmpegAvailable=spawnSync('ffmpeg',['-version'],{stdio:'ignore'}).status===0;
const story = n => `https://www.instagram.com/stories/user.${n}/${100+n}?utm_source=abc`;
const input = (settings={},cuts=[]) => ({links:story(1),settings,cuts});
test('single Story URL is canonical',()=>assert.deepEqual(B.parseUrls(story(1)),['https://www.instagram.com/stories/user.1/101']));
test('five different Stories',()=>assert.equal(B.parseUrls([1,2,3,4,5].map(story).join('\n')).length,5));
test('glued URLs split before next scheme',()=>assert.equal(B.parseUrls(story(1)+story(2)+story(3)).length,3));
test('deduplicate canonical URLs',()=>assert.equal(B.parseUrls(story(1)+' '+story(1).replace('?utm_source=abc','/')).length,1));
test('Reels and posts',()=>assert.equal(B.parseUrls('https://instagram.com/reel/De5cfG-vaDc/?igsh=a https://www.instagram.com/p/abc/').length,2));
test('command classification reuses canonical URL paths for collection and Story flags',()=>{
 const profile=B.build({...input(),links:'https://www.instagram.com/example.user/',selection:{only:'3'}});
 assert.match(profile.command,/--playlist-items "3"/);
 const storyBuild=B.build({...input(),links:'https://www.instagram.com/stories/example.user/',selection:{after:'1'}});
 assert.match(storyBuild.command,/--playlist-items "2:"/);
 assert.match(storyBuild.command,/--parse-metadata/);
 const reels=B.build({...input(),links:'https://www.instagram.com/reel/example123/'});
 assert.doesNotMatch(reels.command,/--playlist-items/);
});
test('short Instagram routes become full command URLs',()=>{
 assert.deepEqual(B.parseUrls('stories/victoria.tsuranova/4017147113884118209\nreel/DfAEcuvKjin'),[
  'https://www.instagram.com/stories/victoria.tsuranova/4017147113884118209',
  'https://www.instagram.com/reel/DfAEcuvKjin'
 ]);
 assert.ok(B.build({...input(),links:'stories/victoria.tsuranova/4017147113884118209'}).command.includes('"https://www.instagram.com/stories/victoria.tsuranova/4017147113884118209"'));
});
test('non Instagram URLs rejected',()=>assert.throws(()=>B.parseUrls('https://www.youtube.com/watch?v=abc')));
test('Normal uses Termux PATH Nightly; Experimental uses the isolated 0xvd executable',()=>{
 const normal=B.build(input({engine:'normal'})).command;
 const experimental=B.build(input({engine:'experimental'})).command;
 assert.ok(normal.startsWith('yt-dlp'));
 assert.ok(experimental.includes('$HOME/yt-dlp-0xvd/bin/yt-dlp'));
 assert.doesNotMatch(normal+experimental,/yt-dlp-story-test/);
 for(const mode of ['av','video','audio','still','frame','frame_sclip']) for(const engine of ['normal','experimental']) {
  const command=B.build(input({mode,engine})).command;
  const expected=engine==='normal' ? 'yt-dlp' : B.shellPath('$HOME/yt-dlp-0xvd/bin/yt-dlp');
  if(['frame','frame_sclip'].includes(mode)) assert.ok(command.includes('YTDLP=('+expected+')'));
  else assert.ok(command.includes(expected));
  assert.doesNotMatch(command,/yt-dlp-story-test/);
  execFileSync('bash',['-n'],{input:command});
 }
});
test('video plus audio selects best independent streams with automatic merge container',()=>{
 const c=B.build(input({mode:'av'})).command;
 assert.match(c,/-f "bv\+ba\/b"/);assert.doesNotMatch(c,/--merge-output-format/);
});
test('silent video selects best video only',()=>assert.match(B.build(input({mode:'video'})).command,/-f "bv"/));
test('audio selects best source without forced m4a or mp3',()=>{
 for(const oldFormat of ['m4a','mp3','garbage']){
  const r=B.build(input({mode:'audio',audioFormat:oldFormat}));
  assert.match(r.command,/-f "ba\/b"/);assert.match(r.command,/--audio-format best/);
  assert.match(r.command,/--embed-thumbnail/);assert.doesNotMatch(r.command,/--audio-format (m4a|mp3)/);
  assert.equal(r.settings.audioFormat,undefined);
 }
});
test('no mode ever forces keyframe re-encoding',()=>{
 for(const mode of ['av','video','audio','still'])
  assert.doesNotMatch(B.build(input({mode},[{start:0,end:1},{start:3,end:'inf'}])).command,/force-keyframes|recode-video/);
});
test('legacy settings migrate without changing saved meaning',()=>{
 const s=B.normalizeSettings({mode:'video',audioFormat:'mp3',min:'4',folder:'/my/path'},undefined);
 assert.equal(s.mode,'av');assert.equal(s.audioFormat,undefined);assert.equal(s.min,'4');assert.equal(s.folder,'/my/path');
 assert.equal(B.normalizeSettings({mode:'video'},2).mode,'video');
 assert.equal(B.normalizeSettings({mode:'frame'},2).mode,'frame_sclip');
 assert.equal(B.normalizeSettings({mode:'frame'},3).mode,'frame');
 assert.equal(B.normalizeSettings({mode:'video'},3).mode,'video');
});
test('StillClip always uses the first second and ignores the segment editor',()=>{
 const c=B.build(input({mode:'still'},[{start:'bad',end:'bad'}])).command;
  assert.match(c,/-f "bv"/);assert.match(c,/--download-sections "\*0-1"/);assert.doesNotMatch(c,/bad/);
});
function frameFixture(t) {
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'frame-112-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const home=path.join(root,"home ' $ files"),prefix=path.join(root,'private termux');fs.mkdirSync(home);fs.mkdirSync(prefix);
 const bin=path.join(home,'yt-dlp-0xvd','bin');fs.mkdirSync(bin,{recursive:true});
 const tools=path.join(root,'tools');fs.mkdirSync(tools);
 const sources={};
 for(const [name,rate,duration] of [['one',1,1],['fps24',24,1],['fps30',30,1],['fps60',60,1],['short',30,.2]]) {
  const file=path.join(root,name+'.mkv');execFileSync('ffmpeg',['-nostdin','-v','error','-f','lavfi','-i',`testsrc2=size=96x64:rate=${rate}:duration=${duration}`,'-c:v','ffv1',file]);sources[name]=file;
 }
 sources.vfr=path.join(root,'vfr.mkv');execFileSync('ffmpeg',['-nostdin','-v','error','-f','lavfi','-i','testsrc2=size=96x64:rate=10:duration=1','-vf',"select='eq(n,0)+eq(n,2)+eq(n,4)+eq(n,9)'",'-fps_mode','vfr','-c:v','ffv1',sources.vfr]);
 fs.writeFileSync(path.join(bin,'yt-dlp'),`#!/usr/bin/env bash\nset -u\nif [[ "$1" == "--version" ]]; then printf '0xvd-test\n'; exit 0; fi\nURL= OUT=\nwhile (($#)); do case "$1" in -P) OUT=$2; shift 2;; --download-sections) [[ "$2" == "*0-1" ]] || exit 9; shift 2;; -f) [[ "$2" == bv ]] || exit 8; shift 2;; --) shift; URL=$1; shift;; *) shift;; esac; done\nprintf '%s\n' "$URL" >> "$FRAME_LOG"\n[[ "$URL" == *bad* ]] && exit 1\n[[ "$URL" == *empty* ]] && exit 0\nif [[ "$URL" == *mixed* ]]; then cp -- "$FRAME_ROOT/fps30.mkv" "$OUT/duplicate-item.mkv"; cp -- "$FRAME_ROOT/fps24.mkv" "$OUT/new-item.mkv"; exit 0; fi\nSOURCE="$FRAME_ROOT/$FRAME_KIND.mkv"\n[[ "$URL" != *short* ]] || SOURCE="$FRAME_ROOT/short.mkv"\ncp -- "$SOURCE" "$OUT/account-20261029-1530-01.mkv"\nif [[ "$URL" == *multi* ]]; then cp -- "$SOURCE" "$OUT/account-20261029-1530-02.mkv"; fi\n`,{mode:0o755});
 fs.writeFileSync(path.join(tools,'yt-dlp'),fs.readFileSync(path.join(bin,'yt-dlp'),'utf8').replace('0xvd-test','nightly-test'),{mode:0o755});
 const shaScript="#!/usr/bin/env bash\nif [[ -n \"${SHA_LOG:-}\" ]]; then printf \"hash\n\" >> \"$SHA_LOG\"; fi\nif [[ \"${SHA_FAIL:-0}\" == 1 ]]; then exit 1; fi\nif [[ \"${SHA_FAIL_AFTER_SOURCE:-0}\" == 1 ]]; then n=0; [[ -f \"$SHA_COUNTER\" ]] && read -r n < \"$SHA_COUNTER\"; n=$((n+1)); printf \"%s\" \"$n\" > \"$SHA_COUNTER\"; [[ \"$n\" -ge 2 ]] && exit 1; fi\nexec REAL_SHA256SUM \"$@\"\n";const realSha=execFileSync('which',['sha256sum'],{encoding:'utf8'}).trim();
 fs.writeFileSync(path.join(tools,'sha256sum'),shaScript.replace('REAL_SHA256SUM',B.quote(realSha)),{mode:0o755});
 const realFind=execFileSync('which',['find'],{encoding:'utf8'}).trim();
 const findScript=[
  '#!/usr/bin/env bash',
  'for arg in "$@"; do [[ "$arg" == */SClip ]] && printf "scan\n" >> "$SCLIP_FIND_LOG"; done',
  'exec '+B.quote(realFind)+' "$@"'
 ].join('\n');
 fs.writeFileSync(path.join(tools,'find'),findScript,{mode:0o755});
 const real=execFileSync('which',['ffmpeg'],{encoding:'utf8'}).trim();
 fs.writeFileSync(path.join(tools,'ffmpeg'),`#!/usr/bin/env bash\nif [[ " $* " == *" -q:v 1 "* ]]; then\n if [[ "\${FRAME_BEHAVIOR:-}" == signal ]]; then kill -TERM "$PPID"; exit 1; fi\n if [[ "\${FRAME_BEHAVIOR:-}" == broken ]]; then printf broken > "\${@: -1}"; exit 0; fi\n if [[ "\${FRAME_BEHAVIOR:-}" == fallback && " $* " == *" -vf "* ]]; then exit 0; fi\n printf '%s\n' encode >> "$FRAME_ENCODINGS"\nfi\nexec ${B.quote(real)} "$@"\n`,{mode:0o755});
 const output=path.join(home,'storage/shared/Download/Apps/YT-DLPTemp/Frame');
 const clipOutput=path.join(home,'storage/shared/Download/Apps/YT-DLPTemp/SClip');
 const env={...process.env,HOME:home,PREFIX:prefix,TMPDIR:path.join(root,'missing','tmp'),PATH:tools+path.delimiter+process.env.PATH,FRAME_ROOT:root,FRAME_KIND:'fps30',FRAME_LOG:path.join(root,'urls.log'),FRAME_ENCODINGS:path.join(root,'encodings.log'),SHA_COUNTER:path.join(root,'sha-count'),SHA_LOG:path.join(root,'sha.log'),SCLIP_FIND_LOG:path.join(root,'sclip-find.log')};
 function build(links='https://instagram.com/stories/account/123',settings={}) {return B.build({links,settings:{mode:'frame_sclip',cookies:'$HOME/cookies with $ literal.txt',requests:'0',min:'0',max:'0',...settings}}).command;}
 function run(links,settings={},extra={}) {const command=build(links,settings);execFileSync('bash',['-n'],{input:command});const result=spawnSync('bash',['-c',command],{env:{...env,...extra},encoding:'utf8',timeout:20000});assert.doesNotMatch((result.stdout||'')+(result.stderr||''),/Overwrite|Press Enter|\[y\/N\]|\[Y\/n\]/i);return result;}
 function clean() {
  assert.equal(fs.existsSync(env.TMPDIR),false);
  assert.deepEqual(fs.readdirSync(path.join(prefix,'tmp')),[],'no private video/work files');
  assert.ok(fs.readdirSync(output).every(name=>name.endsWith('.jpg')),'only final JPGs in Frame output');
  if(fs.existsSync(clipOutput)) assert.ok(fs.readdirSync(clipOutput).every(name=>name.endsWith('.mkv')),'only final one-second clips in SClip output');
 }
 function expected(source,target,first=false) {
  const frames=JSON.parse(execFileSync('ffprobe',['-v','error','-select_streams','v:0','-show_frames','-of','json',source],{encoding:'utf8'})).frames;
  const start=Number(frames[0].best_effort_timestamp_time);let index=0;
  if(!first) for(let i=1;i<frames.length;i++) if(Math.abs(Number(frames[i].best_effort_timestamp_time)-start-target)<Math.abs(Number(frames[index].best_effort_timestamp_time)-start-target)-1e-8) index=i;
  const file=path.join(root,'expected.jpg');execFileSync(real,['-hide_banner','-loglevel','error','-nostdin','-y','-i',source,'-map','0:v:0','-vf',`select=eq(n\\,${index})`,'-frames:v','1','-q:v','1','-pix_fmt','yuvj444p',file]);return fs.readFileSync(file);
 }
 return {root,home,prefix,tools,sources,output,clipOutput,env,build,run,clean,expected,shaLog:env.SHA_LOG};
}
test('Clip and Frame produces a matching SClip and nearest JPG at 1/24/30/60 FPS and variable FPS',{skip:!ffmpegAvailable},t=>{
 const f=frameFixture(t);const command=f.build();
 assert.ok(command.includes('SClip'));
 assert.match(command,/^bash -c '/);assert.match(command,/--no-overwrites -f "bv" --download-sections "\*0-1"/);
 assert.match(command,/-q:v 1 -pix_fmt yuvj444p/);assert.match(command,/trap cleanup EXIT/);
 assert.doesNotMatch(command,/FRAME_TIME|\bawk\b|show_entries frame|force-keyframes|compression_level|\.png/);assert.match(command,/read -r -d/);
 assert.equal(B.defaults.frameTime,'0.5');assert.match(command,/prev_selected_t/);
  let count=0;
  for(const [kind,target,settings] of [
   ['one',.5,{}],['fps24',.5,{}],['fps30',.5,{}],['fps60',.5,{}],['short',.5,{}],['vfr',.5,{}],
   ['fps30',1,{frameTime:'1.0'}],['fps30',.51,{frameTime:'custom',frameCustomTime:'0.51'}],['fps30',.52,{frameTime:'custom',frameCustomTime:'0.52'}],['short',.85,{frameTime:'custom',frameCustomTime:'0.85'}]
  ]) {
   const result=f.run(undefined,settings,{FRAME_KIND:kind});assert.equal(result.status,0,result.stderr);assert.match(result.stdout,/Başarılı çift: 1 \\| Tekrarlanan: 0 \\| Başarısız: 0/);
   const file=path.join(f.output,'account-20261029-1530-'+String(++count).padStart(2,'0')+'.jpg');
   assert.deepEqual(fs.readFileSync(file),f.expected(f.sources[kind],target),kind+' nearest frame, source dimensions, one JPG encoding');
   const clip=path.join(f.clipOutput,'account-20261029-1530-'+String(count).padStart(2,'0')+'.mkv');
   assert.deepEqual(fs.readFileSync(clip),fs.readFileSync(f.sources[kind]),kind+' same downloaded one-second clip is retained in SClip');fs.rmSync(clip);
   const meta=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-of','json',file],{encoding:'utf8'})).streams[0];assert.equal(meta.pix_fmt,'yuvj444p');assert.deepEqual([meta.width,meta.height],[96,64]);f.clean();
  }
  assert.equal(fs.readFileSync(f.env.FRAME_ENCODINGS,'utf8').trim().split('\n').length,count,'one JPEG encode per successful item');
});
test('Clip and Frame retains the original downloaded clip with VP9 ICC stream side data',{skip:!ffmpegAvailable},t=>{
 const f=frameFixture(t);
 const source=path.join(f.root,'icc.mkv');
 fs.writeFileSync(source,Buffer.from(fs.readFileSync(path.join(__dirname,'fixtures/vp9-icc.mp4.base64'),'utf8'),'base64'));
 const old=execFileSync('ffprobe',['-v','error','-select_streams','v:0','-show_entries','stream=width,height','-of','csv=s=x:p=0',source],{encoding:'utf8'}).trim();
 assert.notEqual(old,'96x64','fixture exercises ICC side-data CSV decoration');
 const result=f.run(undefined,{}, {FRAME_KIND:'icc'});
 assert.equal(result.status,0,result.stderr);assert.match(result.stdout,/Başarılı çift: 1 \| Tekrarlanan: 0 \| Başarısız: 0/);
 const jpg=path.join(f.output,'account-20261029-1530-01.jpg');
 assert.deepEqual(fs.readFileSync(jpg),f.expected(source,.5));
 assert.deepEqual(fs.readFileSync(path.join(f.clipOutput,'account-20261029-1530-01.mkv')),fs.readFileSync(source));
 assert.equal(fs.readFileSync(f.env.FRAME_ENCODINGS,'utf8').trim().split('\n').length,1);f.clean();
});
test('Clip and Frame skips repeated bytes and preserves existing files',{skip:!ffmpegAvailable},t=>{
 const f=frameFixture(t);fs.mkdirSync(f.output,{recursive:true});fs.mkdirSync(f.clipOutput,{recursive:true});
 const prior=path.join(f.output,'account-20261029-1530-01.jpg');fs.writeFileSync(prior,'existing user JPG');
 const priorClip=path.join(f.clipOutput,'account-20261029-1530-01.mkv');fs.writeFileSync(priorClip,'existing user clip');
 const links=Array.from({length:8},(_,i)=>`https://instagram.com/stories/account/${100+i}`).join(' ');
 const result=f.run(links);assert.equal(result.status,0,result.stderr);assert.match(result.stdout,/Başarılı çift: 1 \| Tekrarlanan: 7 \| Başarısız: 0/);
 assert.equal(fs.readdirSync(f.output).length,2);assert.equal(fs.readdirSync(f.clipOutput).length,2);
 assert.ok(fs.existsSync(path.join(f.output,'account-20261029-1530-02.jpg')));assert.ok(fs.existsSync(path.join(f.clipOutput,'account-20261029-1530-02.mkv')));assert.equal(fs.readFileSync(prior,'utf8'),'existing user JPG');assert.equal(fs.readFileSync(priorClip,'utf8'),'existing user clip');f.clean();
 const again=f.run(links);assert.equal(again.status,0,again.stderr);assert.match(again.stdout,/Başarılı çift: 0 \| Tekrarlanan: 8 \| Başarısız: 0/);assert.equal(fs.readdirSync(f.output).length,2);assert.equal(fs.readdirSync(f.clipOutput).length,2);assert.equal(fs.readFileSync(prior,'utf8'),'existing user JPG');assert.equal(fs.readFileSync(priorClip,'utf8'),'existing user clip');f.clean();
 const multi=f.run('https://instagram.com/stories/multi/123');assert.equal(multi.status,0,multi.stderr);assert.match(multi.stdout,/Başarılı çift: 0 \| Tekrarlanan: 2 \| Başarısız: 0/);assert.equal(fs.readdirSync(f.output).length,2);assert.equal(fs.readdirSync(f.clipOutput).length,2);f.clean();
 const blocked=path.join(f.root,'prefix-file');fs.writeFileSync(blocked,'keep');
 for(const file of fs.readdirSync(f.clipOutput))fs.rmSync(path.join(f.clipOutput,file));const fallback=f.run(undefined,{}, {PREFIX:blocked});assert.equal(fallback.status,0,fallback.stderr);assert.equal(fs.readFileSync(blocked,'utf8'),'keep');assert.deepEqual(fs.readdirSync(path.join(f.home,'.cache/yt-dlp-frame')),[]);f.clean();
});
test('Frame source metadata uses one combined FFprobe query for dimensions and orientation',()=>{
 const command=B.build(input({mode:'frame'})).command;
 assert.match(command,/-show_entries stream=width,height:stream_tags=rotate:stream_side_data=rotation/);
 assert.match(command,/read -r KEY VALUE/);
 assert.doesNotMatch(command,/-show_entries stream_tags=rotate:stream_side_data=rotation -of/);
});
test('Single Frame ignores the SClip duplicate list and preserves JPG-only behavior',{skip:!ffmpegAvailable},t=>{
 const f=frameFixture(t);fs.mkdirSync(f.clipOutput,{recursive:true});
 fs.copyFileSync(f.sources.fps30,path.join(f.clipOutput,'same-video-different-name.mkv'));
 const command=f.build(undefined,{mode:'frame'});
 assert.doesNotMatch(command,/sha256sum|find_duplicate_clip|SCLIP_DIR|DUPLICATES/);
 const result=f.run(undefined,{mode:'frame'});assert.equal(result.status,0,result.stderr);
 assert.match(result.stdout,/Başarılı JPG: 1 \| Başarısız JPG: 0/);
 assert.deepEqual(fs.readdirSync(f.output),['account-20261029-1530-01.jpg']);
 assert.deepEqual(fs.readdirSync(f.clipOutput),['same-video-different-name.mkv']);f.clean();
});
test('Clip and Frame skips identical bytes even when the saved filename differs',{skip:!ffmpegAvailable},t=>{
 const f=frameFixture(t);fs.mkdirSync(f.clipOutput,{recursive:true});
 fs.copyFileSync(f.sources.fps30,path.join(f.clipOutput,'renamed-existing-video.mkv'));
 const result=f.run();assert.equal(result.status,0,result.stderr);
 assert.match(result.stdout,/Başarılı çift: 0 \| Tekrarlanan: 1 \| Başarısız: 0/);
 assert.equal(fs.readdirSync(f.output).length,0);
 assert.deepEqual(fs.readdirSync(f.clipOutput),['renamed-existing-video.mkv']);
 assert.equal(fs.readFileSync(f.shaLog,'utf8').trim().split(String.fromCharCode(10)).length,2,'hash source and same-sized existing clip');f.clean();
});
test('Frame + SClip compares same-sized existing clips by SHA-256, not size alone',{skip:!ffmpegAvailable},t=>{
 const f=frameFixture(t);fs.mkdirSync(f.clipOutput,{recursive:true});
 const different=fs.readFileSync(f.sources.fps30);different[0]^=0xff;
 fs.writeFileSync(path.join(f.clipOutput,'same-size-different-content.mkv'),different);
 const result=f.run();assert.equal(result.status,0,result.stderr);
 assert.match(result.stdout,/Başarılı çift: 1 \| Tekrarlanan: 0 \| Başarısız: 0/);
 assert.deepEqual(fs.readdirSync(f.output),['account-20261029-1530-01.jpg']);
 assert.equal(fs.readFileSync(f.shaLog,'utf8').trim().split(String.fromCharCode(10)).length,2,'source and same-sized candidate both require SHA-256');
 f.clean();
});
test('Frame and SClip output indexes preserve the first free sequence number',{skip:!ffmpegAvailable},t=>{
 const f=frameFixture(t);fs.mkdirSync(f.output,{recursive:true});fs.mkdirSync(f.clipOutput,{recursive:true});
 for(const n of ['01','02','04']) {
  fs.writeFileSync(path.join(f.output,'account-20261029-1530-'+n+'.jpg'),'occupied');
  fs.writeFileSync(path.join(f.clipOutput,'account-20261029-1530-'+n+'.mkv'),'occupied');
 }
 const result=f.run();assert.equal(result.status,0,result.stderr);
 assert.ok(fs.existsSync(path.join(f.output,'account-20261029-1530-03.jpg')));
 assert.ok(fs.existsSync(path.join(f.clipOutput,'account-20261029-1530-03.mkv')));
 assert.equal(fs.readFileSync(path.join(f.output,'account-20261029-1530-01.jpg'),'utf8'),'occupied');
 assert.equal(fs.readFileSync(path.join(f.output,'account-20261029-1530-02.jpg'),'utf8'),'occupied');
 assert.equal(fs.readFileSync(path.join(f.output,'account-20261029-1530-04.jpg'),'utf8'),'occupied');
 f.clean();
});
test('Frame-only output index also reuses the first numbering gap',{skip:!ffmpegAvailable},t=>{
 const f=frameFixture(t);fs.mkdirSync(f.output,{recursive:true});
 for(const n of ['01','02','04']) fs.writeFileSync(path.join(f.output,'account-20261029-1530-'+n+'.jpg'),'occupied');
 const result=f.run(undefined,{mode:'frame'});assert.equal(result.status,0,result.stderr);
 assert.ok(fs.existsSync(path.join(f.output,'account-20261029-1530-03.jpg')));
 assert.equal(fs.readdirSync(f.output).filter(name=>name.endsWith('.jpg')).length,4);
 f.clean();
});
test('Frame + SClip indexes the existing folder once and adds newly saved clips to the size index',{skip:!ffmpegAvailable},t=>{
  const f=frameFixture(t);
  const links='https://instagram.com/stories/account.one/1 https://instagram.com/stories/account.two/2';
  const result=f.run(links);assert.equal(result.status,0,result.stderr);
  assert.match(result.stdout,/Başarılı çift: 1 \\| Tekrarlanan: 1 \\| Başarısız: 0/);
  assert.equal(fs.readFileSync(f.shaLog,'utf8').trim().split(String.fromCharCode(10)).length,2,'hash each downloaded source, but reuse the published clip hash');
  assert.equal(fs.readFileSync(f.env.SCLIP_FIND_LOG,'utf8').trim().split(String.fromCharCode(10)).length,1,'scan the SClip directory only once per command');
  assert.deepEqual(fs.readdirSync(f.output),['account-20261029-1530-01.jpg']);
  assert.deepEqual(fs.readdirSync(f.clipOutput),['account-20261029-1530-01.mkv']);
  f.clean();
});
test('Frame + SClip skips SHA-256 for existing clips with a different file size',{skip:!ffmpegAvailable},t=>{
 const f=frameFixture(t);fs.mkdirSync(f.clipOutput,{recursive:true});
 fs.writeFileSync(path.join(f.clipOutput,'unrelated-size.mkv'),'not the same file size');
 const result=f.run();assert.equal(result.status,0,result.stderr);
 assert.match(result.stdout,/Başarılı çift: 1 \| Tekrarlanan: 0 \| Başarısız: 0/);
 assert.equal(fs.readFileSync(f.shaLog,'utf8').trim().split(String.fromCharCode(10)).length,1,'only the downloaded source should be hashed');
 assert.deepEqual(fs.readdirSync(f.clipOutput).sort(),['account-20261029-1530-01.mkv','unrelated-size.mkv']);f.clean();
});
test('Frame continues after a duplicate video within the same URL and saves later new content',{skip:!ffmpegAvailable},t=>{
 const f=frameFixture(t);fs.mkdirSync(f.clipOutput,{recursive:true});
 fs.copyFileSync(f.sources.fps30,path.join(f.clipOutput,'old-name.mkv'));
 const result=f.run('https://instagram.com/stories/account.mixed/123');
 assert.equal(result.status,0,result.stderr);
 assert.match(result.stdout,/Başarılı çift: 1 \| Tekrarlanan: 1 \| Başarısız: 0/);
 assert.deepEqual(fs.readdirSync(f.output),['new-01.jpg']);
 assert.deepEqual(fs.readdirSync(f.clipOutput).sort(),['new-01.mkv','old-name.mkv']);f.clean();
});
test('Frame counts source and existing-SClip SHA-256 read errors as failures without saving',{skip:!ffmpegAvailable},t=>{
 const f=frameFixture(t);
 const sourceFailure=f.run(undefined,{}, {SHA_FAIL:1});
 assert.equal(sourceFailure.status,1,sourceFailure.stderr);
 assert.match(sourceFailure.stdout,/Başarılı çift: 0 \| Tekrarlanan: 0 \| Başarısız: 1/);
 assert.equal(fs.readdirSync(f.output).length,0);assert.equal(fs.readdirSync(f.clipOutput).length,0);
 fs.copyFileSync(f.sources.fps30,path.join(f.clipOutput,'existing-video.mkv'));
 fs.rmSync(f.env.SHA_COUNTER,{force:true});
 const existingFailure=f.run(undefined,{}, {SHA_FAIL_AFTER_SOURCE:1});
 assert.equal(existingFailure.status,1,existingFailure.stderr);
 assert.match(existingFailure.stdout,/Başarılı çift: 0 \| Tekrarlanan: 0 \| Başarısız: 1/);
 assert.deepEqual(fs.readdirSync(f.output),[]);assert.deepEqual(fs.readdirSync(f.clipOutput),['existing-video.mkv']);f.clean();
});
test('Clip and Frame keeps only complete JPG/SClip pairs and cleans failures and fallbacks',{skip:!ffmpegAvailable},t=>{
 const f=frameFixture(t);
 const result=f.run('https://instagram.com/stories/bad/1 https://instagram.com/stories/empty/2 https://instagram.com/stories/account/3');
 assert.equal(result.status,1);assert.match(result.stdout,/Başarılı çift: 1 \| Tekrarlanan: 0 \| Başarısız: 2/);assert.match(result.stderr,/stories\/bad\/1 — indirme başarısız/);assert.match(result.stderr,/stories\/empty\/2 — video bulunamadı/);f.clean();
 for(const file of fs.readdirSync(f.clipOutput))fs.rmSync(path.join(f.clipOutput,file));const fallback=f.run(undefined,{}, {FRAME_BEHAVIOR:'fallback'});assert.equal(fallback.status,0,fallback.stderr);
 assert.deepEqual(fs.readFileSync(path.join(f.output,'account-20261029-1530-02.jpg')),f.expected(f.sources.fps30,.5,true));f.clean();
 const before=fs.readdirSync(f.output).sort(), beforeClips=[];
 for(const file of fs.readdirSync(f.clipOutput))fs.rmSync(path.join(f.clipOutput,file));const broken=f.run(undefined,{}, {FRAME_BEHAVIOR:'broken'});assert.equal(broken.status,1);assert.match(broken.stdout,/Başarılı çift: 0 \| Tekrarlanan: 0 \| Başarısız: 1/);assert.match(broken.stderr,/JPG oluşturulamadı veya doğrulanamadı/);assert.deepEqual(fs.readdirSync(f.output).sort(),before);assert.deepEqual(fs.readdirSync(f.clipOutput).sort(),beforeClips);f.clean();
 for(const file of fs.readdirSync(f.clipOutput))fs.rmSync(path.join(f.clipOutput,file));const signal=f.run(undefined,{}, {FRAME_BEHAVIOR:'signal'});assert.notEqual(signal.status,0);assert.deepEqual(fs.readdirSync(f.output).sort(),before);assert.deepEqual(fs.readdirSync(f.clipOutput).sort(),beforeClips);f.clean();
 const realMv=execFileSync('which',['mv'],{encoding:'utf8'}).trim(),moveCount=path.join(f.root,'mv-count');
 fs.writeFileSync(path.join(f.tools,'mv'),`#!/usr/bin/env bash
n=0
[[ -f '${moveCount}' ]] && read -r n < '${moveCount}'
n=$((n+1))
printf '%s' "$n" > '${moveCount}'
[[ "$n" -eq 2 ]] && exit 1
exec ${B.quote(realMv)} "$@"
`,{mode:0o755});
 for(const file of fs.readdirSync(f.clipOutput))fs.rmSync(path.join(f.clipOutput,file));const publish=f.run();assert.equal(publish.status,1);assert.match(publish.stderr,/JPG veya SClip hedef klasöre aktarılamadı/);
 assert.deepEqual(fs.readdirSync(f.output).sort(),before);assert.deepEqual(fs.readdirSync(f.clipOutput).sort(),beforeClips);f.clean();
});
test('Frame presets default to 0.5 seconds and preserve older saved custom values',()=>{
 const legacy=B.normalizeSettings({mode:'frame',frameTime:'custom',frameCustomTime:'0.75',frameOutput:'A'},3);
 assert.equal(legacy.frameTime,'custom');assert.equal(legacy.frameCustomTime,'0.75');assert.equal(legacy.frameOutput,undefined);
 const preset=B.normalizeSettings({mode:'frame',frameTime:'0.5',frameCustomTime:'0.75'},3);
 assert.equal(preset.frameTime,'0.5');assert.equal(preset.frameCustomTime,'0.75');
 assert.equal(B.normalizeSettings({mode:'frame',frameTime:'1.0'},3).frameTime,'1.0');
 const build=(frameTime,frameCustomTime='')=>B.build({links:story(1),settings:{mode:'frame',engine:'normal',frameTime,frameCustomTime}}).command;
 assert.ok(build(undefined).includes('abs(t-0.5)'));
 assert.ok(build('0.5').includes('abs(t-0.5)'));
 assert.ok(build('1.0').includes('abs(t-1)'));
 assert.ok(build('custom','0.75').includes('abs(t-0.75)'));
 for (const value of ['0','0.035','0.5','1']) execFileSync('bash',['-n'],{input:build('custom',value)});
 for (const invalid of ['-1','1.01','abc','Infinity','']) assert.throws(()=>build('custom',invalid));
 const clip=(frameTime,frameCustomTime='')=>B.build({links:story(1),settings:{mode:'still',engine:'normal',frameTime,frameCustomTime}}).command;
 assert.match(clip(undefined),/--download-sections "\*0-1"/);
 assert.match(clip('0.5'),/--download-sections "\*0-1"/);
 assert.match(clip('1.0'),/--download-sections "\*0-1"/);
 assert.match(clip('custom','0.75'),/--download-sections "\*0-1"/);
 const collection=B.build({links:'https://instagram.com/stories/story.account',settings:{mode:'frame'},selection:{only:'2'}}).command;
 assert.ok(collection.includes('SELECT=(--playlist-items "2")'));assert.ok(collection.includes('YTDLP=("$HOME/yt-dlp-0xvd/bin/yt-dlp")'));
 execFileSync('bash',['-n'],{input:build('1.0')});
});

test('three sections are options of one process and use numbered filenames',()=>{
 const r=B.build(input({},[{start:'27',end:'45'},{start:'52',end:'Son'},{start:'75',end:'90'}]));
 assert.equal(r.commandCount,1);assert.equal((r.command.match(/--download-sections/g)||[]).length,3);assert.match(r.command,/%\(autonumber\)02d/);assert.doesNotMatch(r.command,/%\(id\)|-cut|%\(section_start\)/);
 assert.ok(r.command.indexOf('*27-45')<r.command.indexOf('*52-inf'));
});
test('negative start and inf',()=>assert.match(B.build(input({},[{start:'-3',end:'inf'}])).command,/\*-3-inf/));
for (const c of [{start:'a',end:'2'},{start:'3',end:'2'},{start:'0',end:'0'},{start:'',end:'1'},{start:'1;id',end:'4'},{start:'-3',end:'2'},{start:'0',end:'-1'}])
 test('invalid cut '+JSON.stringify(c),()=>assert.throws(()=>B.build(input({},[c]))));
for (const s of [{min:'-1'},{min:''},{min:'3',max:'2'},{requests:'NaN'},{max:'Infinity'}])
 test('invalid sleep '+JSON.stringify(s),()=>assert.throws(()=>B.build(input(s))));
test('decimal sleep values preserved',()=>assert.match(B.build(input({requests:'0.5',min:'1.2',max:'3.5'})).command,/--sleep-requests 0\.5/));
test('independent folder and cookie paths',()=>{
 const c=B.build(input({folder:'/storage/emulated/0/My Files',cookies:'$HOME/My Cookies/cookies.txt'})).command;
 assert.match(c,/-P "\/storage\/emulated\/0\/My Files\/Video"/);assert.ok(c.includes('--cookies '+B.shellPath('$HOME/My Cookies/cookies.txt')));
});
test('content URIs and relative paths rejected',()=>{for(const folder of ['content://abc/file','relative','$HOMEEvil/a'])assert.throws(()=>B.build(input({folder})));});
test('Story filename uses real username, never metadata uploader id',()=>{
 const c=B.build(input()).command;assert.match(c,/--parse-metadata/);assert.ok(c.includes('(?P<channel>'));assert.match(c,/%\(channel,uploader,creator\|unknown\)s/);assert.doesNotMatch(c,/uploader_id/);
});
test('Reels fallback uses channel and stable missing date/time',()=>{
 const c=B.build({...input(),links:'https://instagram.com/reel/abc/'}).command;
 assert.match(c,/%\(channel,uploader,creator\|unknown\)s/);assert.match(c,/\|undated/);assert.match(c,/\|0000/);
});
test('no overwrites on by default; explicit force when disabled',()=>{assert.match(B.build(input()).command,/--no-overwrites/);assert.match(B.build(input({overwrite:false})).command,/--force-overwrites/);});
test('empty input, invalid enum and bad Instagram content fail closed',()=>{
 assert.throws(()=>B.build({links:'',cuts:[]}));assert.throws(()=>B.build(input({mode:'exec'})));assert.throws(()=>B.parseUrls('https://instagram.com/settings/'));
});
test('multiple links and sections apply common settings',()=>{
 const r=B.build({...input({engine:'normal'}),links:story(1)+story(2),cuts:[{start:0,end:1},{start:2,end:3}]});
 assert.equal(r.commandCount,1);assert.equal((r.command.match(/--no-playlist/g)||[]).length,1);assert.equal((r.command.match(/--download-sections/g)||[]).length,2);assert.equal((r.command.match(/--cookies/g)||[]).length,1);
 assert.ok(r.command.endsWith('"https://www.instagram.com/stories/user.2/102"'));
});
test('shell parsing and argv resist expansion/injection',()=>{
 const folder="$HOME/My 'Folder $(touch /tmp/should-not-exist) `id` $HOMEEvil";
 const r=B.build({links:story(1),settings:{...B.defaults,engine:'normal',folder,cookies:'/a/b"c'},cuts:[{start:-3,end:'inf'}]});
 execFileSync('bash',['-n'],{input:r.command});
 execFileSync('sh',['-n'],{input:r.command});
 const stub="yt-dlp() { python3 -c 'import sys,json; print(json.dumps(sys.argv[1:]))' \"$@\"; };\n";
 const args=JSON.parse(execFileSync('bash',['-c',stub+r.command],{encoding:'utf8',env:{...process.env,HOME:'/termux/home'}}));
 assert.equal(args[args.indexOf('-P')+1],folder.replace('$HOME','/termux/home')+'/Video');
 assert.equal(args[args.length-1],B.parseUrls(story(1))[0]);
 assert.equal(args[args.indexOf('--parse-metadata')+1],B.storyMetadata);
 assert.equal(args[args.indexOf('-o')+1],B.template(r.settings,true));
 assert.equal(args[args.indexOf('--download-sections')+1],'*-3-inf');
 assert.equal(args[args.indexOf('--cookies')+1],'/a/b"c');
});

test('mode subfolders use the selected base; cookie path is independent',()=>{
 for(const [mode,dir] of [['av','Video'],['video','Video'],['audio','Audio'],['still','SClip']]){
  const c=B.build(input({mode,folder:'$HOME/My Downloads/',cookies:'$HOME/Cookies/c.txt'})).command;
  assert.ok(c.includes('-P '+B.shellPath('$HOME/My Downloads/'+dir)));
  assert.ok(c.includes('--cookies '+B.shellPath('$HOME/Cookies/c.txt')));
 }
 assert.throws(()=>B.build(input({folder:''})));
});
test('five glued Instagram links produce one executable invocation with five URL args',()=>{
 const links=[1,2,3,4,5].map(n=>'https://www.instagram.com/reel/EXAMPLE'+n);
 const r=B.build({links:links.join(''),settings:{engine:'normal',mode:'still'},cuts:[]});
 const stub="yt-dlp() { python3 -c 'import json,sys;print(json.dumps(sys.argv[1:]))' \"$@\"; };\n";
 const args=JSON.parse(execFileSync('bash',['-c',stub+r.command],{encoding:'utf8'}));
 assert.deepEqual(args.slice(args.indexOf('--')+1),links);
 assert.equal(args.filter(a=>a==='--sleep-interval').length,1);
 assert.equal(r.commandCount,1);
});

test('bare Instagram domains, short Story IDs and all four routes',()=>{
 assert.equal(B.parseUrls('instagram.com/stories/a.b/1 www.instagram.com/reel/ABC instagram.com/p/XYZ instagram.com/tv/TV1').length,4);
});
test('spoofed domains, credentials, unsupported hosts and routes rejected',()=>{
 for(const url of ['https://instagram.com.evil.org/reel/abc','https://evilinstagram.com/reel/abc','https://instagram.com@evil.org/reel/abc','https://evil.org@instagram.com/reel/abc','https://m.instagram.com/reel/abc','https://instagram.com:8080/reel/abc','https://instagram.com/reels/abc','https://instagram.com/settings/']) assert.throws(()=>B.parseUrls(url),url);
 assert.throws(()=>B.build({links:story(1)+' https://evil.org/v',settings:{},cuts:[]}));
});
test('clipboard extraction skips unrelated links and deduplicates',()=>{
 assert.deepEqual(B.parseUrls('https://evil.org/x '+story(1)+story(1)+' https://instagram.com.evil.org/reel/x',true),B.parseUrls(story(1)));
});
test('double quote helper preserves all literal shell metacharacters',()=>{
 const literal='"single\' $HOME $(id) `id` \\ end';
 const script='python3 -c '+B.quote('import sys,json; print(json.dumps(sys.argv[1]))')+' '+B.quote(literal);
 assert.equal(JSON.parse(execFileSync('bash',['-c',script],{encoding:'utf8'})),literal);
});

test('collection links accept Story accounts, profile accounts and posts only',()=>{
 for(const [url,kind] of [['https://instagram.com/stories/a.b','stories'],['https://instagram.com/a.b','profile'],['https://instagram.com/p/abc','post']]) {
  const normalized=B.parseUrls(url)[0];assert.equal(B.collectionKind(normalized),kind);
 }
 for(const url of [story(1),'https://instagram.com/reel/abc','https://instagram.com/tv/abc']) assert.equal(B.collectionKind(B.parseUrls(url)[0]),null);
 for(const name of ['settings','accounts','explore','direct','reels']) assert.throws(()=>B.parseUrls('https://instagram.com/'+name));
});
test('blank item selection never adds a playlist flag',()=>{
 for(const links of ['https://instagram.com/stories/user','https://instagram.com/user','https://instagram.com/p/abc']) assert.doesNotMatch(B.build({links,selection:{only:'',after:'',before:''}}).command,/--playlist-items/);
});
test('item positions and exclusive before/after ranges',()=>{
 for(const [selection,spec] of [[{only:'3'},'3'],[{after:'3'},'4:'],[{before:'3'},'1:2'],[{after:'3',before:'7'},'4:6'],[{after:'3',before:'5'},'4:4']]) assert.equal(B.selectionSpec(selection),spec);
});
test('item selection applies to all four modes and both engines',()=>{
 for(const mode of ['av','video','audio','still']) for(const engine of ['normal','experimental']) {
  const command=B.build({links:'https://instagram.com/stories/user https://instagram.com/p/abc '+story(1),settings:{mode,engine},selection:{only:'3'}}).command;
  assert.match(command,/--playlist-items "3"/);assert.match(command,/--no-playlist/);assert.doesNotMatch(command,/--yes-playlist/);
  assert.equal((command.match(/--playlist-items/g)||[]).length,1);
 }
});
test('item selection stays inactive on direct Story/Reels/TV URLs',()=>{
 for(const links of [story(1),'https://instagram.com/reel/abc','https://instagram.com/tv/abc']) assert.doesNotMatch(B.build({links,selection:{only:'3'}}).command,/--playlist-items/);
});
test('invalid or contradictory item positions fail closed',()=>{
 for(const selection of [{only:'0'},{only:'-1'},{only:'1.5'},{only:'1;id'},{only:'9007199254740991'},{only:'2',after:'3'},{before:'1'},{after:'3',before:'4'},{after:'6',before:'2'}]) assert.throws(()=>B.build({links:'https://instagram.com/p/abc',selection}));
});

test('all modes use the requested username-date-time-counter filename',()=>{
 const expected='%(channel,uploader,creator|unknown)s-%(upload_date,timestamp>%Y%m%d|undated)s-%(timestamp>%H%M|0000)s-%(autonumber)02d.%(ext)s';
 for(const mode of ['av','video','audio','still']) {
  const result=B.build(input({mode},[{start:'0',end:'1'},{start:'2',end:'3'}]));
  assert.ok(result.command.includes('-o '+B.quote(expected)));
  assert.doesNotMatch(expected,/%\(id\)|-video|-av|-audio|-still|-cut/);
 }
});
test('deleting a link preserves unrelated unfinished text and other links',()=>{
 const raw='yarım not https://instagram.com/reel/abc?igsh=x https://instagram.com/stories/a/1 https://instag';
 const removed=B.removeUrl(raw,'https://www.instagram.com/reel/abc');
 assert.match(removed,/yarım not/);assert.match(removed,/stories\/a\/1/);assert.match(removed,/https:\/\/instag$/);assert.doesNotMatch(removed,/reel\/abc/);
});
test('removing short routes preserves every other link and annotations',()=>{
 const raw='taslak metni\nstories/example/123/ V1s\nreel/ABC/ S\np/POST/\ntv/TV1/\nstories/example/456/\nhttps://instag';
 for(const route of ['stories/example/123','reel/ABC','p/POST','tv/TV1','stories/example/456']) {
  const target=B.parseUrls(route)[0],removed=B.removeUrl(raw,target);
  assert.deepEqual(B.parseUrls(removed,true),B.parseUrls(raw,true).filter(url=>url!==target),route);
  assert.match(removed,/taslak metni/);assert.match(removed,/https:\/\/instag$/);
  assert.match(removed,/V1s/);assert.match(removed,/ S/);
 }
});
test('removing repeated full and short representations removes only their shared row',()=>{
 const raw='stories/example/123/\nhttps://instagram.com/stories/example/123?utm_source=x\ninstagram.com/stories/example/123\nstories/example/124/\nreel/ABC/';
 const target=B.parseUrls('stories/example/123')[0];
 const removed=B.removeUrl(raw,target);
 assert.deepEqual(B.parseUrls(removed),B.parseUrls('stories/example/124\nreel/ABC'));
 assert.doesNotMatch(removed,/example\/123/);
});
test('removing short routes with punctuation, share suffixes and bare account names',()=>{
 for(const value of ['(reel/ABC/), stories/other/2','reel/ABC/?utm_source=x stories/other/2','@example.user V1s\nstories/other/2','example.user\nstories/other/2']) {
  const urls=B.parseUrls(value),target=urls[0],removed=B.removeUrl(value,target);
  assert.deepEqual(B.parseUrls(removed),urls.slice(1),value);
 }
});
test('note cleaning removes only Instagram sharing suffixes and preserves format annotations',()=>{
  const raw='https://www.instagram.com/hilaalats?psln=MWFjOWFsejNnZjFqcw== V4S(bak bu dördüncü sıradaki hikayenin linki indirilecek demek) \n\nhttps://www.instagram.com/stories/didemsoydan/4015809594487502072?utm_source=ig_story_item_share&dlrf=ZHhoMWZ0OG9iMzgz V\nhttps://www.instagram.com/stories/mashadiduk/4015971660985413663?utm_source=ig_story_item_share&rpxt=dXNzdDMybHdhcnBr V1sec';
  assert.equal(B.cleanNotes(raw),'stories/hilaalats V4S(bak bu dördüncü sıradaki hikayenin linki indirilecek demek) \n\nstories/didemsoydan/4015809594487502072 V\nstories/mashadiduk/4015971660985413663 V1sec');
  assert.equal(B.cleanNotes('Not ?aynı #kalsın https://example.com/a?q=1 V https://instagram.com.evil/a?q=2\nhttps://instagram.com/reel/ABC/#shared S'), 'Not ?aynı #kalsın https://example.com/a?q=1 V https://instagram.com.evil/a?q=2\nreel/ABC S');
  assert.equal(B.cleanNotes('  https://instagram.com/p/ABC?igsh=x\tV+S\n'), '  p/ABC\tV+S\n');
  assert.equal(B.cleanNotes('stories/a/1 V1s reel/Bc_2 V'), 'reel/Bc_2 V\nstories/a/1 V1s');
  assert.equal(B.cleanNotes('https://instagram.com/reel/ABC/https://instagram.com/stories/a/1 V'), 'reel/ABC\nstories/a/1 V');
});
test('standalone Instagram usernames become Story account URLs in main links and notes',()=>{
 assert.deepEqual(B.parseUrls('hilaalats\n@elisha__h'),[
  'https://www.instagram.com/stories/hilaalats','https://www.instagram.com/stories/elisha__h'
 ]);
 assert.equal(B.cleanNotes('hilaalats V4S\nV1s\n@elisha__h S'),
  'stories/hilaalats V4S\nV1s\nstories/elisha__h S');
 assert.deepEqual(B.parseUrls('V1s'),[]);
});
test('username/Story ID shorthand becomes a canonical Story URL for command input',()=>{
 const shorthand='hilaalats/4015971660985413663';
 const canonical='https://www.instagram.com/stories/hilaalats/4015971660985413663';
 assert.deepEqual(B.parseUrls(shorthand),[canonical]);
 assert.deepEqual(B.parseUrls(shorthand+' V'),[canonical]);
 assert.ok(B.build({...input(),links:shorthand}).command.includes('"'+canonical+'"'));
 // The compact username/Story-ID form used by Link Notes resolves to the canonical route.
 assert.deepEqual(B.parseNoteUrls(shorthand,true),[canonical]);
});

test('Reels always precede Stories while each link keeps its exact category tag',()=>{
 const input=[
  'stories/late/1 SR','reel/first VR','stories/second/2 S7','reel/last VXX'
 ].join('\n');
 assert.equal(B.cleanNotes(input),[
  'reel/first VR','reel/last VXX','stories/late/1 SR','stories/second/2 S7'
 ].join('\n'));
 assert.deepEqual(B.parseUrls(B.cleanNotes(input)),[
  'https://www.instagram.com/reel/first','https://www.instagram.com/reel/last',
  'https://www.instagram.com/stories/late/1','https://www.instagram.com/stories/second/2'
 ]);
});
test('tagged note links regroup by first-seen format while preserving order within groups',()=>{
 const input=[
  'stories/a/1 V1s','stories/b/2 V','stories/c/3 V1s','stories/d/4 V','stories/e/5 V4','Format bilgisi sonda'
 ].join('\n');
 assert.equal(B.cleanNotes(input),[
  'stories/a/1 V1s','stories/c/3 V1s','stories/b/2 V','stories/d/4 V','stories/e/5 V4','Format bilgisi sonda'
 ].join('\n'));
});
test('manual Link Notes do not invent Stories paths for usernames or profile URLs',()=>{
 const bare='manual.profile V';
 assert.equal(B.cleanManualNotes(bare),bare);
 assert.equal(B.cleanNotes(bare),'stories/manual.profile V');
 assert.deepEqual(B.parseNoteUrls(bare,true),[]);
 assert.equal(B.countNoteLinks(bare),0);
 const manualProfile=B.cleanManualNotes('https://www.instagram.com/manual.profile');
 assert.equal(manualProfile,'instagram.com/manual.profile');
 assert.deepEqual(B.parseNoteUrls(manualProfile,true),['https://www.instagram.com/manual.profile']);
 assert.deepEqual(B.parseNoteUrls('reel/Clip S',true),['https://www.instagram.com/reel/Clip']);
 assert.deepEqual(B.parseNoteUrls('stories/user/123 V',true),['https://www.instagram.com/stories/user/123']);
 assert.equal(B.cleanManualNotes('stories/user/123 V'),'user/123 V');
 assert.equal(B.cleanManualNotes('https://www.instagram.com/stories/user/123 V'),'user/123 V');
 assert.equal(B.cleanManualNotes('stories/hilaalats V4S'),'hilaalats V4S');
 assert.equal(B.cleanNoteUrls('https://www.instagram.com/stories/user/123 V'),'stories/user/123 V');
 assert.deepEqual(B.parseNoteUrls('user/123 V',true),['https://www.instagram.com/stories/user/123']);
 // The command-link parser and clipboard shortcut keep their established compatibility.
 assert.deepEqual(B.parseUrls('manual.profile'),['https://www.instagram.com/stories/manual.profile']);
 assert.equal(B.cleanNoteUrls('https://www.instagram.com/pasted.profile'),'stories/pasted.profile');
 assert.equal(B.mergeDailyNotes('',bare),'');
 assert.equal(B.mergeDailyNotes('','https://www.instagram.com/manual.profile V'),'instagram.com/manual.profile V');
});
test('Link Notes remove blank rows between same-category links',()=>{
 const input='reel/first V\n\n\nreel/second V';
 const spaced=B.spaceNoteGroups(input);
 assert.equal(spaced,'reel/first V\nreel/second V\n');
 assert.equal(B.spaceNoteGroups(spaced),spaced);
 assert.deepEqual(B.parseNoteUrls(spaced,true),[
  'https://www.instagram.com/reel/first','https://www.instagram.com/reel/second'
 ]);
 const stories=B.spaceNoteGroups('stories/first/1 S\n\nstories/second/2 S');
 assert.equal(stories,'stories/first/1 S\nstories/second/2 S\n');
});
test('note link counter counts note entries and ignores non-Instagram text',()=>{
 assert.equal(B.countNoteLinks('hilaalats V4S\nhttps://instagram.com/reel/abc?utm_source=x V\nhttps://instagram.com/reel/abc V'),2);
 assert.equal(B.cleanNoteUrls('Yeni'),'Yeni');
 assert.equal(B.countNoteLinks('V1s\nözel not'),0);
});

test('English changes only Frame messages and leaves download options and paths untouched',()=>{
 const original=input({mode:'frame',cookies:'$HOME/Türkçe/cookies.txt'});
 const tr=B.build(original).command,en=B.build({...original,language:'en'}).command;
 assert.match(en,/Successful JPGs: %d/);assert.doesNotMatch(en,/Başarılı JPG:/);
 assert.match(en,/Türkçe/);assert.match(en,/-q:v 1 -pix_fmt yuvj444p/);
 assert.equal(spawnSync('bash',['-n','-c',en]).status,0);
 const messages=[['FFmpeg bulunamadı. Termux: pkg install ffmpeg','FFmpeg not found. Termux: pkg install ffmpeg'],['geçici klasör oluşturulamadı','could not create temporary directory'],['indirme başarısız','download failed'],['video bulunamadı','video not found'],['kaynak çözünürlüğü okunamadı','could not read source dimensions'],['JPG oluşturulamadı veya doğrulanamadı','could not create or verify JPG'],['JPG hedef klasöre aktarılamadı','could not publish JPG to output folder'],['Başarılı JPG: %d | Başarısız JPG: %d','Successful JPGs: %d | Failed JPGs: %d']];
 let expected=tr;for(const [a,b] of messages)expected=expected.replace(a,b);
 assert.equal(en,expected);
 for(const mode of ['av','video','audio','still']) {
  const value=input({mode});assert.equal(B.build({...value,language:'en'}).command,B.build(value).command);
 }
});

test('English Clip and Frame translates paired-output messages and keeps the same command structure',()=>{
 const original=input({mode:'frame_sclip',cookies:'$HOME/Türkçe/cookies.txt'});
 const tr=B.build(original).command,en=B.build({...original,language:'en'}).command;
 assert.match(en,/Successful pairs: %d \| Duplicates: %d \| Failed: %d/);assert.doesNotMatch(en,/Başarılı çift:|Başarısız:/);
 assert.match(en,/CLIP_OUT=/);assert.match(en,/-q:v 1 -pix_fmt yuvj444p/);
 assert.equal(spawnSync('bash',['-n','-c',en]).status,0);
 const messages=[
  ['FFmpeg bulunamadı. Termux: pkg install ffmpeg','FFmpeg not found. Termux: pkg install ffmpeg'],
  ['geçici klasör oluşturulamadı','could not create temporary directory'],
  ['indirme başarısız','download failed'],
  ['video bulunamadı','video not found'],
  ['kaynak dosya boyutu okunamadı','could not read source file size'],
  ['SHA-256 özeti okunamadı','could not read SHA-256 hash'],
  ['SClip dosyaları okunamadı veya hash alınamadı','could not read or hash existing SClip files'],
  ['kaynak çözünürlüğü okunamadı','could not read source dimensions'],
  ['JPG oluşturulamadı veya doğrulanamadı','could not create or verify JPG'],
  ['JPG veya SClip hedef klasöre aktarılamadı','could not publish JPG or SClip to output folders'],
  ['Başarılı çift: %d | Tekrarlanan: %d | Başarısız: %d','Successful pairs: %d | Duplicates: %d | Failed: %d']
 ];
  let expected=tr;for(const [a,b] of messages)expected=expected.split(a).join(b);
 assert.equal(en,expected);
});
test('daily notes accumulate unique cleaned links, retain deletions and update annotations',()=>{
 const first=B.mergeDailyNotes('', 'https://instagram.com/stories/user.a/1?utm_source=x V\nreel/Ab_c S');
 assert.equal(first,'reel/Ab_c S\nstories/user.a/1 V');
 const next=B.mergeDailyNotes(first,'stories/user.a/1 V1s (özel not)\nreel/New V\nreel/New V');
 assert.equal(next,'reel/Ab_c S\nreel/New V\nstories/user.a/1 V1s');
 assert.equal(B.mergeDailyNotes(next,''),next);
 assert.equal(B.mergeDailyNotes(next,'https://www.instagram.com/reel/New/?x=1 V'),next);
 assert.equal(B.mergeDailyNotes(next,next),next);
 assert.equal(B.parseUrls(B.mergeDailyNotes('stories/User.A/1 V','stories/user.a/1 S')).length,1);
 assert.equal(B.mergeDailyNotes('','reel/Ab V7 (kesit özel)\nAçıklama ?kalsın'),'reel/Ab V7');
});
test('tagged Stories and Reel groups receive one automatic empty row per format boundary',()=>{
 const cases=[
  {kind:'Reel',links:['reel/DgpzFhfhKaz V7','reel/DgsfHGZO5WD V','reel/Dgyt84YBNMk','reel/Dg-losjsT5o','reel/DgvbOFhIkoL S']},
  {kind:'Stories',links:['stories/first.story/4017147113884118209 V7','stories/second.story/4017147113884118210 V','stories/third.story/3','stories/fourth.story/4','stories/fifth.story/5 S']}
 ];
 for(const item of cases) {
  const text=[item.links[0],'',...item.links.slice(1,4),'',item.links[4]].join('\n');
  const expected=[item.links[0],'',...item.links.slice(1,4),'',item.links[4]].join('\n')+'\n';
  const spaced=B.spaceNoteGroups(text);
  assert.equal(spaced,expected,item.kind);
  assert.equal(B.spaceNoteGroups(spaced),spaced,item.kind+' idempotence');
  assert.equal(B.noteSeparatorGroups(spaced).map(group=>group.count).join(','),'1,3,1',item.kind+' group counts');
  assert.ok(B.noteSeparatorGroups(spaced).slice(0,2).every(group=>group.blankRow),item.kind+' divider rows');
  assert.deepEqual(B.parseUrls(spaced),B.parseUrls(text),item.kind+' URL preservation');
 }
 assert.equal(B.noteFormatTag('reel/extended V+S'),'v+s');
 assert.equal(B.noteFormatTag('stories/extended SClip'),'sclip');
});

test('format dividers use reserved blank rows while section walls keep their own row',()=>{
 const adjacent=B.spaceNoteGroups('reel/first V\nreel/second S\nreel/third S');
 assert.equal(adjacent,'reel/first V\n\nreel/second S\nreel/third S\n');
 const adjacentGroups=B.noteSeparatorGroups(adjacent);
 assert.equal(adjacentGroups[0].blankRow,true);
 assert.equal(adjacentGroups[0].gap,undefined);
 assert.equal(adjacentGroups[1].gap,undefined);
 const storyTerminal=B.spaceNoteGroups('stories/first.story/4017147113884118209 V\nstories/second.story/4017147113884118210');
 assert.equal(storyTerminal,'stories/first.story/4017147113884118209 V\nstories/second.story/4017147113884118210\n',
  'The final Story link inherits its group tag and needs a real closing divider row');
 assert.deepEqual(B.noteSeparatorGroups(storyTerminal),[{offset:storyTerminal.length,count:2,afterEnd:false,blankRow:true}]);
 const reelTerminal=B.spaceNoteGroups('reel/Abcdef12345 V\nreel/Ghijkl67890 V');
 assert.equal(reelTerminal,'reel/Abcdef12345 V\nreel/Ghijkl67890 V\n');
 assert.deepEqual(B.noteSeparatorGroups(reelTerminal),[{offset:reelTerminal.length,count:2,afterEnd:false,blankRow:true}]);
 const separated=B.noteSeparatorGroups('reel/first V\n\nreel/second S');
 assert.equal(separated[0].blankRow,true);
 const section=B.noteSeparatorGroups(B.spaceNoteGroups('reel/first V\nstories/second S'));
 assert.equal(section[0].wall,true);
 assert.equal(section[0].blankRow,true);
});
test('the final tagged notes group reserves an empty row for its closing divider',()=>{
 const value='stories/end/1 V\nreel/end2 V';
 const spaced=B.spaceNoteGroups(value);
 assert.equal(spaced,value+'\n');
 assert.deepEqual(B.noteSeparatorGroups(spaced),[{offset:spaced.length,count:2,afterEnd:false,blankRow:true}]);
 assert.equal(B.spaceNoteGroups(spaced),spaced);
});
test('visual tag ranges highlight only short A/S/V labels immediately after valid Instagram links',()=>{
 const value=[
  'stories/a/1 V',
  'stories/b/2 A12',
  'reel/Abc SX1',
  'stories/c/3 V+S',
  'reel/Clip SClip',
  'stories/d/4 VS2s',
  'Serbest açıklama A',
  'A stories/e/5'
 ].join('\n');
 const ranges=B.noteVisualTags(value);
 assert.deepEqual(ranges.map(range=>range.text),['V','A12','SX1']);
 assert.deepEqual(ranges.map(range=>value.slice(range.start,range.end)),['V','A12','SX1']);
});
test('tag copy groups include only links under each visible tag and split at the Reel/Stories wall',()=>{
 const value='reel/a V\nreel/b\nreel/c S\nreel/d V\nstories/e V';
 const groups=B.noteTaggedLinkGroups(value,B.noteVisualTags(value));
 assert.deepEqual(groups.map(group=>group.tag),['v','s','v','v']);
 assert.deepEqual(groups.map(group=>group.urls.map(url=>new URL(url).pathname)),[
  ['/reel/a','/reel/b'],['/reel/c'],['/reel/d'],['/stories/e']
 ]);
 assert.deepEqual(groups.map(group=>group.anchors.length),[1,1,1,1]);
});
test('shared Link Notes analysis preserves overlay, copy-group and counter results',()=>{
 const fixtures=[
  'reel/a V\nreel/b\nreel/c S\nreel/d V\nstories/e V',
  'stories/a/1 V\n\nreel/b A12\nreel/c SX1\nstories/d/4 S',
  'Serbest açıklama\nreel/Clip V\nstories/user/123 S\nA stories/not-a-tag/5',
  'https://www.instagram.com/reel/abc/?igsh=x V\nhttps://instagram.com/stories/user/123?utm_source=x S'
 ];
 for(const value of fixtures) {
  const analysis=B.analyzeNotes(value),tags=B.noteVisualTags(value);
  assert.deepEqual(analysis.separatorGroups,B.noteSeparatorGroups(value));
  assert.deepEqual(analysis.visualTags,tags);
  assert.deepEqual(analysis.taggedLinkGroups,B.noteTaggedLinkGroups(value,tags));
  const expectedCount=B.cleanManualNotes(value).split(/\r?\n/).reduce((total,line)=>total+B.parseNoteUrls(line,true).length,0);
  assert.equal(analysis.linkCount,expectedCount);
  assert.strictEqual(B.analyzeNotes(value),analysis,'unchanged editor text reuses its analysis result');
 }
});
test('Link Notes analysis reuses per-line URL parsing for counts across mixed routes',()=>{
 const value=[
  'https://www.instagram.com/reel/first/?utm_source=x https://instagram.com/reel/second/',
  'stories/account/1 V\r\nhttps://instagram.com/p/post-3/?igsh=x',
  'https://instagram.com.evil/reel/not-instagram V'
 ].join('\n');
 const expected=value.split('\n').reduce((total,line)=>total+B.parseNoteUrls(line,true).length,0);
 const analysis=B.analyzeNotes(value);
 assert.equal(analysis.linkCount,expected);
 assert.equal(analysis.previewLinks.length,expected);
});
test('large Link Notes analysis builds preview routes and tags for 2400 links',()=>{
 const reels=Array.from({length:1200},(_,index)=>'reel/large'+String(index).padStart(4,'0')+' V');
 const stories=Array.from({length:1200},(_,index)=>'stories/large.account/'+(index+1)+' S');
 const value=reels.concat(stories).join('\n');
 const started=process.hrtime.bigint();
 const analysis=B.analyzeNotes(value);
 const elapsedMs=Number(process.hrtime.bigint()-started)/1e6;
 assert.equal(analysis.previewLinks.length,2400);
 assert.equal(analysis.visualTags.length,2400);
 assert.equal(analysis.linkCount,2400);
 assert.deepEqual(analysis.taggedLinkGroups.map(group=>group.anchors.length),[1200,1200]);
 assert.deepEqual(analysis.taggedLinkGroups.map(group=>group.urls.length),[1200,1200]);
 for(let index=0;index<analysis.previewLinks.length;index+=113) {
  const link=analysis.previewLinks[index];
  assert.equal(value.slice(link.start,link.end),link.raw,'large preview source offsets remain exact');
 }
 assert.ok(elapsedMs>=0,'analysis duration should be measurable');
});
test('shared Link Notes analysis exposes validated preview routes without a second parsing pass',()=>{
 const value=[
  'stories/alice/123 V',
  'alice.two/456 S',
  'reel/clip_abc A',
  'https://www.instagram.com/p/post_123/?utm_source=share V',
  'https://instagram.com/tv/tv-456/?igsh=share S',
  'https://instagram.com.evil/reel/not-instagram V',
  'example.com/reel/not-instagram S'
 ].join('\n');
 const analysis=B.analyzeNotes(value);
 assert.deepEqual(analysis.previewLinks.map(link=>({raw:link.raw,text:link.text,category:link.category})),[
  {raw:'stories/alice/123',text:'alice/...123',category:'stories'},
  {raw:'alice.two/456',text:'alice.two/...456',category:'stories'},
  {raw:'reel/clip_abc',text:'reel/clip_abc',category:'reels'},
  {raw:'https://www.instagram.com/p/post_123/?utm_source=share',text:'p/post_123',category:'reels'},
  {raw:'https://instagram.com/tv/tv-456/?igsh=share',text:'tv/tv-456',category:'reels'}
 ]);
 for(const link of analysis.previewLinks) {
  assert.equal(value.slice(link.start,link.end),link.raw,'preview source offsets must point to the original route');
  assert.equal(value.indexOf(link.raw),link.start,'preview route offsets must remain ordered and exact');
 }
 const crlf='stories/crlf.user/123 V\r\nreel/crlf_456 S';
 const crlfLinks=B.analyzeNotes(crlf).previewLinks;
 assert.deepEqual(crlfLinks.map(link=>link.text),['crlf.user/...123','reel/crlf_456']);
 for(const link of crlfLinks) assert.equal(crlf.slice(link.start,link.end),link.raw,'CRLF offsets must include both newline characters');
});
test('Link Notes analysis cache invalidates on edits and restores exact results when revisiting prior text',()=>{
 const first='reel/cacheA V\nreel/cacheB V\nstories/cacheC/3 S';
 const second='reel/cacheA S\nstories/cacheD/4 V';
 const firstResult=B.analyzeNotes(first);
 const secondResult=B.analyzeNotes(second);
 assert.notStrictEqual(secondResult,firstResult,'edited note text must not reuse the previous analysis object');
 assert.deepEqual(secondResult.separatorGroups,B.noteSeparatorGroups(second));
 assert.deepEqual(secondResult.visualTags,B.noteVisualTags(second));
 assert.deepEqual(secondResult.taggedLinkGroups,B.noteTaggedLinkGroups(second,secondResult.visualTags));
 assert.equal(secondResult.linkCount,2);
 const revisited=B.analyzeNotes(first);
 assert.notStrictEqual(revisited,firstResult,'the single-entry cache only retains the most recent source');
 assert.deepEqual(revisited,firstResult,'re-analysis after an intervening edit must preserve all derived values');
 assert.strictEqual(B.analyzeNotes(first),revisited,'the current source is reused on consecutive reads');
});
test('daily archive retains every accepted URL form after notes are removed or retagged',()=>{
 const variants=['www.instagram.com/stories/b/2?utm_source=x','instagram.com/stories/b/2?psln=x','stories/b/2?utm_source=x','https://instagram.com/stories/b/2/?igsh=x','(stories/b/2/)','(www.instagram.com/stories/b/2)'];
 for(const url of variants) {
  const previous='stories/a/1 V\n'+url+' S';
  const cleaned=B.cleanNotes(previous);assert.doesNotMatch(cleaned,/utm_source|psln|igsh|www\.instagram/);
  const merged=B.mergeDailyNotes(previous,'stories/a/1 V1s');
  assert.deepEqual(new Set(B.parseUrls(merged)),new Set(B.parseUrls('stories/a/1\nstories/b/2')),url);
  assert.match(merged,/V1s/);assert.match(merged,/ S/);assert.equal(B.mergeDailyNotes(merged,merged),merged);
 }
 const multi='(stories/a/1) V (stories/b/2) S';
 assert.equal(B.parseUrls(B.mergeDailyNotes(multi,'stories/a/1 V1s')).length,2);
});
test('Single Frame saves one JPG and never creates an SClip folder',{skip:!ffmpegAvailable},t=>{
 const f=frameFixture(t);
 const result=f.run(undefined,{mode:'frame'});
 assert.equal(result.status,0,result.stderr);assert.match(result.stdout,/Başarılı JPG: 1 \| Başarısız JPG: 0/);
 assert.ok(fs.existsSync(path.join(f.output,'account-20261029-1530-01.jpg')));assert.equal(fs.existsSync(f.clipOutput),false);f.clean();
});
test('Single Frame honors selected engine and quoted output folder without creating SClip output',()=>{
 const folder='/tmp/Çığ "quoted" $literal';
 for(const engine of ['normal','experimental']) {
  const command=B.build({links:story(1),settings:{...B.defaults,engine,mode:'frame',folder,cookies:'/tmp/cookies file.txt'}}).command;
  assert.ok(command.includes('YTDLP=('+(engine==='normal'?'yt-dlp':B.shellPath('$HOME/yt-dlp-0xvd/bin/yt-dlp'))+')'));
  assert.ok(command.includes('OUT='+B.shellPath(folder+'/Frame')));assert.ok(command.includes('COOKIES=(--cookies '+B.shellPath('/tmp/cookies file.txt')+')'));
  assert.match(command,/-f "bv" --download-sections "\*0-1"/);assert.doesNotMatch(command,/force-keyframes/);execFileSync('bash',['-n'],{input:command});
 }
});
test('Normal PATH and Experimental 0xvd keep independent executable versions',t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'yt-dlp-engine-versions-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const home=path.join(root,'home'),pathBin=path.join(root,'path-bin'),experimental=path.join(home,'yt-dlp-0xvd','bin');
 fs.mkdirSync(pathBin,{recursive:true});fs.mkdirSync(experimental,{recursive:true});
 const script=version=>`#!/usr/bin/env bash\nif [[ "$1" == "--version" ]]; then printf '${version}\n'; exit 0; fi\nexit 9\n`;
 fs.writeFileSync(path.join(pathBin,'yt-dlp'),script('nightly-test'),{mode:0o755});
 fs.writeFileSync(path.join(experimental,'yt-dlp'),script('0xvd-test'),{mode:0o755});
 const env={...process.env,HOME:home,PATH:pathBin+path.delimiter+process.env.PATH};
 assert.equal(execFileSync('yt-dlp',['--version'],{env,encoding:'utf8'}).trim(),'nightly-test');
 assert.equal(execFileSync(path.join(experimental,'yt-dlp'),['--version'],{env,encoding:'utf8'}).trim(),'0xvd-test');
});
test('Clip and Frame rotation metadata preserves JPG dimensions and clip output',{skip:!ffmpegAvailable},t=>{
 const f=frameFixture(t),base=path.join(f.root,'rotation-base.mp4');
 execFileSync('ffmpeg',['-nostdin','-v','error','-f','lavfi','-i','testsrc2=size=96x64:rate=30:duration=1','-c:v','libx264',base]);
 for(const [index,angle] of [90,180,270,-90].entries()) {
  // This test checks orientation, not duplicate detection; isolate every source pair.
  fs.rmSync(f.output,{recursive:true,force:true});
  fs.rmSync(f.clipOutput,{recursive:true,force:true});
  const kind='rotation'+index,source=path.join(f.root,kind+'.mkv');
  execFileSync('ffmpeg',['-nostdin','-v','error','-display_rotation',String(angle),'-i',base,'-c','copy','-f','mp4',source]);
  const result=f.run(undefined,{engine:index%2?'normal':'experimental'},{FRAME_KIND:kind});assert.equal(result.status,0,result.stderr);assert.match(result.stdout,/Başarılı çift: 1/);
  const jpg=path.join(f.output,'account-20261029-1530-01.jpg');
  const meta=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-of','json',jpg],{encoding:'utf8'})).streams[0];
  assert.deepEqual([meta.width,meta.height],angle===180?[96,64]:[64,96]);assert.equal(meta.pix_fmt,'yuvj444p');assert.deepEqual(fs.readFileSync(jpg),f.expected(source,.5));f.clean();
 }
 assert.equal(fs.readFileSync(f.env.FRAME_ENCODINGS,'utf8').trim().split('\n').length,4);
});


test('daily archive excludes prose, arbitrary usernames and unsupported links',()=>{
 const raw='stories/g\nstories/gg\nYT-DLP Command Builder — Metin Seçimi\nDokunma Efekti Düzeltmesi\nSorunun yalnızca Android Ripple animasyonu olmadığı anlaşılıyor.\nYapılacaklar\nexample.com/test\nhttps://instagram.com.evil/reel/NO V\nhttps://example.com/reel/NO S';
 assert.equal(B.mergeDailyNotes('',raw),'stories/g\nstories/gg');
 assert.equal(B.mergeDailyNotes('', 'Video\nSadece\nserbest açıklama'), '');
 assert.match(B.cleanNotes(raw),/Dokunma Efekti Düzeltmesi/);
});
test('daily archive retains format variants and strips inline explanations',()=>{
 const tags=['V','S','VS','V1','V4S','v1s','V1sec','VxYz','s2A','SClip','V+S','VS1aZ'];
 for(const tag of tags){
  assert.equal(B.mergeDailyNotes('', 'https://instagram.com/reel/AB?igsh=x '+tag+' (açıklama)'),'reel/AB '+tag);
  assert.equal(B.mergeDailyNotes('',tag),tag);
  assert.equal(B.parseUrls(tag,true).length,0,tag);
 }
 assert.equal(B.mergeDailyNotes('', 'stories/a/1 Sadece açıklama'),'stories/a/1');
});
test('daily archive re-filters legacy records while preserving links and latest tags',()=>{
 const old='Başlık burada\nstories/a/1 V (eski açıklama)\nSerbest metin\nreel/B S\nDevam metni';
 const clean=B.mergeDailyNotes(old,'stories/a/1 VS2s');
 assert.equal(clean,'reel/B S\nstories/a/1 VS2s');
 assert.equal(B.mergeDailyNotes(clean,clean),clean);
 assert.equal(B.mergeDailyNotes('', '(stories/a/1) V (stories/b/2) S'),'stories/a/1 V\nstories/b/2 S');
});

test('large Link Notes tag groups are processed linearly without changing copy groups',()=>{
 const reels=Array.from({length:1200},(_,index)=>'reel/clip'+String(index).padStart(4,'0')+' V');
 const stories=Array.from({length:1200},(_,index)=>'stories/account/'+(index+1)+' S');
 const value=reels.concat(stories).join('\n');
 const tags=B.noteVisualTags(value);
 const groups=B.noteTaggedLinkGroups(value,tags);
 assert.equal(tags.length,2400);
 assert.deepEqual(groups.map(group=>group.tag),['v','s']);
 assert.deepEqual(groups.map(group=>group.urls.length),[1200,1200]);
 assert.deepEqual(groups.map(group=>group.anchors.length),[1200,1200]);
 assert.equal(groups[0].urls[0],'https://www.instagram.com/reel/clip0000');
 assert.equal(groups[0].urls.at(-1),'https://www.instagram.com/reel/clip1199');
 assert.equal(groups[1].urls[0],'https://www.instagram.com/stories/account/1');
 assert.equal(groups[1].urls.at(-1),'https://www.instagram.com/stories/account/1200');
});

test('large multi-link command input deduplicates canonically without quadratic array scans',()=>{
 const links=Array.from({length:2400},(_,index)=>'https://instagram.com/reel/clip'+String(index).padStart(4,'0')+'/?utm_source=fixture');
 const input=links.concat(links.slice(0,1200).reverse()).join('\n');
 const parsed=B.parseUrls(input);
 assert.equal(parsed.length,2400);
 assert.equal(parsed[0],'https://www.instagram.com/reel/clip0000');
 assert.equal(parsed[1199],'https://www.instagram.com/reel/clip1199');
 assert.equal(parsed[2399],'https://www.instagram.com/reel/clip2399');
});
