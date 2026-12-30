'use strict';
(() => {
const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>{const n=document.createElement(tag); if(text!=null)n.textContent=text;if(cls)n.className=cls;return n};
const button=(text,fn,cls)=>{const b=el('button',text,cls);b.type='button';b.onclick=fn;return b};
const BASE='https://shwilnzlpychjoasvqtg.supabase.co';
const key=window.TAESAN_SUPABASE_PUBLISHABLE_KEY;
const client=key&&window.supabase?.createClient(BASE,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
const kinds={all:'全部',shows:'综艺合集',stage:'舞台',shorts:'短视频',x:'X 动态',photos:'照片墙',posts:'全部图文'};
const params=new URLSearchParams(location.search);
let tab=Object.hasOwn(kinds,params.get('tab'))?params.get('tab'):'all';
let shown=[],records=[],limit=24,oldest=false,problems=[],pending=true;
const uniq=xs=>[...new Set(xs.filter(Boolean))];
function safe(s){
  if(typeof s!=='string'||!s)return '';
  if(/^assets\/[a-zA-Z0-9_./-]+$/.test(s)&&!s.includes('..'))return s;
  try{const url=new URL(s);return url.protocol==='https:'?url.href.replace('https://taesan0810-web.github.io/taesan-daily/assets/','assets/'):''}catch{return ''}
}
const onBili=url=>/^https:\/\/(?:[\w-]+\.)*(?:bilibili\.com|b23\.tv)\//i.test(url);
const compact=s=>String(s).normalize('NFKC').toLowerCase().replace(/[\s\p{P}]/gu,'');
const selectedPlatform=params.get('group');
const showTypes=['团综','综艺','花絮','直播'];
const cachedShorts=new Set(["5252528205203295","5253268071781992","5265438638345445","5267763557306019","5285173744894342","5288087796320855","5290595263186633","5297027190888723","5300741075112779","5306871865152277","5307490695906692","5309836160141954","5310163485463606","5314127226735401","5314155176269012","5314180095938492","5316945591145172","5319157487765366","5323890587074923","5327235143696998","5330079329555041","5333305349376055","5338082062107437","5338765679921598","5344197477664771","5344857706990538","5345616474408071","5346271105649759","5347466530784578","5357923790487814","5361665426065590","5362226074490318","5364560794225568","5364868706469639","5366348437783756","5367435926704596","5368175367553489"]);
async function getJSON(url,headers){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
 try{
   const r=await fetch(url,{headers,signal:controller.signal});
   if(!r.ok)throw Error('读取失败');
   return await r.json();
 }finally{clearTimeout(timer)}
}
async function rows(table,query){
 const list=[];
 for(let offset=0;;offset+=300){
   const page=await getJSON(BASE+'/rest/v1/'+table+'?'+query+'&order=id.asc&limit=300&offset='+offset,{apikey:key});
   list.push(...page);
   if(page.length<300)return list;
 }
}
function daily(r){
 const group=r.platform.startsWith('Weverse')?'Weverse':r.platform==='Instagram'?'Instagram':'X';
 const photos=uniq((r.photos?.length?r.photos:[r.photo]).map(safe));
 const summary=(r.summary||'').trim();
 const translations={'Good bye Chi-Town ✨🙏 ✨':'再见啦，芝加哥 ✨🙏 ✨','With My New Bass💖':'和我的新贝斯一起 💖','SEOUL KNOCK ON..':'首尔 KNOCK ON..','thank u北美':'谢谢你，北美'};
 const text=translations[summary]?translations[summary]+'\n\n'+summary:/^https?:\/\/\S+$/.test(summary)?'':summary;
 return {id:r.id,section:'posts',group,date:r.date,title:text.split('\n')[0]||r.title||group,extra:r.title,
  text,photos,videos:uniq((r.videos||[]).map(safe)),source:safe(r.official),weibo:safe(r.weibo),category:r.kind};
}
function archive(r){
 const isShow=showTypes.includes(r.category),section=isShow?'shows':r.kind;
 const source=safe(r.source_url),shortId=source.split('/').pop();
 let cover=safe(r.cover_url);
 if(!cover&&section==='shorts'&&cachedShorts.has(shortId))cover='assets/shorts/weibo/'+shortId+'.jpg';
 const photo=cover||safe(r.image_urls?.[0]);
 const stored=r.cover_url?.startsWith('storage:')?r.cover_url.slice(8):r.images?.[0];
 return {id:r.id,section,date:r.public_date||'',title:r.title,category:r.category,
   group:isShow?r.event_name||r.category:r.category,source,sourceName:r.source,
   extra:[r.event_name,r.collaborators,...(r.tags||[])].join(' '),text:r.content_zh||'',
   sub:(r.tags||[]).some(t=>['中字','中文字幕','CC中字','内嵌中字'].includes(t))||/【[^】]*中字/.test(r.title),
   photos:photo?[photo]:stored?['storage:'+stored]:[],videos:[]};
}
function show([group,title,date,id,category]){
 return {id,title,group,date,category,sub:true,section:'shows',photos:[],videos:[],
 source:'https://www.bilibili.com/video/'+id+'/',text:'',extra:'BOYNEXTDOOR BND 中字'};
}
async function load(){
 const jobs=[
   rows('archive_records','select=id,kind,title,category,public_date,source,source_url,cover_url,images,image_urls,event_name,collaborators,content_zh,tags&published=eq.true&kind=in.(stage,shorts)').then(a=>a.map(archive)),
   rows('entries','select=id,date,platform,kind,title,summary,photos,photo,videos,official,weibo').then(a=>a.filter(r=>['Weverse','Weverse Post','X','成员推 / X','Instagram'].includes(r.platform)&&!/DM|回复|reply|直播|live/i.test(r.kind||'')).map(daily)),
   getJSON('data/media-shows.json').then(a=>a.map(show))
 ];
 const data=[[],[],[]];
 await Promise.all(jobs.map(async(job,i)=>{
   try{data[i]=await job}catch{
     problems.push(['舞台和短视频','社交图文','综艺目录'][i]);
     if(i===0)try{data[0]=(await getJSON('data/bilibili-stage-9582384.json')).records.filter(r=>r.published).map(archive)}catch{}
   }
   const urls=new Set(data[0].map(r=>r.source));
   records=[...data[0],...data[1],...data[2].filter(r=>!urls.has(r.source))];
   for(const r of records)r.words=compact([r.title,r.text,r.group,r.category,r.date,r.extra,r.source,onBili(r.source)?'B站 bilibili':'',r.group==='Instagram'?'IG INS':'',r.group==='Weverse'?'WVS':'',r.sub?'中字':''].join(' '));
   filters();render();
 }));
 pending=false;
 if(selectedPlatform&&params.get('tab')===tab&&[...$('group').options].some(o=>o.value===selectedPlatform))$('group').value=selectedPlatform;
 render();
 if(params.has('item')){
   const r=records.find(x=>String(x.id)===params.get('item'));
   if(r)openRecord(r,Number(params.get('photo'))||0);
 }
}
function inTab(r){
 if(tab==='photos')return r.section==='posts'&&r.photos.length;
 if(tab==='x')return r.section==='posts'&&r.group==='X';
 return tab==='all'||tab===r.section;
}
function options(id,label,arr){
 const input=$(id),value=input.value;
 input.replaceChildren(new Option(label,''));
 for(const s of arr)input.add(new Option(s,s));
 if(arr.includes(value))input.value=value;
}
function filters(){
 const a=records.filter(inTab);
 options('group',tab==='shows'?'全部节目':tab==='photos'||tab==='posts'?'全部平台':'全部分类',uniq(a.map(r=>r.group)).sort((a,b)=>a.localeCompare(b,'zh')));
 $('group').hidden=tab==='x';
 options('year','全部年份',uniq(a.map(r=>r.date.slice(0,4))).sort().reverse());
 $('subLabel').hidden=!['all','stage','shows','shorts'].includes(tab);
 for(const b of $('tabs').children)b.setAttribute('aria-pressed',b.dataset.tab===tab);
}
function reset(){
 $('query').value=$('year').value=$('group').value='';
 $('sub').checked=oldest=false;$('sort').textContent='最新优先 ↓';limit=24;filters();render();
}
function render(){
 const terms=$('query').value.split(/\s+/).map(compact).filter(Boolean);
 let a=records.filter(r=>inTab(r)&&(!$('group').value||r.group===$('group').value)&&r.date.startsWith($('year').value)&&(!$('sub').checked||r.sub)&&terms.every(t=>r.words.includes(t)));
 a.sort((a,b)=>(oldest?1:-1)*a.date.localeCompare(b.date)||String(a.id).localeCompare(String(b.id)));
 shown=a;
 const wall=tab==='photos',items=a.flatMap(r=>wall?r.photos.map((_,i)=>[r,i]):[[r,0]]);
 const result=$('results');
 const groups=$('collections');groups.replaceChildren();
 groups.hidden=tab!=='shows'||!!$('group').value||!a.length;
 if(!groups.hidden){
   for(const name of uniq(a.map(r=>r.group)).sort((g,h)=>a.filter(r=>r.group===h).length-a.filter(r=>r.group===g).length)){
     const select=button(name,()=>{$('group').value=name;limit=24;render()});
     select.append(el('small',String(a.filter(r=>r.group===name).length).padStart(2,'0')));
     groups.append(select);
   }
 }
 result.className=wall?'wall':'';
 $('count').textContent=(pending?'读取中 · ':'')+items.length+(wall?' 张照片':' 条物料');
 $('clear').hidden=!($('query').value||$('group').value||$('year').value||$('sub').checked||oldest);
 $('notice').replaceChildren();
 if(problems.length)$('notice').append(problems.join('、')+'暂时无法同步，仅显示可用资料。',button('重试',()=>location.reload()));
 else if(tab==='x'){
   $('notice').append('已收录的成员推文与译文，按站内更新同步。 ',link('去 X 看最新动态','https://x.com/BOYNEXTDOOR_twt'));
 }
 else if(tab==='shows')$('notice').textContent='按节目筛选可查看同系列物料。中字标记依据投稿标题或站内标签，合集请在 B 站选集。';
 else if(tab==='photos')$('notice').textContent='点开照片可保存站内原文件，或回到发布这组照片的原帖。';
 result.replaceChildren(...items.slice(0,limit).map(([r,i])=>card(r,i,wall)));
 if(!items.length&&!pending)result.append(el('p','暂时没找到，可以换个关键词或分类。','empty'));
 $('more').hidden=items.length<=limit;
}
const signed=new Map();
async function resolve(url){
 if(!url.startsWith('storage:'))return url;
 if(signed.get(url)?.until>Date.now())return signed.get(url).src;
 const {data,error}=await client.storage.from('archive-images').createSignedUrl(url.slice(8),600);
 if(error||!safe(data?.signedUrl))throw Error();
 signed.set(url,{until:Date.now()+540000,src:data.signedUrl});return data.signedUrl;
}
function picture(url,alt){
 const img=el('img');img.alt=alt;img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';
 img.onerror=()=>{if(img.parentElement)img.replaceWith(el('span','图片暂不可用','failed'))};
 if(url.startsWith('storage:'))resolve(url).then(src=>img.src=src).catch(()=>img.onerror());
 else img.src=url;
 return img;
}
function card(r,i=0,wall=false,match=false){
 const b=button('',()=>openRecord(r,i),'card'),frame=el('span',null,'visual');
 b.setAttribute('aria-label',[r.date,r.group,r.title,wall?'第 '+(i+1)+' 张':''].join(' '));
 if(r.photos[i])frame.append(picture(r.photos[i],r.title));
 else{frame.classList.add('print');frame.append(el('span',r.group,'poster'))}
 if(!wall&&!match){
   if(r.sub)frame.append(el('span','中字','stamp'));
   const tag=onBili(r.source)?'▶ B 站':r.section==='shorts'?'▶ 微博':r.videos.length?'▶ 视频':r.photos.length>1?r.photos.length+' 张':'';
   if(tag)frame.append(el('span',tag,'badge'));
 }
 b.append(frame);
 if(!wall){
   b.append(el('span',[r.group,r.date.replaceAll('-','.')].filter(Boolean).join('  /  '),'meta'),el('b',r.title.replace(/^【TAESAN 韩东旼】/i,'')));
 }
 return b;
}
function link(label,url){
 const a=el('a',label+' ↗');a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;
}
async function save(url,r,i,b){
 b.disabled=true;b.textContent='正在保存…';
 try{
   const src=await resolve(url),response=await fetch(src,{referrerPolicy:'no-referrer'});
   if(!response.ok)throw Error();
   const file=await response.blob();if(!/^image\/(jpeg|png|webp|gif|avif)$/i.test(file.type))throw Error();
   const a=el('a');a.href=URL.createObjectURL(file);a.download='TAESAN-'+r.date+'-'+r.id+'-'+(i+1)+'.'+file.type.split('/')[1];
   document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
   b.textContent='再次保存';
 }catch{b.textContent='请长按图片保存'}finally{b.disabled=false}
}
function openRecord(r,start=0){
 const body=$('detailBody'),inner=el('div',null,'inner'),links=el('div',null,'links');
 body.replaceChildren();const slides=[...r.photos,...r.videos];
 let current=Number.isInteger(start)&&start>=0&&start<slides.length?start:0;
 const stage=el('div',null,'slide'),controls=el('div',null,'controls');
 function draw(i){
   current=(i+slides.length)%slides.length;const src=slides[current];
   stage.replaceChildren();links.replaceChildren();controls.replaceChildren();
   if(current<r.photos.length){
     const img=picture(src,r.title);img.loading='eager';stage.append(img);
     const n=current,b=button('保存原图',()=>save(src,r,n,b));links.append(b);
   }else{
     const v=el('video');v.src=src;v.controls=true;v.playsInline=true;v.preload='metadata';stage.append(v);
   }
   if(slides.length>1)controls.append(button('←',()=>draw(current-1)),el('span',(current+1)+' / '+slides.length),button('→',()=>draw(current+1)));
   actions();
 }
 function actions(){
   if(r.source)links.append(link(onBili(r.source)?'去 B 站看':r.section==='posts'?'查看原帖':'观看视频',r.source));
   if(r.weibo&&r.weibo!==r.source)links.append(link('微博',r.weibo));
   links.append(button('复制链接',async e=>{
     const b=e.currentTarget,u=new URL(location.href);u.search='';u.searchParams.set('item',r.id);u.searchParams.set('photo',current);
     try{await navigator.clipboard.writeText(u.href);b.textContent='已复制'}catch{prompt('复制这条物料链接',u.href)}
   }));
 }
 if(slides.length){body.append(stage,controls);draw(current)}else actions();
 inner.append(el('div',[r.group,r.date,r.sub?'中字':''].filter(Boolean).join('　/　'),'edition'));
 if(r.section!=='posts'||!r.text)inner.append(el('h2',r.title));
 if(r.text&&(r.text!==r.title||r.section==='posts'))inner.append(el('p',r.text));
 if(r.sourceName)inner.append(el('p',r.sourceName));
 inner.append(links);body.append(inner);$('detail').showModal();$('detail').scrollTop=0;
 let startX;
 stage.ontouchstart=e=>{startX=e.touches[0].clientX};
 stage.ontouchend=e=>{const d=e.changedTouches[0].clientX-startX;if(Math.abs(d)>55&&slides.length>1)draw(current+(d<0?1:-1))};
 $('detail').onkeydown=e=>{if(slides.length>1&&['ArrowLeft','ArrowRight'].includes(e.key))draw(current+(e.key==='ArrowLeft'?-1:1))};
}
for(const [id,label] of Object.entries(kinds)){
 const b=button(label,()=>{
   tab=id;const url=new URL(location.href);url.search='';url.searchParams.set('tab',id);history.replaceState(null,'',url);
   reset();b.scrollIntoView({block:'nearest',inline:'nearest'});
 });b.dataset.tab=id;$('tabs').append(b);
}
for(const id of ['query','year','group','sub'])$(id).oninput=()=>{limit=24;render()};
$('sort').onclick=()=>{oldest=!oldest;$('sort').textContent=oldest?'最早优先 ↑':'最新优先 ↓';limit=24;render()};
$('clear').onclick=reset;$('more').onclick=()=>{limit+=24;render()};
for(const dialog of document.querySelectorAll('dialog')){
 dialog.querySelector('.close').onclick=()=>dialog.close();
 dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
}
$('detail').onclose=()=>$('detailBody').replaceChildren();
filters();render();const ready=load();
// Refresh public, curated X entries only while that tab is open.
let refreshing=false;
async function refreshPosts(){
 if(pending||refreshing||document.hidden||tab!=='x'||document.querySelector('dialog[open]'))return;
 refreshing=true;
 try{
   const posts=await rows('entries','select=id,date,platform,kind,title,summary,photos,photo,videos,official,weibo&platform=in.(X,'+encodeURIComponent('"成员推 / X"')+')');
   const next=posts.filter(r=>['X','成员推 / X'].includes(r.platform)&&!/DM|回复|reply|直播|live/i.test(r.kind||'')).map(daily);
   next.forEach(r=>r.words=compact([r.title,r.text,r.group,r.category,r.date,r.extra,r.source].join(' ')));
   if(tab==='x'){
     records=records.filter(r=>!(r.section==='posts'&&r.group==='X')).concat(next);
     filters();render();
   }
 }catch{if(tab==='x')$('notice').textContent='同步暂时失败，已保留上次读取的动态。'}
 finally{refreshing=false}
}
setInterval(refreshPosts,120000);
document.addEventListener('visibilitychange',refreshPosts);

// No screenshot data leaves the browser. Only archive images are requested.
let run=0,previewUrl='',candidates=[],remaining=[],queries=[],failed=0;
const moreIndex=new Map();
$('finder').onclick=()=>{
 const total=shown.reduce((n,r)=>n+r.photos.length,0);
 $('matchStatus').textContent=total?'当前筛选范围有 '+total+' 张图。首次比对最多加载 24 张，可继续查找。':'当前筛选范围没有可比对图片，请切换分类或重置筛选。';
 $('choose').disabled=!total;$('match').showModal();
};
$('choose').onclick=()=>$('file').click();
$('match').onclose=()=>{
 run++;URL.revokeObjectURL(previewUrl);$('sample').removeAttribute('src');$('sample').hidden=true;
 $('matches').replaceChildren();$('matchStatus').textContent='';$('extend').hidden=$('scanAll').hidden=true;
 $('choose').textContent='选择截图';queries=[];remaining=[];candidates=[];
};
function rank(){
 const scored=candidates.map(x=>({...x,d:mediaMatch.score(queries,x.features)})).sort((a,b)=>a.d-b.d);
 const strong=scored[0]?.d<29;
 $('matchStatus').textContent='已比对 '+scored.length+' 张'+(failed?'，另有 '+failed+' 张未能读取':'')+'。'+
 (strong?'以下为相似结果，点开核对出处。':scored.length?'没有明显匹配，以下仅按相似度排列。':'暂时没有可比对的图。');
 $('matches').replaceChildren(...scored.slice(0,6).map(x=>card(x.r,x.i,false,true)));
 $('extend').hidden=$('scanAll').hidden=!remaining.length;
 $('scanAll').hidden=remaining.length<=24;
 $('scanAll').textContent='继续查完剩余 '+remaining.length+' 张（建议 Wi-Fi）';
 $('extend').textContent='继续比对 '+Math.min(24,remaining.length)+' 张云端图片（消耗流量）';
 $('extend').disabled=false;
}
$('file').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 const token=++run;
 $('matches').replaceChildren();$('extend').hidden=$('scanAll').hidden=true;$('sample').hidden=true;
 $('matchStatus').textContent='正在本机比对…';$('choose').textContent='换一张';
 URL.revokeObjectURL(previewUrl);previewUrl=URL.createObjectURL(file);
 try{
   if(file.size>20*1024*1024||!/^image\/(jpeg|png|webp|avif)$/i.test(file.type))throw Error('请选择 20 MB 内的 JPG、PNG、WebP 或 AVIF 图片。');
   const image=new Image();image.src=previewUrl;
   await image.decode();if(token!==run)return;
   $('sample').src=previewUrl;$('sample').hidden=false;
   queries=mediaMatch.features(image).map(mediaMatch.unpack);
   await ready;
   if(token!==run)return;
   candidates=[];remaining=[];failed=0;const seen=new Set();
   for(const r of shown)r.photos.forEach((url,i)=>{
     if(seen.has(url))return;seen.add(url);
     const features=moreIndex.get(url);
     if(features)candidates.push({r,i,features});
     else if(url.startsWith('assets/')||url.startsWith(BASE+'/storage/')||url.startsWith('storage:'))remaining.push({r,i,url});
   });
   if(remaining.length&&!candidates.length)await scan();
   else rank();
 }catch(error){if(token===run)$('matchStatus').textContent=error.message.startsWith('请选择')?error.message:'无法读取图片，请换一张截图重试。'}
};
$('extend').onclick=()=>scan();
$('scanAll').onclick=()=>scan(true);
async function scan(all=false){
 const token=run,queue=remaining.splice(0,all?remaining.length:24);
 $('scanAll').hidden=true;
 $('matchStatus').textContent='正在比对…';
 $('extend').disabled=true;$('extend').textContent='加载中…';
 const worker=async()=>{
   while(queue.length&&token===run){
     const x=queue.shift(),controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
     let src;
     try{
       const res=await fetch(await resolve(x.url),{signal:controller.signal});
       if(!res.ok)throw Error();
       const img=new Image();src=URL.createObjectURL(await res.blob());img.src=src;await img.decode();
       if(token!==run)return;
       x.features=mediaMatch.features(img);moreIndex.set(x.url,x.features);candidates.push(x);
       $('matchStatus').textContent='已比对 '+candidates.length+' 张。关闭窗口可停止。';
     }catch{if(token===run)failed++}finally{clearTimeout(timer);if(src)URL.revokeObjectURL(src)}
   }
 };
 await Promise.all([worker(),worker(),worker()]);if(token===run)rank();
};
})();
