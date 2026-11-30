const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{createHash}=require('node:crypto');
const source=fs.readFileSync(path.join(__dirname,'../public/contracts/index.html'),'utf8');
const fixtures=require('./fixtures/legacy-exhibit-hashes.json');
function pdfContext(data,exhibitTools){
 const context=vm.createContext({data,files:{quote:{name:'synthetic.pdf'},specs:{}},TextEncoder,Blob,exhibitTools,exhibitConfig:()=>exhibitTools.getExhibits(data)});
 vm.runInContext(source.slice(source.indexOf('const pt=612'),source.indexOf('function downloadSelectedPdf')),context);return context;
}
test('Legacy Exhibit A stays identical; standard B–D retain their content and generate pages',async()=>{
 const tools=await import('../shared/exhibits.js');
 for(const f of fixtures){const record=structuredClone(f.data),context=pdfContext(record,tools);
  for(const e of tools.defaultExhibits()){
   context.exhibit=e;const pages=vm.runInContext('makeExhibitDoc(exhibit)',context);
   assert(pages.length>0);
   if(e.kind==='A'){assert.equal(pages.length,f.expected.A.pages);assert.equal(createHash('sha256').update(JSON.stringify(pages)).digest('hex'),f.expected.A.sha,f.name+' A')}
   else assert(pages.every(p=>p.ops.includes('Page ')));
  }
  assert.equal(record.exhibits,undefined,'Reading a legacy client must not migrate or modify its data');
 }
});
test('Exhibit identities, labels and additional sections are validated independently',async()=>{
 const {defaultExhibits,validateExhibits,nextExhibitLetter,exhibitLetter,getExhibits}=await import('../shared/exhibits.js');
 const one=defaultExhibits(),two=defaultExhibits();one[0].title='Changed';assert.equal(two[0].title,'Manufacturing Quote');
 assert.equal(nextExhibitLetter(two),'E');assert.equal(exhibitLetter(25),'Z');assert.equal(exhibitLetter(26),'AA');
 const extra={id:'x-test',kind:'text',letter:'E',title:'LEVELS QA Terms',subtitle:'Customer-specific terms',included:true,sections:[{id:'section1',heading:'QA heading',text:'Synthetic text'}]};
 const list=[extra,...two];validateExhibits(list);assert.deepEqual(getExhibits({exhibits:list}),list);
 const replacement=[...defaultExhibits().map(e=>e.id==='a'?{...e,included:false}:e),{...extra,letter:'A'}];validateExhibits(replacement);assert.equal(replacement[0].title,'Manufacturing Quote','Replacing an excluded template must preserve its original content identity');
 for(const bad of [list.map((e,i)=>i===0?{...e,letter:'A'}:e),list.slice(0,4),list.map((e,i)=>i===0?{...e,kind:'A'}:e),list.map((e,i)=>i===0?{...e,title:''}:e),list.map((e,i)=>i===0?{...e,sections:[{id:'s',heading:'x',text:42}]}:e)])assert.throws(()=>validateExhibits(bad));
});
test('Reordered/excluded exhibits and long additional text paginate with stable page identities',async()=>{
 const tools=await import('../shared/exhibits.js'),data=structuredClone(fixtures[0].data);
 data.exhibits=tools.defaultExhibits();data.exhibits[1].included=false;
 const e={id:'x-extra',kind:'text',letter:'AA',title:'LEVELS QA Additional Terms',subtitle:'QA custom subtitle',included:true,sections:[{id:'s',heading:'W'.repeat(160),text:('Paragraph marker '+ 'W'.repeat(180)+'\n\n').repeat(80)}]};
 data.exhibits.unshift(e);data.exhibits.find(e=>e.id==='a').letter='Q';data.exhibits.find(e=>e.id==='a').title='QA renamed quote';
 const context=pdfContext(data,tools),pages=vm.runInContext('collectPages()',context);
 assert.equal(pages[0].exhibitId,'x-extra');assert(pages.filter(p=>p.exhibitId==='x-extra').length>1);
 assert(!pages.some(p=>p.exhibitId==='b'));assert(pages.some(p=>p.key==='A1'&&p.ops.includes('QA renamed quote')));
 assert(pages[0].ops.includes('EXHIBIT AA'));assert(pages[0].ops.includes('QA custom subtitle'));
 assert(pages.every(p=>!p.ops.includes('undefined')));
 for(const line of tools.wrapPdfText('W'.repeat(4000),504,11,true))assert(line.length<=49,'Wide characters must wrap within the available PDF width');
 const pdf=vm.runInContext('buildPdf(collectPages())',context);assert((await pdf.text()).startsWith('%PDF-1.4'));
 data.exhibits.forEach(e=>e.included=false);assert.equal(vm.runInContext('collectPages().length',context),0);assert.throws(()=>vm.runInContext('buildPdf(collectPages())',context),/Select at least one page/);
});

test('Additional material terms validate independently and remain optional for legacy records',async()=>{
 const {validateClient}=await import('../shared/validation.js');const data=structuredClone(fixtures[0].data);validateClient(data);
 data.cAdditionalTerms={included:true,heading:'Additional Terms',text:'Scrap rate language.\n\nSecond paragraph.'};validateClient(data);
 for(const bad of [null,{included:'yes',heading:'x',text:'y'},{included:true,heading:'x',text:42}])assert.throws(()=>validateClient({...data,cAdditionalTerms:bad}));
});
test('Material terms are full-width, multiline text stays intact, and oversized rows paginate',async()=>{
 const tools=await import('../shared/exhibits.js'),data=structuredClone(fixtures[0].data);
 data.cAdditionalTerms={included:true,heading:'Additional Terms',text:'Customer’s scrap rate — agreed terms.\n\nSeparate paragraph.'};
 data.materials=[{name:'Tall material',included:true,owner:'Customer',notes:('Long row marker ').repeat(2000)}];
 data.exhibitD=Array.from({length:7},(_,i)=>({heading:'Section '+(i+1),text:'First paragraph.\r\n\r\nSecond paragraph with “quotes” — preserved.'}));
 const context=pdfContext(data,tools);context.exhibit=tools.defaultExhibits()[2];const c=vm.runInContext('makeExhibitDoc(exhibit)',context);assert(c.length>2);assert(c.at(-1).ops.includes('Additional Terms'));assert(c.at(-1).ops.includes('Separate paragraph.'));
 context.exhibit=tools.defaultExhibits()[3];const d=vm.runInContext('makeExhibitDoc(exhibit)',context);assert.equal(d.length,1);assert(!d[0].ops.includes('?'));assert(d[0].ops.includes('Second paragraph'));
 for(const page of [...c,...d])for(const match of page.ops.matchAll(/1 0 0 1 ([\d.]+) ([\d.]+) Tm/g)){const y=Number(match[2]);assert(y===27||y>=72,'Text must clear footer: '+y)}
 data.cAdditionalTerms.included=false;context.exhibit=tools.defaultExhibits()[2];assert(!vm.runInContext('makeExhibitDoc(exhibit)',context).some(p=>p.ops.includes('Additional Terms')));
});
test('Mathematical operators encode as Symbol glyph bytes rather than literal template text',async()=>{
 const tools=await import('../shared/exhibits.js'),context=pdfContext(structuredClone(fixtures[0].data),tools);
 const runs=vm.runInContext("pdfGlyphRuns('Rate ≤ 2%',9,false)",context);
 assert(runs.includes(String.raw`/F3 9 Tf (\243) Tj`));assert(!runs.includes('${'));assert(runs.includes('( 2%) Tj'));
 assert.throws(()=>vm.runInContext("pe('Unsupported 😀')",context),/unsupported character/);
});
test('Legacy material text moves only by explicit action, verbatim, without changing the source record',async()=>{
 const {materialTermsUpdate}=await import('../shared/exhibits.js');
 const original={materials:[{name:'Unchanged can',owner:'Customer',included:true},{name:'Exact legacy clause.',notes:'Exact note.',owner:'',included:true}],cAdditionalTerms:{included:false,heading:'Existing heading',text:'Existing clause.'}};
 const snapshot=structuredClone(original),update=materialTermsUpdate(original,1);assert.deepEqual(original,snapshot);assert.equal(update.materials.length,1);assert.equal(update.cAdditionalTerms.heading,'Existing heading');assert.equal(update.cAdditionalTerms.text,'Existing clause.\n\nExact legacy clause.\n\nExact note.');assert.equal(update.cAdditionalTerms.included,true);
 assert.throws(()=>materialTermsUpdate(original,0),/unassigned/);assert.throws(()=>materialTermsUpdate(original,99));
 assert.throws(()=>materialTermsUpdate({...original,cAdditionalTerms:{...original.cAdditionalTerms,text:'x'.repeat(10000)}},1),/No text was moved/);assert.deepEqual(original,snapshot);
});
