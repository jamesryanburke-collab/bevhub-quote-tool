// Pure page-selection/order helpers. Original customer records and attachment bytes are not mutated.
export function validateAttachmentSelections(value){
 if(value===undefined)return;
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length>2000)throw Error('Invalid attachment page selections.');
 for(const [key,selected] of Object.entries(value))if(!/^attachment:[a-f0-9]{64}:\d{1,5}$/.test(key)||typeof selected!=='boolean')throw Error('Invalid attachment page selection.');
}
export function orderedSpecificationNames(names,skus=[]){
 const normalize=s=>String(s).normalize('NFKD').replace(/\.[^.]+$/,'').replace(/[^a-z0-9]/gi,'').toLowerCase();
 const rank=name=>{const base=normalize(name),found=skus.findIndex(s=>normalize(s.name)&&base.startsWith(normalize(s.name)));return found<0?skus.length:found};
 return names.map((name,index)=>({name,index})).sort((a,b)=>rank(a.name)-rank(b.name)||a.index-b.index).map(v=>v.name);
}
export function orderedPackagePages(exhibits,generated,attachments){
 return exhibits.filter(e=>e.included).flatMap(e=>[...generated.filter(p=>p.exhibitId===e.id),...attachments.filter(p=>p.exhibitId===e.id)]);
}
export function attachmentSelected(page,preferences={}){return Object.prototype.hasOwnProperty.call(preferences,page.key)?preferences[page.key]:!page.blank}
export function attachmentKey(sourceId,index){if(!/^[a-f0-9]{64}$/.test(sourceId)||!Number.isInteger(index)||index<0||index>99998)throw Error('Invalid attachment page identity.');return 'attachment:'+sourceId+':'+(index+1)}

export function hasVisibleInk(pixels){for(let i=0;i<pixels.length;i+=4)if(pixels[i+3]&&Math.min(pixels[i],pixels[i+1],pixels[i+2])<250)return true;return false}
export function validateSpecificationPdfCopies(value){
 if(value===undefined)return;
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length>1000)throw Error('Invalid specification PDF copies.');
 const name=s=>typeof s==='string'&&s.length<=255&&!/[<>:"/\\|?*\x00-\x1f]/.test(s);
 for(const [word,copy] of Object.entries(value))if(!name(word)||!/^.+\.docx$/i.test(word)||!copy||typeof copy!=='object'||Array.isArray(copy)||!name(copy.pdfName)||!/^.+\.pdf$/i.test(copy.pdfName)||![/^[a-f0-9]{64}$/.test(copy.sourceSha256),/^[a-f0-9]{64}$/.test(copy.pdfSha256)].every(Boolean))throw Error('Invalid specification PDF copy.');
 const names=Object.values(value).map(v=>v.pdfName);if(new Set(names).size!==names.length)throw Error('Each Word specification needs its own PDF copy.');
}
export function specificationSources(names,skus,copies={}){
 const linked=new Set(names.filter(n=>/\.docx$/i.test(n)).map(n=>copies[n]?.pdfName).filter(Boolean));
 return orderedSpecificationNames(names,skus).filter(n=>!linked.has(n)).map(name=>({name,word:/\.docx$/i.test(name),copy:/\.docx$/i.test(name)?copies[name]:null}));
}
