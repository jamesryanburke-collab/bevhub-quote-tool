// Customer-owned exhibit metadata. Template identities stay stable when labels/order change.
export const BASE_EXHIBITS = Object.freeze([
 Object.freeze({id:'a',kind:'A',letter:'A',title:'Manufacturing Quote',subtitle:'',included:true}),
 Object.freeze({id:'b',kind:'B',letter:'B',title:'Product Specifications and Volume Commitments',subtitle:'',included:true}),
 Object.freeze({id:'c',kind:'C',letter:'C',title:'Product Supplies and Miscellaneous Supplies',subtitle:'',included:true}),
 Object.freeze({id:'d',kind:'D',letter:'D',title:'PRODUCTION SCHEDULING; SHIPPING AND HANDLING',subtitle:'',included:true})
]);
export function defaultExhibits(){return BASE_EXHIBITS.map(e=>({...e}))}
export function getExhibits(client){return client.exhibits??defaultExhibits()}
export function isDefaultHeading(exhibit){const base=BASE_EXHIBITS.find(e=>e.kind===exhibit.kind);return !!base&&['letter','title','subtitle'].every(key=>exhibit[key]===base[key])}
export function isDefaultConfiguration(client){const list=getExhibits(client);return list.length===4&&list.every((e,i)=>e.id===BASE_EXHIBITS[i].id&&e.kind===BASE_EXHIBITS[i].kind&&e.included&&isDefaultHeading(e))}
export function exhibitLetter(index){let result='';for(let n=index+1;n>0;n=Math.floor((n-1)/26))result=String.fromCharCode(65+(n-1)%26)+result;return result}
export function nextExhibitLetter(list){const used=new Set(list.map(e=>e.letter.toUpperCase()));for(let i=list.length;i<10000;i++){const letter=exhibitLetter(i);if(!used.has(letter))return letter}throw Error('No available exhibit letter.')}
export function validateExhibits(list){
 const fail=message=>{throw Error(message)};
 if(!Array.isArray(list)||list.length<4||list.length>50)fail('A contract must retain its four original templates and may have up to 50 exhibits. Exclude templates you do not need.');
 const ids=new Set(),letters=new Set(),kinds=new Set();
 for(const e of list){
  if(!e||typeof e!=='object'||Array.isArray(e)||typeof e.id!=='string'||!(/^(?:[abcd]|x-[a-zA-Z0-9-]{1,70})$/).test(e.id)||ids.has(e.id))fail('Exhibits must have unique, stable identifiers.');
  ids.add(e.id);
  if(typeof e.letter!=='string'||!(/^[A-Za-z0-9][A-Za-z0-9 .-]{0,11}$/).test(e.letter)||e.letter!==e.letter.trim()||(e.included&&letters.has(e.letter.toUpperCase())))fail('Included exhibits must use a unique exhibit letter or short label (up to 12 letters, numbers, spaces, dots or dashes).');
  if(e.included)letters.add(e.letter.toUpperCase());
  for(const [key,max] of [['title',120],['subtitle',160]])if(typeof e[key]!=='string'||e[key].length>max||(key==='title'&&!e[key].trim()))fail('Each exhibit needs a title (up to 120 characters) and a subtitle of at most 160 characters.');
  if(typeof e.included!=='boolean')fail('Exhibit inclusion must be true or false.');
  if(e.kind==='text'){
   if(!e.id.startsWith('x-')||!Array.isArray(e.sections)||e.sections.length>100)fail('Additional exhibits need a valid section list (up to 100 sections).');
   const sections=new Set();
   for(const section of e.sections){
    if(!section||typeof section.id!=='string'||!(/^[a-zA-Z0-9-]{1,80}$/).test(section.id)||sections.has(section.id)||typeof section.heading!=='string'||section.heading.length>160||typeof section.text!=='string'||section.text.length>100000)fail('Sections need unique identifiers, headings up to 160 characters and text up to 100,000 characters.');
    sections.add(section.id);
   }
  }else{
   if(!['A','B','C','D'].includes(e.kind)||e.id!==e.kind.toLowerCase()||kinds.has(e.kind))fail('Original template identities cannot be changed or duplicated.');
   kinds.add(e.kind);
  }
 }
 if(kinds.size!==4)fail('Keep the four original templates; use Include to exclude them from a package.');
 return list;
}

// PDF headings/extra exhibits use the same built-in Helvetica as the legacy PDF writer.
const WIDTHS=[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
const BOLD_WIDTHS=[278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];
const EXTENDED_WIDTHS={"≤":[549,549],"≥":[549,549],"≠":[549,549],"≈":[549,549],"−":[549,549],"€":[278,278],"‚":[278,278],"ƒ":[278,278],"„":[278,278],"…":[278,278],"†":[278,278],"‡":[278,278],"ˆ":[278,278],"‰":[278,278],"Š":[278,278],"‹":[278,278],"Œ":[278,278],"Ž":[278,278],"‘":[278,278],"’":[278,278],"“":[278,278],"”":[278,278],"•":[278,278],"–":[278,278],"—":[278,278],"˜":[278,278],"™":[278,278],"š":[278,278],"›":[278,278],"œ":[278,278],"ž":[278,278],"Ÿ":[278,278]," ":[278,278],"¡":[333,333],"¢":[556,556],"£":[556,556],"¤":[556,556],"¥":[556,556],"¦":[260,280],"§":[556,556],"¨":[333,333],"©":[737,737],"ª":[370,370],"«":[556,556],"¬":[584,584],"­":[333,333],"®":[737,737],"¯":[333,333],"°":[400,400],"±":[584,584],"²":[333,333],"³":[333,333],"´":[333,333],"µ":[556,611],"¶":[537,556],"·":[278,278],"¸":[333,333],"¹":[333,333],"º":[365,365],"»":[556,556],"¼":[834,834],"½":[834,834],"¾":[834,834],"¿":[611,611],"À":[667,722],"Á":[667,722],"Â":[667,722],"Ã":[667,722],"Ä":[667,722],"Å":[667,722],"Æ":[1000,1000],"Ç":[722,722],"È":[667,667],"É":[667,667],"Ê":[667,667],"Ë":[667,667],"Ì":[278,278],"Í":[278,278],"Î":[278,278],"Ï":[278,278],"Ð":[722,722],"Ñ":[722,722],"Ò":[778,778],"Ó":[778,778],"Ô":[778,778],"Õ":[778,778],"Ö":[778,778],"×":[584,584],"Ø":[778,778],"Ù":[722,722],"Ú":[722,722],"Û":[722,722],"Ü":[722,722],"Ý":[667,667],"Þ":[667,667],"ß":[611,611],"à":[556,556],"á":[556,556],"â":[556,556],"ã":[556,556],"ä":[556,556],"å":[556,556],"æ":[889,889],"ç":[500,556],"è":[556,556],"é":[556,556],"ê":[556,556],"ë":[556,556],"ì":[278,278],"í":[278,278],"î":[278,278],"ï":[278,278],"ð":[556,611],"ñ":[556,611],"ò":[556,611],"ó":[556,611],"ô":[556,611],"õ":[556,611],"ö":[556,611],"÷":[584,584],"ø":[611,611],"ù":[556,611],"ú":[556,611],"û":[556,611],"ü":[556,611],"ý":[500,556],"þ":[556,611],"ÿ":[500,556]};
export function wrapPdfText(value,width,size,bold=false){
 const text=String(value??'').normalize('NFC').replace(/\r\n?|\u2028|\u2029/g,'\n').replace(/\t/g,'    ');
 const measure=s=>[...s].reduce((n,c)=>n+((bold?BOLD_WIDTHS:WIDTHS)[c.charCodeAt(0)-32]??EXTENDED_WIDTHS[c]?.[bold?1:0]??556)*size/1000,0),lines=[];
 for(const paragraph of text.replace(/\r\n?/g,'\n').split('\n')){
  let line='';const words=paragraph.split(/\s+/).filter(Boolean);
  if(!words.length){lines.push('');continue}
  for(let word of words){
   if(line&&measure(line+' '+word)>width){lines.push(line);line=''}
   while(measure(word)>width){let cut=1;while(cut<word.length&&measure(word.slice(0,cut+1))<=width)cut++;lines.push(word.slice(0,cut));word=word.slice(cut)}
   if(word)line=line?line+' '+word:word;
  }
  if(line)lines.push(line);
 }
 return lines;
}

// Explicit, reversible editor action for legacy clients that stored clauses as custom materials.
// Reading or exporting a saved client never moves its content automatically.
export function materialTermsUpdate(client,index){
 const material=client.materials?.[index];
 if(!Number.isInteger(index)||!material||!material.included||material.owner)throw Error('Choose an included, unassigned text material to move.');
 const existing=client.cAdditionalTerms||{included:false,heading:'Additional Terms',text:''};
 const text=[existing.text,material.name,material.notes].filter(Boolean).join('\n\n');
 if(text.length>10000)throw Error('Additional Terms must be at most 10,000 characters. No text was moved.');
 return {materials:client.materials.filter((_,i)=>i!==index),cAdditionalTerms:{...existing,included:true,text}};
}
