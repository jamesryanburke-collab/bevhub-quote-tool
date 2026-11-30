import {PDFDocument} from 'pdf-lib';
import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {attachmentKey,hasVisibleInk} from '../../shared/contract-package.js';
import {combinePdfPages} from './pdf-merge.js';
export {combinePdfPages};
pdfjs.GlobalWorkerOptions.workerSrc=workerUrl;
const MAX_PAGES=250,MAX_PIXELS=18_000_000;
export const fingerprint=async blob=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()))].map(n=>n.toString(16).padStart(2,'0')).join('');
const hash=async value=>fingerprint(new Blob([value]));
const openPdf=bytes=>pdfjs.getDocument({data:Uint8Array.from(bytes),isEvalSupported:false,stopAtErrors:true,useSystemFonts:true}).promise;
function canvasFor(page,scale){const view=page.getViewport({scale});if(view.width*view.height>MAX_PIXELS)throw Error('Page is too large to preview.');const canvas=document.createElement('canvas');canvas.width=Math.ceil(view.width);canvas.height=Math.ceil(view.height);return {canvas,view}}
export async function renderPdfPage(bytes,index,scale=1){
 const doc=await openPdf(bytes);
 try{const page=await doc.getPage(index+1),{canvas,view}=canvasFor(page,scale);await page.render({canvasContext:canvas.getContext('2d'),viewport:view,background:'rgb(255,255,255)'}).promise;return canvas}finally{await doc.destroy()}
}
async function inspectPdf(bytes){
 const doc=await openPdf(bytes),pages=[];
 try{if(!doc.numPages||doc.numPages>MAX_PAGES)throw Error('An attachment must contain 1–250 pages.');for(let i=0;i<doc.numPages;i++){const page=await doc.getPage(i+1),text=await page.getTextContent();let blank=false;if(!text.items.some(v=>v.str?.trim())){const {canvas,view}=canvasFor(page,.7);await page.render({canvasContext:canvas.getContext('2d',{willReadFrequently:true}),viewport:view,background:'rgb(255,255,255)'}).promise;const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;blank=!hasVisibleInk(pixels);canvas.width=canvas.height=0}pages.push({pageIndex:i,blank});page.cleanup()}return pages}finally{await doc.destroy()}
}
export async function prepareAttachment({name,blob,role}){
 if(blob.size>20*1024*1024)throw Error(name+': attachment exceeds 20 MB.');
 if(!/\.pdf$/i.test(name))throw Error('Add a PDF copy for '+name+' in Exhibit B. The Word original will be retained.');
 try{const bytes=new Uint8Array(await blob.arrayBuffer());await PDFDocument.load(bytes);const sourceId=await hash(role+'\0'+name+'\0'+await fingerprint(blob)),pages=await inspectPdf(bytes);return {name,bytes,sourceId,pages:pages.map(p=>({...p,key:attachmentKey(sourceId,p.pageIndex)}))}}catch(error){throw Error(name+': '+error.message)}
}
