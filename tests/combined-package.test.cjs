const {test}=require('node:test'),assert=require('node:assert/strict');
test('Combined pages follow exhibit order, attaching sources to the right exhibit and honoring exclusions',async()=>{
 const {orderedPackagePages,orderedSpecificationNames,specificationSources}=await import('../shared/contract-package.js');
 const exhibits=[{id:'d',included:true},{id:'b',included:false},{id:'a',included:true},{id:'c',included:true}],generated=['a','b','c','d'].map(exhibitId=>({key:exhibitId+'1',exhibitId})),sources=[{key:'quote1',exhibitId:'a'},{key:'spec1',exhibitId:'b'}];
 assert.deepEqual(orderedPackagePages(exhibits,generated,sources).map(p=>p.key),['d1','a1','quote1','c1']);
 const names=['Vanilla.docx','Chocolate.pdf','Vanilla.print.pdf','Other.pdf'];assert.deepEqual(orderedSpecificationNames(names,[{name:'Chocolate'},{name:'Vanilla'}]),['Chocolate.pdf','Vanilla.docx','Vanilla.print.pdf','Other.pdf']);
 const copy={pdfName:'Vanilla.print.pdf'};assert.deepEqual(specificationSources(names,[{name:'Chocolate'},{name:'Vanilla'}],{'Vanilla.docx':copy}),[{name:'Chocolate.pdf',word:false,copy:null},{name:'Vanilla.docx',word:true,copy},{name:'Other.pdf',word:false,copy:null}]);assert.equal(names.length,4);
});
test('Blank pages default off, visible content defaults on, and explicit choices override either default',async()=>{
 const {attachmentSelected,attachmentKey,validateAttachmentSelections,hasVisibleInk}=await import('../shared/contract-package.js'),key=attachmentKey('a'.repeat(64),0);
 assert.equal(attachmentSelected({key,blank:true}),false);assert.equal(attachmentSelected({key,blank:false}),true);assert.equal(attachmentSelected({key,blank:true},{[key]:true}),true);assert.equal(attachmentSelected({key,blank:false},{[key]:false}),false);
 validateAttachmentSelections({[key]:true});for(const bad of [null,[],{other:true},{[key]:'yes'}])assert.throws(()=>validateAttachmentSelections(bad));assert.throws(()=>attachmentKey('bad',0));assert.throws(()=>attachmentKey('a'.repeat(64),-1));
 assert.equal(hasVisibleInk(new Uint8ClampedArray([255,255,255,255,0,0,0,0])),false);assert.equal(hasVisibleInk(new Uint8ClampedArray([249,249,249,255])),true);assert.equal(hasVisibleInk(new Uint8ClampedArray([255,255,0,255])),true);
});
test('PDF-copy metadata requires separate bounded names and content fingerprints',async()=>{
 const {validateSpecificationPdfCopies}=await import('../shared/contract-package.js');const good={'Original.docx':{pdfName:'Original.print.pdf',sourceSha256:'b'.repeat(64),pdfSha256:'c'.repeat(64)}};validateSpecificationPdfCopies(good);
 for(const bad of [null,[],{'Original.docx':{}},{'Original.docx':{...good['Original.docx'],pdfSha256:'bad'}},{'../Original.docx':good['Original.docx']},{'One.docx':good['Original.docx'],'Two.docx':good['Original.docx']}])assert.throws(()=>validateSpecificationPdfCopies(bad));
});
test('PDF assembly preserves page dimensions, rotation, requested order and duplicate selections',async()=>{
 const {PDFDocument,degrees}=require('pdf-lib'),{combinePdfPages}=await import('../src/workspace/pdf-merge.js'),one=await PDFDocument.create(),two=await PDFDocument.create();one.addPage([300,500]);one.addPage([400,600]).setRotation(degrees(90));two.addPage([200,700]);const a=await one.save(),b=await two.save();
 const result=await PDFDocument.load(await (await combinePdfPages([{bytes:a,pageIndex:1},{bytes:b,pageIndex:0},{bytes:a,pageIndex:0},{bytes:a,pageIndex:1}])).arrayBuffer());assert.deepEqual(result.getPages().map(p=>[p.getWidth(),p.getHeight(),p.getRotation().angle]),[[400,600,90],[200,700,0],[300,500,0],[400,600,90]]);
 await assert.rejects(()=>combinePdfPages([]),/Select at least one/);await assert.rejects(()=>combinePdfPages([{bytes:a,pageIndex:2}]),/page changed/);await assert.rejects(()=>combinePdfPages([{bytes:new Uint8Array([1,2]),pageIndex:0}]));
});
test('Client validation accepts legacy records and round-trips optional PDF selections/copy metadata',async()=>{
 const {validateClient}=await import('../shared/validation.js'),data=structuredClone(require('./fixtures/legacy-exhibit-hashes.json')[0].data);validateClient(data);data.attachmentPageSelections={['attachment:'+'e'.repeat(64)+':2']:false};data.specificationPdfCopies={'Original.docx':{pdfName:'Original.print.pdf',sourceSha256:'a'.repeat(64),pdfSha256:'b'.repeat(64)}};validateClient(data);assert.deepEqual(validateClient(JSON.parse(JSON.stringify(data))),data);assert.throws(()=>validateClient({...data,attachmentPageSelections:{invalid:true}}));
});

test('Assembly reuses shared source images across pages rather than multiplying embedded resources',async()=>{
 const {PDFDocument,PDFRawStream,PDFName}=require('pdf-lib'),{combinePdfPages}=await import('../src/workspace/pdf-merge.js'),source=await PDFDocument.create();
 const image=await source.embedPng(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAACXBIWXMAAA7EAAAOxAGVKw4bAAAADklEQVR4nGP4DwYMEAoAU7oL9ZisIGcAAAAASUVORK5CYII=','base64'));for(let i=0;i<12;i++)source.addPage([300,500]).drawImage(image,{x:20,y:20,width:40,height:40});const bytes=await source.save();
 const countImages=doc=>doc.context.enumerateIndirectObjects().filter(([,obj])=>obj instanceof PDFRawStream&&obj.dict.get(PDFName.of('Subtype'))?.toString()==='/Image').length;
 const original=await PDFDocument.load(bytes),result=await PDFDocument.load(await (await combinePdfPages(Array.from({length:12},(_,pageIndex)=>({bytes,pageIndex})))).arrayBuffer());assert.equal(result.getPageCount(),12);assert.equal(countImages(result),countImages(original));
});
