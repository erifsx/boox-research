import {icon,logo,art} from './art.js'
import * as pdfjs from './pdf.min.mjs'
pdfjs.GlobalWorkerOptions.workerSrc='./pdf.worker.min.mjs'
const $=id=>document.getElementById(id), app=$('app'),panel=$('panel')
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const get=(k,d)=>JSON.parse(localStorage.getItem(k)??'null')??d
function put(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{alert('Storage full. Changes could not be saved.')}}
let topics=get('topics',['cs.AI','cs.CL','cs.LG']),library=get('library',{}),feed=get('feed'),tab='Briefing',filter='',current,serial=0,timer,busy=false
const samples=[
['1706.03762','cs.CL','Attention Is All You Need','Ashish Vaswani et al.','2017-06-12','The Transformer replaces recurrence with attention, allowing a translation model to process many tokens in parallel.'],
['2005.11401','cs.AI','Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks','Patrick Lewis et al.','2020-05-22','A neural retriever searches a collection of documents for evidence that a language model can use while generating an answer.'],
['1512.03385','cs.LG','Deep Residual Learning for Image Recognition','Kaiming He et al.','2015-12-10','Residual connections make it easier to train much deeper networks for visual recognition.']
].map(([id,cat,title,authors,date,summary])=>({id,cat,title,authors,date,summary,cats:[cat]}))
const pending=new Map()
window.reply=(key,ok,v)=>{pending.get(key)?.[ok?0:1](ok?v:new Error(v));pending.delete(key)}
function request(op,data){return new Promise((resolve,reject)=>{pending.set(++serial,[resolve,reject]);window.Ink.request(serial,op,data)})}
function toast(msg){clearTimeout(timer);$('status').textContent=msg;$('status').hidden=false;timer=setTimeout(()=>$('status').hidden=true,4200)}
function dialog(title,content){
 panel.innerHTML=`<div class="row between"><h2>${esc(title)}</h2><button class="flat" aria-label="Close" data-a="close">${icon('close')}</button></div>${content}`
 if(!panel.open)panel.showModal()
}
function button(a,label,i='',cls='',value=''){
 return `<button class="${cls}" data-a="${a}" data-v="${esc(value)}">${i?icon(i,cls.includes('saved')?'currentColor':'none'):''}${esc(label)}</button>`
}
const date=d=>new Date(d).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})
const matches=(p,t)=>p.cats.includes(t)||[p.title,p.summary,p.authors].join(' ').toLowerCase().includes(t.toLowerCase())
const all=()=>tab==='Library'?Object.values(library).reverse():feed?.papers??samples
function home(){
 app.className=''
 const lib=tab==='Library',papers=all().filter(p=>!filter||matches(p,filter))
 const list=lib?[...new Set(all().map(p=>p.cat))]:topics
 const counts=topics.map(t=>[t,papers.filter(p=>matches(p,t)).length]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1])
 const brief=feed?.brief||(!feed?'Explore three landmark papers on attention, retrieval and image recognition. Refresh to see the newest submissions in your topics.':papers.length?`${papers.length} recent submissions match your selection. ${counts.length?"Topics include "+counts.slice(0,3).map(([t,n])=>t+" ("+n+")").join(", ")+".":""} The newest paper is “${papers[0].title}”.`:'Try a broader topic or change the filters.')
 app.innerHTML=`<header><div class="brand">${logo} Folio Ink</div>${['Briefing','Library'].map((t,i)=>button('tab',t,i?'save':'home',t===tab?'chosen':'',t)).join('')}<button class="flat" aria-label="Settings" data-a="settings">${icon('settings')}</button></header>
 <div class="hero row"><div><div class="kicker">${lib?'Saved on this device':feed?'arXiv · '+date(feed.time):'arXiv · Sample edition'}</div><h1>${lib?'My library':'Research briefing'}</h1></div>${lib?'':button('refresh',busy?'Refreshing…':'Refresh','sync','solid')}</div>
 <nav>${['',...list].map(t=>button('filter',t||'All topics','',t===filter?'active':'',t)).join('')}${lib?'':button('topics','Topics','plus','flat')}</nav>
 ${lib?'':`<section class="brief">${art}<div class="kicker">${icon('spark')} &nbsp; ${feed?.brief?'Codex briefing':feed?'At a glance':'From the archive'}</div><p>${esc(brief)}</p>${button('brief',feed?.brief?'Regenerate briefing':'Summarize with Codex')}</section>`}
 <div class="row between"><h2>${lib?'Downloaded papers':feed?'Latest papers':'Featured papers'}</h2><span class="meta">${papers.length} papers</span></div>
 <section class="list">${papers.map(p=>`<article><div class="row between"><span class="tag ${p.cat==='cs.AI'?'rust':p.cat==='cs.LG'?'blue':''}">${esc(p.cat)}</span><span class="meta">${date(p.date)}</span></div>
 <h3>${esc(p.title)}</h3><div class="meta">${esc(p.authors)} &nbsp;·&nbsp; arXiv ${esc(p.id)}</div><p>${esc(p.summary.length>220?p.summary.slice(0,217)+'…':p.summary)}</p>
 <div class="actions">${button('read',lib?'Continue reading':'Read paper','book','',p.id)}${button('abstract','Abstract','','flat',p.id)}${button('save',library[p.id]?'Saved':'Save','save',library[p.id]?'flat saved':'flat',p.id)}</div></article>`).join('')||'<p>Nothing here yet. Save a paper from your briefing or choose another topic.</p>'}</section>`
}
function parse(xml){
 const doc=new DOMParser().parseFromString(xml,'application/xml')
 if(!doc.querySelector('feed')||doc.querySelector('parsererror'))throw Error('Invalid arXiv response')
 return [...doc.querySelectorAll('entry')].map(e=>{
 const val=k=>e.querySelector(k)?.textContent.replace(/\s+/g,' ').trim()||''
 const cats=[...e.querySelectorAll('category')].map(c=>c.getAttribute('term'))
 if(val('title')==='Error')throw Error(val('summary'))
 return {id:val('id').split('/abs/')[1],title:val('title'),summary:val('summary'),authors:val('name')+(e.querySelectorAll('author').length>1?' et al.':''),date:val('published'),cat:cats[0]||'arXiv',cats}
 }).filter(p=>p.id)
}
async function refresh(){
 if(busy||opening)return
 busy=true;home()
 try{
 const query=topics.map(t=>/^[a-z-]+(\.[A-Z]{2})?$/.test(t)&&(/[.-]/.test(t)||['math','physics','cs','stat'].includes(t))?'cat:'+t:'all:"'+t+'"').join(' OR ')
 const papers=parse(await request('search',query))
 feed={time:Date.now(),papers};put('feed',feed);filter=''
 }finally{busy=false;if(!current)home()}
}
function settings(){
 const cfg=get('config',{})
 dialog('Codex companion',`<p>On a computer signed in with your ChatGPT subscription, run companion.py and connect over a private HTTPS network.</p><label>Companion URL<input id="url" placeholder="https://your-computer.example.ts.net" value="${esc(cfg.url)}"></label><label>Pairing token<input type="password" id="token" value="${esc(cfg.token)}"></label><p>Only when you ask, the companion sends abstracts or the current page and your question to Codex. Handwriting stays here.</p>${button('connect','Save settings','','solid')}`)
}
async function ai(body){
 const cfg=get('config')
 if(!cfg?.token){settings();return}
 dialog('Codex','<p>Reading the material…</p>')
 const marker=panel.firstElementChild
 try{
 const result=await request('ai',JSON.stringify({...cfg,body}))
 if(marker===panel.firstElementChild&&panel.open){panel.close();return result}
 }catch(e){if(marker===panel.firstElementChild&&panel.open)dialog('Connection failed','<p>'+esc(e.message)+'</p>')}
}
let doc,page,zoom,mode,marks,context,renderId=0,opening=false
async function openPaper(p,read){
 if(opening||busy){toast('Please wait for the current request');return}
 opening=true
 try{
 toast(library[p.id]?'Opening…':'Downloading PDF…')
 await request('pdf',p.id)
 library[p.id]=p;put('library',library)
 if(!read){home();toast('Saved for offline reading');return}
 doc=await pdfjs.getDocument({url:'papers/'+p.id,isEvalSupported:false,disableRange:true,disableStream:true}).promise
 $('status').hidden=true
 current=p;zoom=1;mode='Pan'
 page=Math.min(doc.numPages,get('page'+p.id,1))
 window.scrollTo(0,0)
 app.className='reader'
 app.innerHTML=`<div class="bar"><div class="row">${button('back','Back','back','flat')}<strong class="truncate">${esc(p.title)}</strong>${button('ask','Ask Codex','spark','solid')}</div><div class="tools" id="tools"></div></div>
 <div id="viewport"><div id="sheet"><canvas id="paper"></canvas><canvas id="marks"></canvas></div></div>
 <footer>${button('turn','Prev','back','flat','-1')}${button('jump',page+' / '+doc.numPages,'','', 'jump')}${button('turn','Next','next','flat','1')}</footer>`
 await render()
 }finally{opening=false}
}
function tools(){
 $('tools').innerHTML=['Pan','Pen','Highlight'].map((t,i)=>button('mode',t,['','pen','mark'][i],mode===t?'active':'flat',t)).join('')+button('undo','Undo','undo','flat')+button('note',get(markKey()+'note','')?'View note':'Note','note','flat')+button('zoom',zoom===1?'150%':zoom===1.5?'200%':'Fit')
 $('marks').style.touchAction=mode==='Pan'?'auto':'none'
 $('viewport').style.height=(innerHeight-app.querySelector('.bar').offsetHeight-app.querySelector('footer').offsetHeight)+'px'
}
const markKey=()=>current.id+'#'+page
async function render(){
 const id=++renderId
 context=null
 app.querySelector('[data-a=jump]').textContent=page+' / '+doc.numPages
 put('page'+current.id,page)
 tools()
 const pdfPage=await doc.getPage(page)
 if(id!==renderId)return
 const width=$('viewport').clientWidth*zoom
 const vp=pdfPage.getViewport({scale:Math.min(width*Math.max(devicePixelRatio,2),3200)/pdfPage.getViewport({scale:1}).width})
 const canvas=document.createElement('canvas')
 canvas.id='paper';canvas.width=vp.width;canvas.height=vp.height
 $('marks').style.visibility='hidden'
 await pdfPage.render({canvasContext:canvas.getContext('2d'),viewport:vp}).promise
 if(id!==renderId)return
 $('paper').replaceWith(canvas);$('sheet').style.width=width+'px'
 $('viewport').scrollTo(0,0)
 const ink=$('marks')
 ink.width=canvas.width;ink.height=canvas.height;ink.style.visibility=''
 marks=get(markKey(),[]);context=pdfPage
 function redraw(){
 const ctx=ink.getContext('2d')
 ctx.clearRect(0,0,ink.width,ink.height)
 for(const [type,...pts] of marks){
 const h=type==='Highlight'
 ctx.strokeStyle=h?'rgba(247,184,25,.44)':'#174881'
 ctx.lineCap=ctx.lineJoin='round';ctx.lineWidth=ink.width*(h?.018:.0025)
 ctx.beginPath()
 for(const [x,y] of pts)ctx.lineTo(x*ink.width,y*ink.height)
 ctx.stroke()
 }
 }
 redraw()
 let active=null
 function add(e){
 const r=ink.getBoundingClientRect()
 marks.at(-1).push([+((e.clientX-r.left)/r.width).toFixed(5),+((e.clientY-r.top)/r.height).toFixed(5)])
 redraw()
 }
 ink.onpointerdown=e=>{
 if(!context||mode==='Pan'||active!==null||e.width>28)return
 active=e.pointerId;ink.setPointerCapture(active);marks.push([mode]);add(e)
 }
 ink.onpointermove=e=>{if(active===e.pointerId)add(e)}
 ink.onlostpointercapture=ink.onpointercancel=ink.onpointerup=e=>{
 if(active!==e.pointerId)return
 active=null;put(markKey(),marks)
 }
 ink.undo=()=>{marks.pop();put(markKey(),marks);redraw()}
}
function back(){renderId++;doc?.destroy();doc=null;current=null;context=null;home()}
window.goBack=()=>{if(panel.open)panel.close();else if(current)back();else if(tab==='Library'){tab='Briefing';filter='';home()}else return false;return true}
window.addEventListener('resize',()=>{if(current&&!panel.open)render().catch(e=>toast(e.message))})
document.addEventListener('click',async e=>{
 const b=e.target.closest('button[data-a]')
 if(!b)return
 const {a,v}=b.dataset,p=all().find(p=>p.id===v)
 try{
 switch(a){
 case 'close':panel.close();break
 case 'tab':tab=v;filter='';home();break
 case 'filter':filter=v;home();break
 case 'refresh':await refresh();break
 case 'settings':settings();break
 case 'connect':{
 const url=$('url').value.trim(),token=$('token').value.trim()
 if(token&&!/^https:\/\/[^\s@]+$/.test(url)){alert('Enter the HTTPS companion URL');return}
 put('config',{url,token});panel.close();break}
 case 'topics':
 if(busy||opening)return
 dialog('Your topics',`<p>Enter up to eight arXiv categories or phrases, separated by commas. The feed shows up to 40 newest matches across these topics.</p><textarea rows="3" id="topics">${esc(topics.join(', '))}</textarea>${button('apply','Save and refresh','','solid')}`);break
 case 'apply':{
 const list=[...new Set($('topics').value.split(',').map(t=>t.trim()).filter(Boolean))]
 if(!list.length||list.length>8||list.some(t=>t.length>60||/["\\]/.test(t))){alert('Use 1–8 short topics without quotes or backslashes.');return}
 topics=list;put('topics',topics);filter='';feed=null;put('feed',null);panel.close();await refresh();break}
 case 'brief':{
 const batch=feed
 const result=await ai({action:'brief',papers:all().map(({title,summary})=>({title,summary:summary.slice(0,1600)}))})
 if(result&&batch===feed){
 if(feed){feed.brief=result;put('feed',feed);if(!current)home()}
 else dialog('Sample briefing','<p>'+esc(result)+'</p>')
 }break}
 case 'abstract':dialog(p.title,'<p>'+esc(p.summary)+'</p>'+button('read','Read paper','book','solid',p.id));break
 case 'save':case 'read':panel.close();await openPaper(p,a==='read');break
 case 'back':back();break
 case 'turn':if(page+Number(v)>0&&page+Number(v)<=doc.numPages){page+=Number(v);await render()}break
 case 'jump':dialog('Go to page','<input id="num" type="number" value="'+page+'">'+button('go','Go'));break
 case 'go':{const n=Number($('num').value);if(Number.isInteger(n)&&n>=1&&n<=doc.numPages){page=n;panel.close();await render()}break}
 case 'mode':mode=v;tools();break
 case 'zoom':zoom=zoom===2?1:zoom+.5;await render();break
 case 'undo':if(context)$('marks').undo();break
 case 'note':dialog('Note · page '+page,'<textarea rows="6" id="note">'+esc(get(markKey()+'note',''))+'</textarea>'+button('write','Save note','','solid'));break
 case 'write':put(markKey()+'note',$('note').value);panel.close();tools();break
 case 'ask':if(!context)return
 dialog('Ask about page '+page,'<p>Codex receives the extracted text on this page, the title and your question.</p><textarea id="question" rows="3">Explain the main idea in plain language with an example.</textarea>'+button('explain','Explain','spark','solid'));break
 case 'explain':{
 const question=$('question').value, text=(await context.getTextContent()).items.map(x=>x.str).join(' ').trim()
 if(!text){dialog('No text detected','<p>This page may be scanned. Try a page with selectable text.</p>');break}
 const result=await ai({action:'explain',title:current.title,page,text:text.slice(0,22000),question:question.slice(0,2000)})
 if(result)dialog('Codex · page '+page,'<div class="answer">'+esc(result)+'</div>'+button('ask','Ask another question'))
 break}
 }
 }catch(err){toast(err.message)}
})
home()
