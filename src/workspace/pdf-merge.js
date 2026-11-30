import {PDFDocument} from 'pdf-lib';
export async function combinePdfPages(pages){
 if(!pages.length)throw Error('Select at least one page in PDF Pages.');if(pages.length>1000)throw Error('Select at most 1,000 pages per package.');const result=await PDFDocument.create(),opened=new Map();let totalBytes=0;
 for(const page of pages){let input=opened.get(page.bytes);if(!input){totalBytes+=page.bytes.byteLength;if(totalBytes>150*1024*1024)throw Error('Selected source files exceed the 150 MB browser assembly limit.');input=await PDFDocument.load(Uint8Array.from(page.bytes));opened.set(page.bytes,input)}if(!Number.isInteger(page.pageIndex)||page.pageIndex<0||page.pageIndex>=input.getPageCount())throw Error('An attachment page changed. Refresh PDF Pages and select again.');const [copy]=await result.copyPages(input,[page.pageIndex]);result.addPage(copy)}
 return new Blob([await result.save()],{type:'application/pdf'});
}
