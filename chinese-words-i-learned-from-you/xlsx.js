/* Minimal OOXML reader. Reads cell values only; never executes workbook formulas/macros. */
(function(root){'use strict';
async function readXlsx(file){
 if(file.size>12000000)throw Error('ไฟล์ Excel ใหญ่เกิน 12 MB');
 const bytes=new Uint8Array(await file.arrayBuffer()),view=new DataView(bytes.buffer),entries=new Map();let end=-1;
 for(let p=bytes.length-22;p>=Math.max(0,bytes.length-65557);p--)if(view.getUint32(p,true)===0x06054b50){end=p;break;}
 if(end<0)throw Error('ไม่ใช่ไฟล์ .xlsx ที่ถูกต้อง');
 const count=view.getUint16(end+10,true);let p=view.getUint32(end+16,true),total=0;
 if(count>2000)throw Error('ไฟล์ Excel มีรายการภายในมากเกินไป');
 for(let i=0;i<count;i++){
  if(p+46>bytes.length||view.getUint32(p,true)!==0x02014b50)throw Error('โครงสร้าง ZIP เสียหาย');
  const method=view.getUint16(p+10,true),size=view.getUint32(p+20,true),unpacked=view.getUint32(p+24,true),nl=view.getUint16(p+28,true),el=view.getUint16(p+30,true),cl=view.getUint16(p+32,true),off=view.getUint32(p+42,true),name=new TextDecoder().decode(bytes.slice(p+46,p+46+nl));
  total+=unpacked;if(total>60000000)throw Error('ข้อมูล Excel หลังขยายใหญ่เกิน 60 MB');
  entries.set(name,{method,size,unpacked,off});p+=46+nl+el+cl;
 }
 async function xml(name){
  const e=entries.get(name);if(!e)return null;const start=e.off+30+view.getUint16(e.off+26,true)+view.getUint16(e.off+28,true);let out=bytes.slice(start,start+e.size);
  if(e.method===8){if(typeof DecompressionStream==='undefined')throw Error('เบราว์เซอร์นี้อ่าน Excel ไม่ได้ กรุณาใช้ Chrome/Edge รุ่นใหม่ หรือนำเข้า JSON ตั้งต้น');try{out=new Uint8Array(await new Response(new Blob([out]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());}catch{throw Error('ไม่สามารถขยายไฟล์ Excel ได้ ใช้ Chrome/Edge รุ่นใหม่ หรือนำเข้า JSON ตั้งต้น');}}else if(e.method!==0)throw Error('ไม่รองรับการบีบอัด Excel นี้');
  if(out.length!==e.unpacked)throw Error('ขนาดข้อมูล Excel ไม่ตรงกับโครงสร้างไฟล์');
  const doc=new DOMParser().parseFromString(new TextDecoder().decode(out),'application/xml');if(doc.querySelector('parsererror'))throw Error('XML ใน Excel เสียหาย');return doc;
 }
 const shared=await xml('xl/sharedStrings.xml'),ss=shared?[...shared.getElementsByTagNameNS('*','si')].map(si=>[...si.getElementsByTagNameNS('*','t')].map(t=>t.textContent).join('')):[];
 const workbook=await xml('xl/workbook.xml'),rels=await xml('xl/_rels/workbook.xml.rels');if(!workbook||!rels)throw Error('ไม่พบ workbook ใน Excel');
 const sheet=[...workbook.getElementsByTagNameNS('*','sheet')].find(s=>s.getAttribute('name')==='Vocabulary');if(!sheet)throw Error('ไม่พบชีต Vocabulary');
 const rid=sheet.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id'),rel=[...rels.getElementsByTagNameNS('*','Relationship')].find(r=>r.getAttribute('Id')===rid);if(!rel)throw Error('ไม่พบข้อมูลชีต');
 const target=rel.getAttribute('Target'),doc=await xml(target.startsWith('/')?target.slice(1):'xl/'+target);if(!doc)throw Error('ไม่พบไฟล์ชีต');
 const rows=[...doc.getElementsByTagNameNS('*','row')].map(row=>{const vals=[];for(const c of row.getElementsByTagNameNS('*','c')){const ref=c.getAttribute('r')||'',letters=ref.match(/[A-Z]+/)?.[0]||'A';let col=0;for(const l of letters)col=col*26+l.charCodeAt(0)-64;const v=c.getElementsByTagNameNS('*','v')[0]?.textContent||'';vals[col-1]=c.getAttribute('t')==='s'?ss[Number(v)]||'':c.getAttribute('t')==='inlineStr'?[...c.getElementsByTagNameNS('*','t')].map(t=>t.textContent).join(''):v;}return vals;});
 if(rows[0]?.[1]!=='คำจีน'||rows[0]?.[2]!=='Pinyin')throw Error('หัวตาราง Vocabulary ไม่ตรงกับไฟล์ต้นแบบ');
 function date(v){if(!v)return '';if(/^\d{4}-/.test(v))return v;if(Number.isFinite(Number(v)))return new Date((Number(v)-25569)*86400000).toISOString();return v;}
 const words=rows.slice(1).filter(r=>r[1]).map(r=>CW.word({id:r[0],hanzi:r[1],pinyin:r[2],zhuyin:r[3],thai:r[4],meaning:r[5],category:r[6],source:r[7],found:date(r[8]),context:r[9],example:r[10],reference:r[11],progress:{reps:Number(r[12])||0,last:date(r[13]),due:date(r[14])}}));
 return {words,notes:'อ่านจากชีต Vocabulary เท่านั้น สูตรและคำสั่งในไฟล์ไม่ได้ถูกเรียกใช้'};
}
root.readXlsx=readXlsx;
})(globalThis);
