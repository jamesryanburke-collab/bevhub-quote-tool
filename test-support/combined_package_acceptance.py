"""Synthetic combined-export workflow. Only isolated loopback records and generated attachments."""
from playwright.sync_api import expect
from pathlib import Path
import json,re,zipfile,fitz,hashlib

def run(browser,base,password,out):
 ctx=browser.new_context(accept_downloads=True,viewport={'width':1440,'height':1100});p=ctx.new_page();alerts=[];errors=[]
 p.on('dialog',lambda d:(alerts.append(d.message),d.accept()));p.on('pageerror',lambda e:errors.append(str(e)))
 def login(page):
  page.goto(base);page.get_by_label('Site password').fill(password);page.get_by_role('button',name='Sign in',exact=True).click();page.get_by_role('button',name='Save Quote',exact=True).wait_for()
 def contracts(page):page.get_by_role('button',name=re.compile('^Contract Exhibits(?: A–D)?$')).click();return page.frame_locator('iframe')
 def download(page,button,name):
  with page.expect_download(timeout=90000) as event:button.click()
  path=out/name;event.value.save_as(path);return path
 def ready(frame):
  expect(frame.locator('#editor [role=status]')).to_have_count(0,timeout=90000);assert not frame.locator('#editor [role=alert]').count(),frame.locator('#editor').inner_text()
 def text(path):
  with fitz.open(path) as doc:return [page.get_text() for page in doc]
 def make_pdf(path,markers):
  doc=fitz.open()
  for marker in markers:
   page=doc.new_page()
   if marker:page.insert_text((72,100),marker,fontsize=14)
  doc.save(path);doc.close()
 quote=out/'combined-quote.pdf';spec=out/'Synthetic.pdf';word=out/'Original.docx';copy=out/'approved-copy.pdf'
 make_pdf(quote,['QUOTE_FIRST_MARKER',None,'QUOTE_LAST_MARKER']);make_pdf(spec,['SPEC_FIRST_MARKER','SPEC_LAST_MARKER']);make_pdf(copy,['WORD_COPY_FIRST_MARKER','WORD_COPY_LAST_MARKER'])
 with zipfile.ZipFile(word,'w') as z:
  z.writestr('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/></Types>');z.writestr('word/document.xml','<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Synthetic Word original</w:t></w:r></w:p></w:body></w:document>')
 login(p);data=json.loads((Path(__file__).resolve().parents[1]/'tests/fixtures/legacy-exhibit-hashes.json').read_text())[0]['data'];data['id']='combined-synthetic-qa';data['profile']['customer']='Combined export QA'
 assert p.evaluate('''async data=>{const r=await fetch('/api/records/client/'+data.id,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});return r.status}''',data)==200
 p.evaluate("sessionStorage.setItem('bevhub-contract-active-v1','combined-synthetic-qa')");f=contracts(p);expect(f.locator('#p_customer')).to_have_value('Combined export QA')
 f.locator('[data-tab=a]').click();f.locator('#quoteFile').set_input_files(quote);expect(f.locator('#saveStatus')).to_have_text('Attachments saved to shared workspace')
 f.locator('[data-tab=b]').click();f.locator('#specFiles').set_input_files(spec);expect(f.locator('#saveStatus')).to_have_text('Attachments saved to shared workspace')
 f.locator('[data-tab=pages]').click();ready(f);assert f.locator('[data-attachment-page]').count()==5
 blank=f.locator('.page-opt').filter(has_text='Blank page (unchecked by default)');assert blank.count()==1;expect(blank.locator('input')).not_to_be_checked()
 # Preview uses a white canvas and remains available even for an excluded page.
 blank.get_by_role('button',name='View page').click();expect(f.locator('#packagePageImage')).to_have_attribute('src',re.compile('^data:image/png'),timeout=30000);f.locator('#closePackagePagePreview').click()
 combined=download(p,f.locator('#downloadCombined'),'combined-full.pdf');pages=text(combined);assert len(pages)==8,pages
 for index,marker in [(0,'EXHIBIT A'),(1,'QUOTE_FIRST_MARKER'),(2,'QUOTE_LAST_MARKER'),(3,'Exhibit B'),(4,'SPEC_FIRST_MARKER'),(5,'SPEC_LAST_MARKER'),(6,'EXHIBIT C'),(7,'EXHIBIT D')]:assert marker in pages[index],(index,marker,pages[index])
 with fitz.open(quote) as source,fitz.open(combined) as merged:
  for a,b in [(0,1),(2,2)]:assert source[a].get_pixmap().samples==merged[b].get_pixmap().samples
 # Explicitly remove an attachment page and an exhibit page.
 spec_last=f.locator('.page-opt').filter(has_text='Synthetic.pdf — Page 2').locator('input');spec_last.uncheck();f.locator('[data-page-check="D1"]').uncheck()
 selected=download(p,f.locator('#downloadCombined'),'combined-selected.pdf');selected_text=' '.join(text(selected));assert len(text(selected))==6;assert 'SPEC_LAST_MARKER' not in selected_text and 'EXHIBIT D' not in selected_text
 blank.locator('input').check();with_blank=download(p,f.locator('#downloadCombined'),'combined-explicit-blank.pdf');assert len(text(with_blank))==7
 f.locator('#saveClient').click();expect(f.locator('#saveStatus')).to_have_text('Saved to shared workspace')
 other=browser.new_context(accept_downloads=True);p2=other.new_page();login(p2);p2.evaluate("sessionStorage.setItem('bevhub-contract-active-v1','combined-synthetic-qa')");f2=contracts(p2);f2.locator('[data-tab=pages]').click();ready(f2);expect(f2.locator('.page-opt').filter(has_text='Blank page (unchecked by default)').locator('input')).to_be_checked();expect(f2.locator('.page-opt').filter(has_text='Synthetic.pdf — Page 2').locator('input')).not_to_be_checked();other.close()
 # No automatic Word rendering: require a separately approved PDF copy and keep the original.
 f.locator('[data-tab=b]').click();f.locator('#specFiles').set_input_files(word);expect(f.locator('#saveStatus')).to_have_text('Attachments saved to shared workspace');f.locator('[data-tab=pages]').click();expect(f.locator('#editor [role=alert]')).to_contain_text('Add a PDF copy',timeout=30000)
 f.locator('[data-tab=b]').click();f.locator('[data-add-spec-pdf]').click();f.locator('#specPdfCopy').set_input_files(copy);expect(f.locator('#saveStatus')).to_have_text('PDF copy saved; Word original kept',timeout=30000)
 f.locator('[data-tab=pages]').click();ready(f);assert f.locator('[data-attachment-page]').count()==7;assert f.locator('.page-opt').filter(has_text='PDF copy of Word').count()==2
 final=download(p,f.locator('#downloadCombined'),'combined-with-word-copy.pdf');full_text=' '.join(text(final));assert 'WORD_COPY_FIRST_MARKER' in full_text and 'WORD_COPY_LAST_MARKER' in full_text
 package=download(p,f.locator('#downloadZip'),'combined-package.zip');backup=download(p,f.locator('#backupClient'),'combined-backup.zip')
 with zipfile.ZipFile(package) as z:
  assert 'Combined_Contract_Package.pdf' in z.namelist() and 'Combined_Page_Index.json' in z.namelist();index=json.loads(z.read('Combined_Page_Index.json'));assert len(index)==len(text(final));assert any(v['pdfCopyOfWord'] for v in index)
  for path in [quote,spec,word]:assert any(z.read(n)==path.read_bytes() for n in z.namelist() if n.startswith('Source_Documents/'))
 with zipfile.ZipFile(backup) as z:
  record=json.loads(z.read('BevHub_Project.json'));metadata=record['specificationPdfCopies']['Original.docx'];assert metadata['sourceSha256']==hashlib.sha256(word.read_bytes()).hexdigest();assert metadata['pdfSha256']==hashlib.sha256(copy.read_bytes()).hexdigest();assert record['attachmentPageSelections']
 f.locator('#projectFile').set_input_files(backup);expect(f.locator('#saveStatus')).to_have_text('Client imported',timeout=30000);f.locator('[data-tab=pages]').click();ready(f);expect(f.locator('.page-opt').filter(has_text='Synthetic.pdf — Page 2').locator('input')).not_to_be_checked()
 f.locator('#selectNone').click();f.locator('#downloadCombined').click();expect(f.locator('#saveStatus')).to_contain_text('Select at least one page');f.locator('#selectAll').click();assert all(node.is_checked() for node in f.locator('[data-page-check]').all())
 # A file edit from another client must not export the stale locally loaded source bytes.
 known=p.evaluate("[...window.BevHubWorkspace.attachmentVersions.entries()].find(([key])=>key.startsWith(sessionStorage.getItem('bevhub-contract-active-v1')+':')&&key.endsWith(':spec:Synthetic.pdf'))")
 assert known
 response=p.evaluate("""async input=>{const query=new URLSearchParams({client:input.key.split(':')[0],key:'spec:Synthetic.pdf',name:'Synthetic.pdf'});const response=await fetch('/api/files?'+query,{method:'POST',headers:{'Content-Type':'application/pdf','If-Match':String(input.revision)},body:new Uint8Array(input.bytes)});return response.status}""",{'key':known[0],'revision':known[1],'bytes':list(spec.read_bytes())});assert response==200,response
 f.locator('#downloadCombined').click();expect(f.locator('#saveStatus')).to_contain_text('Attachments changed');f.locator('#reloadShared').click();expect(f.locator('#saveStatus')).to_have_text('Shared clients reloaded');f.locator('[data-tab=pages]').click();ready(f)
 # Replacing the original Word source invalidates its old PDF copy rather than silently using stale pages.
 word.write_bytes(word.read_bytes()+b'changed-source');f.locator('[data-tab=b]').click();f.locator('#specFiles').set_input_files(word);expect(f.locator('#saveStatus')).to_have_text('Attachments saved to shared workspace');f.locator('[data-tab=pages]').click();expect(f.locator('#editor [role=alert]')).to_contain_text('out of date',timeout=30000)
 assert not errors,errors
 ctx.close();print('Combined package: ordered PDF pages, blank defaults/override, previews, per-page exclusions, cross-browser reopen, approved Word PDF copies, source checksums, backup restore and stale-copy rejection passed',flush=True)
