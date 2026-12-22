const assert=require('node:assert/strict');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
(async()=>{
 const server=http.createServer((req,res)=>{
  const name=req.url==='/'?'index.html':req.url.slice(1);
  if(!['index.html','engine.js','app.js','styles.css','notes-ui.js'].includes(name)){res.writeHead(404);res.end();return;}
  res.setHeader('Content-Type',name.endsWith('.js')?'application/javascript':name.endsWith('.css')?'text/css':'text/html');
  res.end(fs.readFileSync(path.join(root,name)));
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch();
 try {
  const context=await browser.newContext({viewport:{width:390,height:844},permissions:['clipboard-read','clipboard-write']});
  const page=await context.newPage();
  await page.goto('http://127.0.0.1:'+server.address().port);
  await page.locator('#links').fill('https://www.instagram.com/reel/CHAINONE/');
  await page.locator('#copy').click();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('builder.state')).commandChain?.length===1);
  await page.locator('#modes button[data-value="audio"]').click();
  await page.locator('#links').fill('https://www.instagram.com/reel/CHAINTWO/');
  await page.locator('#copy').click();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('builder.state')).commandChain?.length===2);
  const button=await page.locator('#copy').boundingBox();
  await page.mouse.move(button.x+button.width/2,button.y+button.height/2);
  await page.mouse.down();
  await page.waitForTimeout(3150);
  await page.mouse.up();
  await page.waitForFunction(()=>document.querySelector('#chainDialog').open);
  assert.equal(await page.locator('.chain-record').count(),2);
  assert.equal(await page.locator('#chainCount').textContent(),'2 komut');
  const commands=await page.evaluate(()=>JSON.parse(localStorage.getItem('builder.state')).commandChain.map(x=>x.command));
  await page.locator('#chainCopy').click();
  const clipboard=await page.evaluate(()=>navigator.clipboard.readText());
  assert.equal(clipboard,commands.join(' && '));
  await page.locator('.chain-record').first().click();
  await page.keyboard.press('Backspace');
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('builder.state')).commandChain.length===1);
  assert.equal(await page.locator('.chain-record').count(),1);
  const historyCount=await page.evaluate(()=>JSON.parse(localStorage.getItem('builder.state')).history.length);
  await page.locator('#chainClear').click();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('builder.state')).commandChain.length===0);
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('builder.state')).history.length),historyCount);
  const state=await page.evaluate(()=>JSON.parse(localStorage.getItem('builder.state')));
  state.commandChain=[{id:'expired',createdAt:Date.now()-3600001,command:'echo expired',summary:'yt-dlp · Audio'}];
  await page.evaluate(value=>{
   localStorage.setItem('builder.state',JSON.stringify(value));
   localStorage.setItem('builder.state.backup',JSON.stringify(value));
  },state);
  await page.reload();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('builder.state')).commandChain.length===0);
  console.log('Command Chain browser tests passed.');
 } finally {
  await browser.close();
  server.close();
 }
})().catch(error=>{console.error(error);process.exitCode=1;});
