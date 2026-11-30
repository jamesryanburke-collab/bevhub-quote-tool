import {PDFDocument} from 'pdf-lib';
export async function combinePdfPages(pages){
 if(!pages.length)throw Error('Select at least one page in PDF Pages.');if(pages.length>1000)throw Error('Select at most 1,000 pages per package.');
 const result=await PDFDocument.create(),groups=new Map(),ordered=[];let totalBytes=0;
 for(const [position,page] of pages.entries()){
  let group=groups.get(page.bytes);
  if(!group){totalBytes+=page.bytes.byteLength;if(totalBytes>150*1024*1024)throw Error('Selected source files exceed the 150 MB browser assembly limit.');group={input:await PDFDocument.load(Uint8Array.from(page.bytes)),indices:[],positions:[]};groups.set(page.bytes,group)}
  if(!Number.isInteger(page.pageIndex)||page.pageIndex<0||page.pageIndex>=group.input.getPageCount())throw Error('An attachment page changed. Refresh PDF Pages and select again.');group.indices.push(page.pageIndex);group.positions.push(position);
 }
 // Copy each source in one operation so shared images/fonts are embedded once, not once per page.
 for(const group of groups.values()){const copies=await result.copyPages(group.input,group.indices);copies.forEach((page,i)=>ordered[group.positions[i]]=page)}
 for(const page of ordered)result.addPage(page);
 return new Blob([await result.save()],{type:'application/pdf'});
}
