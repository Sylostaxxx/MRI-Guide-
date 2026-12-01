const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const http=require('node:http');
const {chromium}=require('playwright');
require('../regional-mri.js');
require('../atlas-coverage.js');

(async()=>{
  const base='http://127.0.0.1:4382/';
  const server=spawn('python3',['-m','http.server','4382','--bind','127.0.0.1'],{stdio:'ignore'});
  let browser;
  try{
    for(let tries=0;;tries++){
      const ready=await new Promise(resolve=>{
        http.get(base,response=>{response.resume();response.on('end',()=>resolve(response.statusCode===200));}).on('error',()=>resolve(false));
      });
      if(ready)break;
      if(tries===80)throw Error('Static test server did not start');
      await new Promise(resolve=>setTimeout(resolve,100));
    }
    browser=await chromium.launch();
    const page=await browser.newPage({viewport:{width:820,height:1180}});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(base);
    await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
    assert.equal(await page.locator('#atlasCoverageList li').count(),49);
    const check=async(pack,key,download)=>{
      await page.goto(base+'brain-atlas.html?region='+key);
      await page.getByRole('heading',{name:pack.title,exact:true}).waitFor();
      if(download)await page.getByRole('button',{name:'Download and open MRI',exact:true}).click();
      await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('MRI saved for offline use.'),null,{timeout:60000});
      assert.equal(await page.locator('#views canvas:visible').count(),3,key);
      assert.match(await page.locator('#views h2').first().textContent(),/acquired stack/,key);
      const slider=page.locator('#views [type=range]').first(),canvas=page.locator('#views canvas').first();
      const previous=await canvas.evaluate(node=>node.toDataURL());
      const current=Number(await slider.inputValue());
      await slider.fill(String(Math.max(0,current-1)));
      assert.notEqual(await canvas.evaluate(node=>node.toDataURL()),previous,key);
      assert.equal(await page.locator('#layerDrawer').isVisible(),false,key);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),key);
    };
    for(const [key,pack] of Object.entries(RegionalMRI)) await check(pack,key,true);
    await new Promise(resolve=>{server.once('exit',resolve);server.kill();});
    for(const [key,pack] of Object.entries(RegionalMRI)) await check(pack,key,false);
    assert.deepEqual(errors,[]);
    console.log('Chromium downloaded, scrolled and reopened all 15 regional MRI volumes offline.');
  }finally{await browser?.close();server.kill();}
})().catch(error=>{console.error(error);process.exitCode=1;});
