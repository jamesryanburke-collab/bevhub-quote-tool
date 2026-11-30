const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{createHash}=require('node:crypto');
const source=fs.readFileSync(path.join(__dirname,'../public/contracts/index.html'),'utf8');
const fixtures=require('./fixtures/legacy-exhibit-hashes.json');
function pdfContext(data,exhibitTools){
 const context=vm.createContext({data,files:{quote:{name:'synthetic.pdf'},specs:{}},TextEncoder,Blob,exhibitTools,exhibitConfig:()=>exhibitTools.getExhibits(data)});
 vm.runInContext(source.slice(source.indexOf('const pt=612'),source.indexOf('function downloadSelectedPdf')),context);return context;
}
test('Legacy A–D PDF operations stay identical for standard and multipage customers',async()=>{
 const tools=await import('../shared/exhibits.js');
 for(const f of fixtures){const record=structuredClone(f.data),context=pdfContext(record,tools);
  for(const e of tools.defaultExhibits()){
   context.exhibit=e;const pages=vm.runInContext('makeExhibitDoc(exhibit)',context);
   assert.equal(pages.length,f.expected[e.kind].pages,f.name+' '+e.kind);
   assert.equal(createHash('sha256').update(JSON.stringify(pages)).digest('hex'),f.expected[e.kind].sha,f.name+' '+e.kind);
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
