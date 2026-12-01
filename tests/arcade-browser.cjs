const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const http=require('node:http');
const {chromium}=require('playwright');

(async()=>{
  const base='http://127.0.0.1:4381/';
  const server=spawn('python3',['-m','http.server','4381','--bind','127.0.0.1'],{stdio:'ignore'});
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
    browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
    const page=await browser.newPage({viewport:{width:1180,height:820}});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto(base);
    await page.getByRole('link',{name:'Play 3D Anatomy Arcade',exact:true}).waitFor();
    await page.getByRole('link',{name:'All Features',exact:true}).click();
    await page.getByRole('heading',{name:'All Features',exact:true}).waitFor();
    for(const name of ['Scanner Simulator','Slice Planner','Artifact Academy','Parameter Lab','Trouble Questions','Backup and restore']){
      await page.locator('#featureDirectory').getByRole('link',{name:new RegExp('^'+name)}).waitFor();
    }
    await page.getByRole('link',{name:'3D Arcade',exact:true}).click();
    await page.locator('#modelGameType').selectOption('find');
    await page.getByRole('button',{name:'Play selected game',exact:true}).click();
    await page.getByRole('heading',{name:/^Find /}).waitFor();
    await page.getByRole('button',{name:'Exit challenge',exact:true}).click();
    const target=base+'anatomy-3d.html?target=FMA258716';
    await page.goto(target);
    await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
    await page.getByRole('heading',{name:'left thalamus',exact:true}).waitFor();
    await page.getByRole('button',{name:'Compare with MRI',exact:true}).click();
    await page.waitForFunction(()=>document.querySelector('#modelMRI').naturalWidth>100);
    await page.getByRole('button',{name:'Isolate selected structure',exact:true}).click();
    await page.locator('#modelNote').fill('Shared thalamus note');
    await page.getByRole('button',{name:'Save note',exact:true}).click();
    assert.equal(await page.evaluate(()=>localStorage.getItem('mri.scan.note.cerebra1.91')),'Shared thalamus note');
    await page.locator('#modelGameType').selectOption('name');
    await page.locator('#modelStart').click();
    await page.getByRole('button',{name:'Show hint',exact:true}).click();
    await page.locator('#modelAnswerText').fill('putamen');
    await page.getByRole('button',{name:'Check name',exact:true}).click();
    await page.getByText(/✕ Incorrect/).waitFor();
    await page.getByRole('button',{name:'Teach me why',exact:true}).click();
    await page.locator('#modelCorrection').waitFor();
    assert.match(await page.locator('#modelCorrection').textContent(),/deep gray structure next to the third ventricle/);
    await page.getByRole('button',{name:'Try again',exact:true}).click();
    await page.locator('#modelAnswerText').fill('LEFT THALAMUS');
    await page.getByRole('button',{name:'Check name',exact:true}).click();
    await page.getByText(/✓ Correct.*assisted/).waitFor();
    await page.goto(base+'anatomy-3d.html?resume=1');
    await page.getByText(/✓ Correct.*assisted/).waitFor();
    await page.getByRole('button',{name:'Exit challenge',exact:true}).click();

    for(const mode of ['find','speed','layer','match']){
      await page.goto(target);
      await page.getByRole('heading',{name:'left thalamus',exact:true}).waitFor();
      await page.getByRole('button',{name:'Isolate selected structure',exact:true}).click();
      await page.locator('#modelGameType').selectOption(mode);
      await page.locator('#modelStart').click();
      await page.getByRole('button',{name:'Show hint',exact:true}).waitFor();
      if(mode==='speed')await page.getByText(/s remaining/).waitFor();
      if(mode==='match')await page.waitForFunction(()=>document.querySelector('#modelMRI').naturalWidth>100);
      for(let i=0;i<3;i++)await page.getByRole('button',{name:'Show hint',exact:true}).click();
      const canvas=page.locator('#modelStage canvas');
      await canvas.scrollIntoViewIfNeeded();
      const box=await canvas.boundingBox();
      await canvas.click({position:{x:box.width/2,y:box.height/2}});
      await page.getByText(/✓ Correct.*assisted/).waitFor();
      await page.getByRole('button',{name:'Exit challenge',exact:true}).click();
    }

    await page.goto(base+'anatomy-3d.html');
    await page.locator('#loadFull').click();
    await page.waitForFunction(()=>document.querySelectorAll('#modelPacks button[id^="model-pack-"][disabled]').length===11,null,{timeout:60000});
    await page.waitForFunction(()=>[...document.querySelectorAll('#modelPacks button[id^="model-pack-"]')].every(button=>button.textContent==='Loaded'),null,{timeout:60000});
    assert.equal(await page.locator('#modelPacks button[id^="model-pack-"][disabled]').count(),11);
    await page.locator('#modelView').selectOption('posterior');
    await page.locator('#modelZoom').fill('4');
    assert.equal(await page.locator('#modelStage canvas').count(),1);
    await page.setViewportSize({width:820,height:1180});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.goto(base+'practice.html?view=trouble');
    await page.getByRole('heading',{name:'left thalamus',exact:true}).waitFor();
    const recorded=await page.evaluate(async()=> (await StudyStore.snapshot()).attempts.filter(a=>a.mode==='anatomy-3d'));
    assert.equal(recorded.length,6);
    assert.equal(recorded.filter(a=>a.correct).length,5);
    await new Promise(resolve=>{server.once('exit',resolve);server.kill();});
    await page.goto(base+'anatomy-3d.html?target=FMA258716');
    await page.getByRole('heading',{name:'left thalamus',exact:true}).waitFor({timeout:60000});
    assert.deepEqual(errors,[]);
    console.log('Chromium verified all 11 offline model packs, five game modes, raycast picking, MRI comparison, notes, resume, and Trouble Questions.');
  }finally{
    await browser?.close();server.kill();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
