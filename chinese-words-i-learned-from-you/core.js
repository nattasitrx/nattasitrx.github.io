/* Pure learning / import functions. No network and no external dependencies. */
(function(root){
'use strict';
const DAY=86400000;
const key=s=>String(s||'').normalize('NFKC').replace(/[\s\u200b\ufeff]/g,'').trim();
const day=(date=new Date())=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
const sourceKind=s=>/AI|คำเสริม|supplement/i.test(s)?'supplement':/ภาพ|image/.test(s)?'image':/พิมพ์|LINE|ข้อความ|actual/i.test(s)?'actual':'unverified';
const clean=(v,max=10000)=>String(v??'').slice(0,max);
function word(raw){
 if(!raw||typeof raw!=='object')throw Error('รูปแบบคำศัพท์ไม่ถูกต้อง');
 const hanzi=clean(raw.hanzi,120).trim();
 if(!hanzi||!/[\p{Script=Han}\p{Script=Bopomofo}]/u.test(hanzi))throw Error('คำศัพท์ต้องมีอักษรจีนหรือ Zhuyin');
 const kind=['actual','supplement','image','unverified'].includes(raw.kind)?raw.kind:sourceKind(raw.source||'');
 const w={id:clean(raw.id||('w-'+key(hanzi)),180),hanzi,kind};
 for(const f of ['pinyin','zhuyin','thai','meaning','category','source','found','context','example','reference','note'])w[f]=clean(raw[f],f==='context'||f==='note'?10000:3000);
 const p=raw.progress||{};w.progress={reps:Math.max(0,Math.min(10000,Number(p.reps)||0)),interval:Math.max(0,Math.min(36500,Number(p.interval)||0)),ease:Math.max(1.3,Math.min(3,Number(p.ease)||2.5)),due:Number.isFinite(Date.parse(p.due))?new Date(p.due).toISOString():new Date(0).toISOString(),last:Number.isFinite(Date.parse(p.last))?new Date(p.last).toISOString():null};
 return w;
}
function validateBackup(data){
 if(!data||data.app!=='chinese-words-from-you'||data.version!==1||!Array.isArray(data.words))throw Error('ไฟล์ไม่ใช่ข้อมูลสำรองเวอร์ชัน 1 ของแอปนี้');
 if(data.words.length>20000)throw Error('รองรับสูงสุด 20,000 คำต่อไฟล์');
 const words=data.words.map(word),seen=new Set();
 for(const w of words){if(seen.has(key(w.hanzi)))throw Error('พบคำซ้ำในไฟล์: '+w.hanzi);seen.add(key(w.hanzi));}
 const ids=new Set(words.map(w=>w.id));if(ids.size!==words.length)throw Error('ID คำศัพท์ซ้ำกันในไฟล์');
 const log=Array.isArray(data.log)?data.log.filter(x=>x&&ids.has(x.id)&&Number.isFinite(Date.parse(x.at))&&['again','hard','good','easy','quiz'].includes(x.grade)).slice(-50000).map(x=>({id:x.id,at:new Date(x.at).toISOString(),grade:x.grade,correct:!!x.correct})):[];
 const daily={};if(data.daily&&typeof data.daily==='object')for(const [d,list] of Object.entries(data.daily).slice(-400)){if(/^\d{4}-\d{2}-\d{2}$/.test(d)&&Array.isArray(list))daily[d]=[...new Set(list.filter(x=>ids.has(x)))].slice(0,5);}
 return {app:'chinese-words-from-you',version:1,words,log,daily,settings:{voice:clean(data.settings?.voice,400),rate:Math.min(1.1,Math.max(.5,Number(data.settings?.rate)||.85))},names:Array.isArray(data.names)?data.names.slice(0,1000).map(n=>Array.isArray(n)?n.slice(0,4).map(x=>clean(x,1000)):[]):[]};
}
function empty(){return validateBackup({app:'chinese-words-from-you',version:1,words:[]});}
function merge(existing,incoming){const seen=new Set(existing.map(w=>key(w.hanzi))),ids=new Set(existing.map(w=>w.id));let duplicates=0;const added=[];for(const r of incoming){const w=word(r);if(seen.has(key(w.hanzi))){duplicates++;continue;}seen.add(key(w.hanzi));if(ids.has(w.id))w.id='w-'+key(w.hanzi);while(ids.has(w.id))w.id+='-new';ids.add(w.id);added.push(w);}return {words:[...existing,...added],added:added.length,duplicates};}
function schedule(previous,grade,now=new Date()){
 if(!['again','hard','good','easy'].includes(grade))throw Error('Invalid grade');
 const p={...previous},time=now.getTime();
 if(grade==='again'){p.reps=0;p.interval=0;p.ease=Math.max(1.3,p.ease-.2);p.due=new Date(time+600000).toISOString();}
 else{const n=grade==='hard'?1.2:grade==='easy'?p.ease*1.3:p.ease;p.interval=p.reps===0?(grade==='easy'?4:1):Math.max(p.interval+1,Math.round(p.interval*n));p.reps++;p.ease=Math.max(1.3,Math.min(3,p.ease+(grade==='hard'?-.15:grade==='easy'?.15:0)));p.due=new Date(time+p.interval*DAY).toISOString();}
 p.last=now.toISOString();return p;
}
function dailyWords(state,today=day()){
 const old=state.daily[today];if(old)return old.map(id=>state.words.find(w=>w.id===id)).filter(Boolean);
 const ready=state.words.filter(w=>w.meaning&&w.kind!=='unverified');
 return [...ready].sort((a,b)=>(Date.parse(a.progress.due)-Date.parse(b.progress.due))||a.id.localeCompare(b.id)).slice(0,5);
}
function pinyinKey(s){return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[1-5\s'’·.,!?，。？！]/g,'').replace(/u:|ü/g,'v');}
function readingKey(s){return String(s).toLowerCase().normalize('NFC').replace(/[\s'’·.,!?，。？！]/g,'').replace(/u:/g,'ü');}
function matchReading(answer,expected){return readingKey(answer)===readingKey(expected);}
function extractLine(text,words){
 if(text.length>5000000)throw Error('ไฟล์ LINE ใหญ่เกิน 5 MB');
 const messages=[];let sender='',date='';
 for(const line of text.replace(/^\uFEFF/,'').split(/\r?\n/)){
  const lineDate=line.match(/^(?:\d{4}[/.\-]\d{1,2}[/.\-]\d{1,2}|\d{1,2}[/.\-]\d{1,2}[/.\-]\d{4})/);if(lineDate&&!/^\d{1,2}:\d{2}/.test(line)){date=lineDate[0];continue;}
  let body=line;const tab=line.match(/^(\d{1,2}:\d{2})(?:\s?(?:AM|PM|上午|下午))?\t([^\t]+)\t(.*)$/i);
  const ios=line.match(/^\[(\d{1,2}:\d{2})(?:[^\]]*)\]\s*([^:：]+)[:：]\s?(.*)$/);
  if(tab){sender=tab[2];body=tab[3];}else if(ios){sender=ios[2];body=ios[3];}else if(!/[\p{Script=Han}]/u.test(body))continue;
  if(!/[\p{Script=Han}]/u.test(body)||/^\[?(?:照片|貼圖|影片|相片|Photo|Sticker|Video|รูปภาพ|สติกเกอร์)\]?$/i.test(body.trim()))continue;
  messages.push({body,sender,date});
 }
 const known=new Map(words.map(w=>[key(w.hanzi),w])),hits=new Map(),segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('zh-TW',{granularity:'word'}):null;
 for(const m of messages){
  for(const w of words)if(m.body.includes(w.hanzi)){const k=key(w.hanzi);if(!hits.has(k))hits.set(k,{hanzi:w.hanzi,existing:true,body:m.body,sender:m.sender,date:m.date,count:0});hits.get(k).count++;}
  const runs=m.body.match(/[\p{Script=Han}]{1,40}/gu)||[];
  for(const run of runs){const tokens=segmenter?[...segmenter.segment(run)].filter(s=>s.isWordLike).map(s=>s.segment):[run];for(const token of tokens){const k=key(token);if(known.has(k)||k.length<2)continue;if(!hits.has(k))hits.set(k,{hanzi:token,existing:false,body:m.body,sender:m.sender,date:m.date,count:0});hits.get(k).count++;}}
 }
 return {messages:messages.length,candidates:[...hits.values()].slice(0,500),truncated:hits.size>500};
}
function csv(words){const headers=['คำจีน','Pinyin','Zhuyin','คำอ่านไทย','ความหมาย','หมวด','ประเภท','บริบท','ตัวอย่าง AI','บันทึก'];const rows=words.map(w=>[w.hanzi,w.pinyin,w.zhuyin,w.thai,w.meaning,w.category,w.kind,w.context,w.example,w.note]);return '\uFEFF'+[headers,...rows].map(row=>row.map(v=>'"'+String(/^[=+@\-\t\r]/.test(String(v))?"'"+v:v).replace(/"/g,'""')+'"').join(',')).join('\r\n');}
const api={DAY,key,day,sourceKind,word,validateBackup,empty,merge,schedule,dailyWords,pinyinKey,readingKey,matchReading,extractLine,csv};root.CW=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
