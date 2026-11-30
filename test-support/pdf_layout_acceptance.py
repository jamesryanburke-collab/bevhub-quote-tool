"""Synthetic PDF layout and persistence checks; never connects to live customer storage."""
from playwright.sync_api import expect
from pathlib import Path
import json,zipfile,fitz,re

def run(browser,base,password,out):
 ctx=browser.new_context(accept_downloads=True);p=ctx.new_page()
 def login(page):
  page.goto(base);page.get_by_label('Site password').fill(password);page.get_by_role('button',name='Sign in',exact=True).click();page.get_by_role('button',name='Save Quote',exact=True).wait_for()
 def contracts(page):
  page.get_by_role('button',name=re.compile('^Contract Exhibits(?: A–D)?$')).click();return page.frame_locator('iframe')
 def download(page,button,name):
  with page.expect_download() as event:button.click()
  path=out/name;event.value.save_as(path);return path
 login(p)
 data=json.loads((Path(__file__).resolve().parents[1]/'tests/fixtures/legacy-exhibit-hashes.json').read_text())[0]['data']
 data['id']='pdf-layout-synthetic';data['profile']['customer']='Synthetic layout customer'
 data['skus']=[{'name':'Long product SKU name with several wrapped lines '+str(i),'sku':'SKU-'+str(i),'can':'12 oz Sleek aluminum can specification','end':'Approved standard end specification','fill':'355 ml'} for i in range(8)]
 data['materials']=[{'name':name,'owner':'Customer','included':True,'notes':''} for name in ['All ingredients','Cans','Ends / lids','Film','Case labels','Pallets','Slip sheets','Pallet labels','Shrink wrap','Trays','Cartons','Sleeves','Other specialty material']]
 data['materials'].append({'name':'Synthetic legacy scrap clause.','owner':'','included':True,'notes':'Second legacy paragraph.'})
 data['exhibitD']=[{'heading':'Scheduling section '+str(i+1),'text':'The customer’s approved schedule — unchanged wording.\r\n\r\nA separate paragraph remains separate.'} for i in range(7)]
 response=p.evaluate('''async data=>{const r=await fetch('/api/records/client/'+data.id,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});return r.status}''',data);assert response==200
 f=contracts(p);expect(f.locator('#p_customer')).to_have_value(data['profile']['customer']);f.locator('[data-tab=c]').click();f.locator('[data-move-material-terms="13"]').click();expect(f.locator('#includeCTerms')).to_be_checked();expect(f.locator('[data-c-terms=text]')).to_have_value('Synthetic legacy scrap clause.\n\nSecond legacy paragraph.')
 heading='Additional Terms — Scrap Rate';terms='The parties’ agreed scrap rate remains subject to their contract.\n\nSecond paragraph with “approved” language; ≤ 2% is a test value only.'
 f.locator('[data-c-terms=heading]').fill(heading);f.locator('[data-c-terms=text]').fill(terms);f.locator('#saveClient').click();expect(f.locator('#saveStatus')).to_have_text('Saved to shared workspace')
 assert f.locator('.additional-terms').inner_text()==heading+'\n\n'+terms
 assert f.locator('.matrix').get_by_text(heading).count()==0
 backup=download(p,f.locator('#backupClient'),'pdf-layout-backup.zip')
 with zipfile.ZipFile(backup) as z:
  project=json.loads(z.read('BevHub_Project.json'));assert project['cAdditionalTerms']=={'included':True,'heading':heading,'text':terms}
 held=[]
 p.route('**/api/files?**',lambda route:held.append(route) if route.request.method=='GET' else route.continue_())
 p.reload();f=contracts(p);expect(f.locator('#downloadPdf')).to_be_disabled();expect(f.locator('[data-tab=c]')).to_be_disabled()
 for _ in range(100):
  if held:break
  p.wait_for_timeout(20)
 assert held;held[0].continue_();p.unroute('**/api/files?**');expect(f.locator('#saveStatus')).to_have_text('Shared workspace connected');expect(f.locator('#downloadPdf')).to_be_enabled()
 f.locator('[data-tab=c]').click();expect(f.locator('[data-c-terms=text]')).to_have_value(terms)
 # Independent browser confirms persistence in the shared record rather than local state.
 ctx2=browser.new_context();p2=ctx2.new_page();login(p2);f2=contracts(p2);f2.locator('[data-tab=c]').click();expect(f2.locator('[data-c-terms=text]')).to_have_value(terms);ctx2.close()
 pdf=download(p,f.locator('#downloadPdf'),'pdf-layout-exhibits.pdf')
 with fitz.open(pdf) as doc:
  text='\n'.join(page.get_text() for page in doc);assert heading in text and '≤ 2% is a test value only.' in text;assert '?' not in text
  assert len([page for page in doc if 'Responsibility Matrix' in page.get_text()])==1
  assert len([page for page in doc if 'Scheduling section' in page.get_text()])==1
  for page in doc:
   for block in page.get_text('dict')['blocks']:
    for line in block.get('lines',[]):
     for span in line['spans']:
      x0,y0,x1,y1=span['bbox'];assert 50<=x0<=x1<=562,(span,page.number);assert y1<772,(span,page.number)
   # Rules must not pass through any text glyph rectangle.
   for drawing in page.get_drawings():
    for item in drawing['items']:
     if item[0]!='l' or abs(item[1].y-item[2].y)>.1:continue
     rule_y=item[1].y
     for word in page.get_text('words'):assert not(word[1]<rule_y<word[3]),(word,rule_y,page.number)
  for page in doc:
   if any(marker in page.get_text() for marker in ['Responsibility Matrix','Scheduling section','Product Specifications by Contract Period']):page.get_pixmap(matrix=fitz.Matrix(1.3,1.3)).save(out/('pdf-layout-page-'+str(page.number+1)+'.png'))
 package=download(p,f.locator('#downloadZip'),'pdf-layout-package.zip')
 with zipfile.ZipFile(package) as z:
  assert json.loads(z.read('BevHub_Project.json'))['cAdditionalTerms']['text']==terms
  package_pdf=next(n for n in z.namelist() if n.endswith('.pdf') and '/' not in n)
  with fitz.open(stream=z.read(package_pdf),filetype='pdf') as doc:assert heading in '\n'.join(page.get_text() for page in doc)
 # Selecting only C yields its terms; hiding terms retains saved content but omits it from PDFs.
 f.locator('[data-tab=pages]').click()
 for checkbox in f.locator('[data-page-check]').all():
  checkbox.set_checked(checkbox.get_attribute('data-page-check').startswith('C'))
 only_c=download(p,f.locator('#downloadPdf'),'pdf-layout-only-c.pdf')
 with fitz.open(only_c) as doc:assert len(doc)==1 and heading in doc[0].get_text()
 f.locator('[data-tab=c]').click();f.locator('#includeCTerms').uncheck();hidden=download(p,f.locator('#downloadPdf'),'pdf-layout-hidden-terms.pdf')
 with fitz.open(hidden) as doc:assert heading not in '\n'.join(page.get_text() for page in doc)
 f.locator('#includeCTerms').check();expect(f.locator('[data-c-terms=text]')).to_have_value(terms)
 f.locator('#saveClient').click();expect(f.locator('#saveStatus')).to_have_text('Saved to shared workspace')
 f.locator('#projectFile').set_input_files(backup);expect(f.locator('#saveStatus')).to_have_text('Client imported');f.locator('[data-tab=c]').click();expect(f.locator('[data-c-terms=text]')).to_have_value(terms)
 ctx.close();print('PDF layout: wrapped tables, seven-section D, full-width C terms, shared reopen, backup, package and selected C exports passed',flush=True)
