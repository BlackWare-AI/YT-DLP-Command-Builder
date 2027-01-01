package com.blackware.ytdlpcommandbuilder;

import android.app.Activity;
import android.content.Intent;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentValues;
import android.content.IntentFilter;
import android.app.Instrumentation;
import android.net.Uri;
import android.provider.MediaStore;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import android.os.SystemClock;
import android.test.InstrumentationTestCase;
import android.webkit.WebView;
import android.webkit.WebChromeClient;
import android.webkit.ConsoleMessage;
import android.view.ViewGroup;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

/** Platform-only smoke test: launches APK, exercises packaged JS and native bridge. */
public final class AppSmokeTest extends InstrumentationTestCase {
    private Activity activity;
    private WebView web;
    private final StringBuilder webConsole = new StringBuilder();
    private String js(String script) throws Exception {
        CountDownLatch latch = new CountDownLatch(1);
        AtomicReference<String> result = new AtomicReference<>();
        getInstrumentation().runOnMainSync(() -> web.evaluateJavascript(script, value -> {
            result.set(value); latch.countDown();
        }));
        assertTrue("JavaScript callback timeout", latch.await(10,TimeUnit.SECONDS));
        return result.get();
    }
    private void await(String expression) throws Exception {
        long deadline=SystemClock.uptimeMillis()+30000;
        do { if ("true".equals(js(expression))) return; SystemClock.sleep(100); }
        while (SystemClock.uptimeMillis()<deadline);
        String diagnostic=js("JSON.stringify({ready:document.readyState,notesUI:typeof NotesUI,state:typeof state,count:document.getElementById('count')&&document.getElementById('count').textContent,cuts:document.querySelectorAll('#cuts .cut').length,error:document.getElementById('error')&&document.getElementById('error').textContent,activeNotesTab:typeof state==='object'&&state.activeNotesTab,notesStories:typeof state==='object'&&state.notesStories,notesReels:typeof state==='object'&&state.notesReels,notesValue:document.getElementById('notes')&&document.getElementById('notes').value,notesStatus:document.getElementById('notesStatus')&&document.getElementById('notesStatus').textContent})");
        fail("Condition not met: "+expression+"; UI state: "+diagnostic+"; WebView console: "+webConsole.toString());
    }
    private void runShellCommand(String command) throws Exception {
        android.os.ParcelFileDescriptor descriptor=getInstrumentation().getUiAutomation().executeShellCommand(command);
        if(descriptor==null) return;
        try (InputStream output=new android.os.ParcelFileDescriptor.AutoCloseInputStream(descriptor)) {
            byte[] buffer=new byte[1024];
            while(output.read(buffer)!=-1) { /* Drain output and wait for command completion. */ }
        }
    }
    private void awaitClipboardWindowFocus() throws Exception {
        // API 35 emulator sessions can leave the display/keyguard inactive after
        // finishing and relaunching the test activity. Wake, unlock, and explicitly
        // bring the app back to the foreground before checking clipboard eligibility.
        getInstrumentation().runOnMainSync(() -> {
            if(activity!=null) {
                activity.setShowWhenLocked(true);
                activity.setTurnScreenOn(true);
                if(activity.getWindow()!=null) {
                    activity.getWindow().addFlags(
                        android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON |
                        android.view.WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON |
                        android.view.WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED);
                    activity.getWindow().getDecorView().setFocusableInTouchMode(true);
                    activity.getWindow().getDecorView().requestFocus();
                }
            }
        });
        runShellCommand("input keyevent KEYCODE_WAKEUP");
        runShellCommand("wm dismiss-keyguard");
        runShellCommand("am start -W -n com.blackware.ytdlpcommandbuilder/.MainActivity");
        getInstrumentation().waitForIdleSync();
        long deadline=SystemClock.uptimeMillis()+20000;
        AtomicReference<String> windowState=new AtomicReference<>("");
        do {
            AtomicReference<Boolean> focused=new AtomicReference<>(false);
            getInstrumentation().runOnMainSync(() -> {
                if(activity!=null && activity.getWindow()!=null) {
                    android.view.View decor=activity.getWindow().getDecorView();
                    decor.setFocusableInTouchMode(true);
                    decor.requestFocus();
                    windowState.set("shown="+decor.isShown()+",windowVisibility="+decor.getWindowVisibility()+
                        ",decorFocus="+decor.hasWindowFocus()+",activityFocus="+activity.hasWindowFocus());
                }
                focused.set(activity!=null && activity.hasWindowFocus());
            });
            if(focused.get()) return;
            SystemClock.sleep(100);
        } while(SystemClock.uptimeMillis()<deadline);
        fail("Clipboard test requires the relaunched activity to own window focus after wake/unlock/foreground; "+windowState.get());
    }
    private void finishAndWaitForDestroy() throws Exception {
        Activity previous=activity;
        getInstrumentation().runOnMainSync(previous::finish);
        AtomicReference<Boolean> destroyed=new AtomicReference<>(false);
        long deadline=SystemClock.uptimeMillis()+10000;
        do {
            getInstrumentation().runOnMainSync(() -> destroyed.set(previous.isDestroyed()));
            if (destroyed.get()) break;
            SystemClock.sleep(50);
        } while(SystemClock.uptimeMillis()<deadline);
        assertTrue("Previous activity must be destroyed before relaunching",destroyed.get());
        getInstrumentation().waitForIdleSync();
    }
    private void launch() {
        Intent intent=new Intent(getInstrumentation().getTargetContext(),MainActivity.class);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        activity=getInstrumentation().startActivitySync(intent);
        getInstrumentation().runOnMainSync(() -> {
            ViewGroup content=activity.findViewById(android.R.id.content);
            web=(WebView)((ViewGroup)content.getChildAt(0)).getChildAt(0);
            web.setWebChromeClient(new WebChromeClient() {
                @Override public boolean onConsoleMessage(ConsoleMessage message) {
                    webConsole.append(message.messageLevel()).append(": ")
                        .append(message.message()).append(" @ ")
                        .append(message.sourceId()).append(":")
                        .append(message.lineNumber()).append('\\n');
                    return true;
                }
            });
        });
    }
    private void verifyExport(boolean backup) throws Exception {
        String mime=backup ? "application/json" : "text/plain";
        ContentValues values = new ContentValues();
        values.put(MediaStore.Downloads.DISPLAY_NAME, "builder-smoke-"+System.nanoTime()+(backup ? ".json" : ".txt"));
        values.put(MediaStore.Downloads.MIME_TYPE, mime);
        Uri destination = getInstrumentation().getTargetContext().getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI,values);
        assertNotNull(destination);
        IntentFilter filter = new IntentFilter(Intent.ACTION_CREATE_DOCUMENT);
        filter.addCategory(Intent.CATEGORY_OPENABLE); filter.addDataType(mime);
        Instrumentation.ActivityMonitor monitor = getInstrumentation().addMonitor(filter,
            new Instrumentation.ActivityResult(Activity.RESULT_OK,new Intent().setData(destination)),true);
        try {
            js("document.getElementById('"+(backup ? "exportSettings" : "export")+"').click();true");
            long deadline=SystemClock.uptimeMillis()+10000; String text="";
            do {
                try (InputStream in=getInstrumentation().getTargetContext().getContentResolver().openInputStream(destination);
                     ByteArrayOutputStream bytes=new ByteArrayOutputStream()) {
                    byte[] buffer=new byte[8192]; int length;
                    while ((length=in.read(buffer))!=-1) bytes.write(buffer,0,length);
                    text=bytes.toString("UTF-8");
                } catch (java.io.FileNotFoundException pendingWrite) {
                    // Android 10 creates the backing file when the async writer opens it.
                    // Keep polling; the final assertion still requires complete TXT data.
                }
                if (backup) {
                    try { new org.json.JSONObject(text).getJSONObject("state"); break; }
                    catch (org.json.JSONException pendingWrite) { /* Wait for complete JSON. */ }
                } else if (text.contains("--download-sections")) break;
                SystemClock.sleep(100);
            } while (SystemClock.uptimeMillis()<deadline);
            assertTrue("System create-document intent was requested",monitor.getHits()>0);
            if (backup) {
                org.json.JSONObject exported=new org.json.JSONObject(text).getJSONObject("state");
                org.json.JSONObject saved=new org.json.JSONObject((String)new org.json.JSONTokener(js("Android.getState()")).nextValue());
                for (String key : new String[]{"settings","selection","cuts","links","history","schema","notes","newLink"})
                    assertEquals("Backup must preserve "+key,saved.get(key).toString(),exported.get(key).toString());
            } else assertTrue("Native TXT output must contain complete commands",text.contains("--download-sections") && text.contains("user.name"));
        } finally {
            getInstrumentation().removeMonitor(monitor);
            getInstrumentation().getTargetContext().getContentResolver().delete(destination,null,null);
        }
    }
    public void testNotesDailyArchiveAndDividers() throws Exception {
        launch();
        try {
            await("document.readyState==='complete' && typeof NotesUI==='object'");
            js("state.notesDailyHistory=[];state.notes='';document.getElementById('notesBtn').click();document.getElementById('notes').value='reel/Archive S\\nstories/archive.user/1 V';document.getElementById('notes').dispatchEvent(new Event('input'));document.getElementById('notesClose').click();true");
            assertEquals("true",js("state.notesDailyHistory.length===1 && state.notesDailyHistory[0].notes.includes('archive.user/1 V') && state.notesDailyHistory[0].notes.includes('reel/Archive S')"));
            js("document.getElementById('notesBtn').click();document.getElementById('notes').value='stories/archive.user/1 V7';document.getElementById('notes').dispatchEvent(new Event('input'));document.getElementById('notesClose').click();true");
            assertEquals("true",js("state.notesDailyHistory.length===1 && state.notesDailyHistory[0].notes.includes('archive.user/1 V7') && state.notesDailyHistory[0].notes.includes('reel/Archive S') && state.notesDailyHistory[0].notes.split('archive.user/1').length===2"));
            js("document.getElementById('notesBtn').click();true");
            await("document.getElementById('notesDialog').open && document.getElementById('notes').clientWidth>0");
            js("document.getElementById('notes').value='reel/Archive S\\nstories/archive.user/1 V';document.getElementById('notes').dispatchEvent(new Event('input'));document.getElementById('notes').dispatchEvent(new Event('blur'));true");
            assertEquals("Two parsed tagged note dividers", "true", js("Builder.noteSeparatorGroups(document.getElementById('notes').value).length===2"));
            js("notesView.refreshNow();true");
            await("document.querySelectorAll('.notes-group-divider').length===2");
            assertEquals("No literal divider text", "true", js("!document.getElementById('notes').value.includes('- -')"));
            assertEquals("Divider decoration remains hidden from accessibility tree", "true", js("Array.from(document.querySelectorAll('.notes-group-divider')).every(el=>el.getAttribute('aria-hidden')==='true')"));
            assertEquals("One tagged link count", "true", js("Array.from(document.querySelectorAll('.notes-group-count')).map(el=>el.textContent).join(',')==='1'"));
            assertEquals("One Reel/Stories section wall", "true", js("document.querySelectorAll('.notes-section-wall').length===1"));
            assertEquals("Section wall has no count badge", "true", js("document.querySelectorAll('.notes-section-wall .notes-group-count').length===0"));
            assertEquals("Section wall line height", "true", js("getComputedStyle(document.querySelector('.notes-section-wall'),'::before').height==='2px'"));
            assertEquals("Section wall adds no extra row", "true", js("document.querySelectorAll('.notes-section-wall-row').length===0"));
            assertEquals("Section wall has no animation", "true", js("getComputedStyle(document.querySelector('.notes-section-wall')).animationName==='none'"));
            assertEquals("true",js("document.getElementById('notesHelp').hidden && document.getElementById('notesInfo').getAttribute('aria-expanded')==='false'"));
            js("document.getElementById('notesInfo').click();true");
            assertEquals("true",js("!document.getElementById('notesHelp').hidden && document.getElementById('notesInfo').getAttribute('aria-expanded')==='true'"));
            js("document.getElementById('notesInfo').click();true");
            assertEquals("true",js("document.getElementById('notesHelp').hidden && document.getElementById('notesInfo').getAttribute('aria-expanded')==='false'"));
            assertEquals("true",js("window.prepareExit() && JSON.parse(Android.getState()).notesDailyHistory.length===1"));
        } finally { getInstrumentation().runOnMainSync(() -> activity.finish()); }
    }
    public void testSavedDraftSurvivesProcessDeath() throws Exception {
        android.os.Bundle args=((android.test.InstrumentationTestRunner)getInstrumentation()).getArguments();
        boolean verify="verify".equals(args.getString("phase"));
        launch();
        try {
            await("document.readyState==='complete' && typeof window.handleBack==='function'");
            if (!verify) {
                js("document.getElementById('links').value='https://instagram.com/stories/process.user';document.getElementById('links').dispatchEvent(new Event('input'));document.getElementById('notesBtn').click();document.getElementById('notes').value='process notes V+S';document.getElementById('notes').dispatchEvent(new Event('input'));document.getElementById('notesClose').click();document.getElementById('newLink').value='pending link';document.getElementById('newLink').dispatchEvent(new Event('input'));document.getElementById('itemAfter').value='3';document.getElementById('itemAfter').dispatchEvent(new Event('input'));document.getElementById('fullVideo').click();document.getElementById('addCut').click();true");
            }
            assertEquals("true",js("document.getElementById('links').value==='https://instagram.com/stories/process.user' && JSON.parse(Android.getState()).links==='https://instagram.com/stories/process.user' && document.getElementById('itemAfter').value==='3' && JSON.parse(Android.getState()).selection.after==='3' && JSON.parse(Android.getState()).cuts.length===1 && document.getElementById('notes').value==='process notes V+S' && document.getElementById('newLink').value==='pending link'"));
        } finally { getInstrumentation().runOnMainSync(() -> activity.finish()); }
    }
    public void testOfflineLaunchCommandsPersistenceAndHistory() throws Exception {
        getInstrumentation().getTargetContext().getSharedPreferences("builder",0).edit().clear().commit();
        for (String name : new String[]{"builder-state.json","builder-state-backup.json","builder-draft.json","builder-draft-backup.json"})
            for (String suffix : new String[]{"",".new",".bak"}) new java.io.File(getInstrumentation().getTargetContext().getFilesDir(),name+suffix).delete();
        launch();
        assertTrue("Launcher icon must be packaged",getInstrumentation().getTargetContext().getApplicationInfo().icon!=0);
        AtomicReference<boolean[]> webSettings = new AtomicReference<>();
        getInstrumentation().runOnMainSync(() -> webSettings.set(new boolean[] {
            web.isVerticalScrollBarEnabled(),
            web.isHorizontalScrollBarEnabled(),
            web.getSettings().supportZoom(),
            web.getSettings().getBuiltInZoomControls(),
            web.getSettings().getDisplayZoomControls()
        }));
        boolean[] settings = webSettings.get();
        assertNotNull("WebView settings must be read on the UI thread", settings);
        assertFalse("Vertical scroll indicator is hidden", settings[0]);
        assertFalse("Horizontal scroll indicator is hidden", settings[1]);
        assertFalse("WebView zoom support is disabled", settings[2]);
        assertFalse("Built-in WebView zoom controls are disabled", settings[3]);
        assertFalse("WebView zoom controls are hidden", settings[4]);
        try {
            await("document.readyState==='complete' && typeof window.handleBack==='function'");
            js("document.getElementById('links').value='https://instagram.com/stories/user.name/123?utm_source=ahttps://instagram.com/reel/abc/';document.getElementById('links').dispatchEvent(new Event('input'));document.querySelector('#engines [data-value=normal]').click();document.getElementById('addCut').click();document.getElementById('addCut').click();true");
            await("document.getElementById('count').textContent==='2 bağlantı' && document.querySelectorAll('#cuts .cut').length===2 && !document.getElementById('copy').disabled");
            finishAndWaitForDestroy();
            launch();
            await("document.readyState==='complete' && document.getElementById('count').textContent==='2 bağlantı'");
            // Android clipboard reads require foreground window focus, not just page readiness.
            awaitClipboardWindowFocus();
            // The paste button reads the actual Android clipboard on user action.
            getInstrumentation().runOnMainSync(() -> {
                ClipboardManager cm=(ClipboardManager)activity.getSystemService(Activity.CLIPBOARD_SERVICE);
                cm.setPrimaryClip(ClipData.newPlainText("links","https://example.org/v https://instagram.com/stories/user.name/123 https://instagram.com/p/pasted/"));
            });
            js("document.getElementById('paste').click();true");
            await("document.getElementById('count').textContent==='3 bağlantı'");
            js("document.getElementById('paste').click();true");
            await("document.getElementById('count').textContent==='3 bağlantı'");
            js("document.getElementById('commandDetails').open=true;true");
            js("document.getElementById('itemOnly').value='2';document.getElementById('itemOnly').dispatchEvent(new Event('input'));true");
            await("document.getElementById('output').textContent.includes('--playlist-items \"2\"')");
            js("document.getElementById('notesBtn').click();document.getElementById('notesTabStories').click();document.getElementById('notes').value='https://instagram.com/stories/stock.user/1 - SClip, sonra V+S';document.getElementById('notes').dispatchEvent(new Event('input'));document.getElementById('notesClose').click();true");
            await("JSON.parse(Android.getState()).activeNotesTab==='stories'");
            getInstrumentation().runOnMainSync(() -> {
                ClipboardManager cm=(ClipboardManager)activity.getSystemService(Activity.CLIPBOARD_SERVICE);
                cm.setPrimaryClip(ClipData.newPlainText("notes","https://www.instagram.com/hilaalats?psln=abc== V4S"));
            });
            js("document.getElementById('notesBtn').click();document.getElementById('notesTabStories').click();document.getElementById('notes').setSelectionRange(0,0);document.getElementById('notesPaste').click();true");
            await("JSON.parse(Android.getState()).notesStories.includes('hilaalats V4S') && JSON.parse(Android.getState()).notesStories.includes('stock.user') && !JSON.parse(Android.getState()).notesStories.includes('psln')");
            js("document.getElementById('notesClose').click();true");
            js("document.getElementById('copy').click();true");
            await("JSON.parse(Android.getState()).history.length===1 && JSON.parse(Android.getState()).links==='' && document.getElementById('links').value==='' && JSON.parse(Android.getState()).cuts.length===0 && document.querySelectorAll('#cuts .cut').length===0 && document.getElementById('itemOnly').value==='' && JSON.parse(Android.getState()).selection.only==='' && JSON.parse(Android.getState()).notes.includes('stock.user')");
            AtomicReference<String> clipboard = new AtomicReference<>();
            getInstrumentation().runOnMainSync(() -> {
                ClipboardManager cm = (ClipboardManager) activity.getSystemService(Activity.CLIPBOARD_SERVICE);
                clipboard.set(cm.getPrimaryClip().getItemAt(0).getText().toString());
            });
            assertTrue("Native clipboard must contain complete commands", clipboard.get().contains("--download-sections") && clipboard.get().contains("user.name"));
            assertEquals("Only one yt-dlp command",2,clipboard.get().split("--no-playlist",-1).length);
            assertTrue("Video output subdirectory",clipboard.get().contains("/Video"));
            js("document.getElementById('copy').click();true");
            await("JSON.parse(Android.getState()).history.length===1");
            js("document.getElementById('historyBtn').click();true");
            await("!document.getElementById('historyPanel').hidden && document.querySelectorAll('.history-item').length===1");
            verifyExport(false);
            verifyExport(true);
            assertEquals("true",js("window.handleBack()"));
            assertEquals("false",js("!document.getElementById('historyPanel').hidden"));
            js("document.getElementById('links').value='https://instagram.com/stories/persist.user/1https://instagram.com/reel/restored/';document.getElementById('links').dispatchEvent(new Event('input'));true");
            finishAndWaitForDestroy();
            launch();
            await("typeof Builder==='object' && document.getElementById('count').textContent==='2 bağlantı'");
            assertEquals("true",js("document.querySelector('#engines [data-value=normal]').getAttribute('aria-pressed')==='true' && document.querySelectorAll('#cuts .cut').length===0 && JSON.parse(Android.getState()).history.length===1"));
            getInstrumentation().runOnMainSync(() -> activity.onBackPressed());
            SystemClock.sleep(350); assertFalse("First back must not exit",activity.isFinishing());
            SystemClock.sleep(2100);
            getInstrumentation().runOnMainSync(() -> activity.onBackPressed());
            SystemClock.sleep(350); assertFalse("Expired first back must not exit",activity.isFinishing());
            getInstrumentation().runOnMainSync(() -> activity.onBackPressed());
            long deadline=SystemClock.uptimeMillis()+5000;
            while(!activity.isFinishing() && SystemClock.uptimeMillis()<deadline) SystemClock.sleep(100);
            assertTrue("Two consecutive back presses exit",activity.isFinishing());
        } finally { getInstrumentation().runOnMainSync(() -> activity.finish()); }
    }
    public void testBackupRequestCodeAndGeneratedVersionAsset() throws Exception {
        assertFalse("Backup import and installer permission request codes must be distinct",
            MainActivity.IMPORT_BACKUP == UpdateController.INSTALL_PERMISSION);
        launch();
        try {
            await("typeof window.APP_VERSION==='string' && window.APP_VERSION.length>0");
            assertEquals(BuildConfig.VERSION_NAME,
                (String)new org.json.JSONTokener(js("window.APP_VERSION")).nextValue());
            getInstrumentation().runOnMainSync(() -> {
                try {
                    java.lang.reflect.Method dispatch = MainActivity.class.getDeclaredMethod(
                        "onActivityResult", int.class, int.class, Intent.class);
                    dispatch.setAccessible(true);
                    dispatch.invoke(activity, MainActivity.IMPORT_BACKUP, Activity.RESULT_CANCELED, null);
                } catch (Exception failure) {
                    throw new AssertionError(failure);
                }
            });
            assertFalse("Cancelling backup selection must not finish the activity", activity.isFinishing());
        } finally {
            getInstrumentation().runOnMainSync(() -> activity.finish());
        }
    }
    public void testFixedEdition() throws Exception {
        launch();
        try {
            boolean english=BuildConfig.ENGLISH_EDITION;
            await("document.readyState==='complete' && typeof Builder==='object'");
            assertEquals(english ? "\"en\"" : "\"tr\"",js("document.documentElement.lang"));
            assertEquals("true",js("document.getElementById('languageBtn')===null"));
            assertEquals(english ? "English" : "Türkçe",UiText.get(activity,"Türkçe","English"));
            assertEquals(english ? "com.blackware.ytdlpcommandbuilder.en" : "com.blackware.ytdlpcommandbuilder",activity.getPackageName());
            String name="YT-DLP-Command-Builder-v1.1.3"+(english ? "-EN.apk" : ".apk");
            org.json.JSONObject asset=new org.json.JSONObject().put("name",name).put("browser_download_url","https://github.com/BlackWare-AI/YT-DLP-Command-Builder/releases/download/v1.1.3/"+name).put("digest","sha256:"+"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa").put("size",100);
            org.json.JSONObject release=new org.json.JSONObject().put("tag_name","v1.1.3").put("assets",new org.json.JSONArray().put(asset));
            assertNotNull(UpdateController.parse(release));
            asset.put("name",english ? "YT-DLP-Command-Builder-v1.1.3.apk" : "YT-DLP-Command-Builder-v1.1.3-EN.apk");
            assertNull(UpdateController.parse(release));
        } finally {getInstrumentation().runOnMainSync(() -> activity.finish());}
    }
}
