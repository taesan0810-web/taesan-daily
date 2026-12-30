const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 page.setDefaultTimeout(6000);
 const fixture=process.env.MEDIA_FIXTURES;
 const stage=require('../data/bilibili-stage-9582384.json').records;
 const archive=fixture?JSON.parse(fs.readFileSync(path.join(fixture,'archive_records.test.json'))):stage;
 const testPicture='assets/weverse/2026/'+fs.readdirSync('assets/weverse/2026')[0];
 const posts=fixture?JSON.parse(fs.readFileSync(path.join(fixture,'entries.test.json'))):['Instagram','成员推 / X','Weverse'].map((platform,i)=>({id:'p'+i,date:'2026-11-01',platform,kind:'帖子',photos:[testPicture,stage[1].cover_path],summary:'这是一条测试',official:'https://example.org/'}));
 let fail=false;
 await page.route('**/*',async route=>{
   const req=route.request(),u=new URL(req.url());
   if(u.hostname==='archive.test'){
     const filename=u.pathname.slice(1);
     if(!fs.existsSync(filename))return route.fulfill({status:404,body:''});
     return route.fulfill({path:path.resolve(filename)});
   }
   const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
   if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
   if(u.pathname.includes('/rest/v1/')){
     assert.equal(req.method(),'GET');
     if(fail)return route.fulfill({status:500,headers});
     if(u.pathname.endsWith('archive_records'))assert.equal(u.searchParams.get('published'),'eq.true');
     return route.fulfill({json:u.pathname.endsWith('entries')?posts:archive,headers});
   }
   if(u.pathname.includes('/object/sign/archive-images/'))return route.fulfill({json:{signedURL:'/object/sign/archive-images/test.jpg'},headers});
   return route.fulfill({headers,path:path.resolve(testPicture)});
 });
 const base='http://archive.test/';
 await page.goto(base+'media.html');
 await page.waitForFunction(()=>!document.getElementById('count').textContent.includes('读取'));
 console.log(await page.locator('#count').innerText());
 assert.equal(await page.locator('#results .card').count(),24);
 assert.equal(await page.locator('#notice').innerText(),'');
 if(fixture)await page.screenshot({path:'first.png'});
 await page.click('#more');assert.equal(await page.locator('#results .card').count(),48);
 await page.fill('#query','count to love');assert((await page.locator('#results .card').count())>0);
 await page.click('[data-tab=shows]');await page.selectOption('#group','WHAT? DOOR!');
 assert.equal(await page.locator('#results .card').count(),5);
 await page.check('#sub');await page.click('#results .card:first-child');
 assert.match(await page.locator('#detail a').first().getAttribute('href'),/bilibili.com\/video/);
 await page.keyboard.press('Escape');await page.click('[data-tab=x]');
 assert.equal(await page.locator('#results .card').count(),posts.filter(r=>r.platform.includes('X')).length);
 await page.click('[data-tab=photos]');await page.selectOption('#group','Instagram');
 console.log('IG',await page.locator('#count').innerText());
 if(fixture)await page.screenshot({path:'wall.png'});
 await page.click('#results .card:first-child');await page.keyboard.press('ArrowRight');
 const dl=page.waitForEvent('download');await page.getByText('保存原图').click();assert.match((await dl).suggestedFilename(),/^TAESAN-/);
 await page.keyboard.press('Escape');
 await page.click('[data-tab=stage]');await page.click('#finder');
 for(const i of [0,5,11]){
   const file=stage[i].cover_path;
   const png=await page.evaluate(async src=>{
     const img=new Image();img.src=src;await img.decode();
     const c=document.createElement('canvas');c.width=c.height=260;
     const w=img.naturalWidth,h=img.naturalHeight,d=Math.min(w,h)*.96;
     c.getContext('2d').drawImage(img,(w-d)/2,(h-d)/2,d,d,0,0,260,260);
     return c.toDataURL('image/jpeg',.73).split(',')[1];
   },file);
   await page.setInputFiles('#file',{name:'crop.jpg',mimeType:'image/jpeg',buffer:Buffer.from(png,'base64')});
   await page.waitForSelector('#matches img');
   assert.equal(await page.locator('#matches img').first().getAttribute('src'),file);
   console.log('matched',file);
 }
 if(fixture){await page.waitForFunction(()=>[...document.querySelectorAll('#matches img')].every(img=>img.naturalWidth>0));await page.screenshot({path:'match.png'});await page.click('#scanAll');await page.waitForFunction(()=>!document.getElementById('extend').disabled,null,{timeout:30000});console.log(await page.locator('#matchStatus').innerText())}
 await page.click('#matches .card:first-child');assert(await page.locator('#detail').isVisible());await page.keyboard.press('Escape');await page.keyboard.press('Escape');
 for(const width of [320,390,768,1440]){
   await page.setViewportSize({width,height:860});
   for(const file of ['index.html','media.html?tab=stage','media.html?tab=shows','work.html']){
     await page.goto(base+file);
     if(file.startsWith('media'))await page.waitForSelector('.card');
     const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth);
     assert(overflow<=1,JSON.stringify({file,width,overflow}));
     if(fixture&&file.includes('stage')&&[390,1440].includes(width))await page.screenshot({path:'stage'+width+'.png'});
   }
 }
 fail=true;await page.goto(base+'media.html?tab=stage');await page.waitForSelector('#notice button');
 assert.equal(await page.locator('#results .card').count(),24);
 assert.deepEqual(errors,[]);console.log('PASS');
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
