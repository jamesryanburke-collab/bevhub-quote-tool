from playwright.sync_api import expect
from pathlib import Path
import json,re,zipfile,fitz

def run(browser,base,password,out):
 ctx=browser.new_context(accept_downloads=True,viewport={'width':1440,'height':1100});p=ctx.new_page();errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)));p.on('dialog',lambda d:d.accept())
 def login(page):
  page.goto(base);page.get_by_label('Site password').fill(password);page.get_by_role('button',name='Sign in',exact=True).click();page.get_by_role('button',name='Save Quote',exact=True).wait_for()
 def api(page,route,method='GET',body=None):
  return page.evaluate('''async args=>{const r=await fetch('/api/'+args.route,{method:args.method,headers:{'Content-Type':'application/json'},...(args.body===null?{}:{body:JSON.stringify(args.body)})});return {status:r.status,body:await r.json()}}''',{'route':route,'method':method,'body':body})
 def records(page):return api(page,'records/client')['body']
 def contracts(page):page.get_by_role('button',name=re.compile('^Contract Exhibits(?: A–D)?$')).click();return page.frame_locator('iframe')
 def download(page,button,path):
  with page.expect_download(timeout=60000) as dl:button.click()
  dl.value.save_as(path)
 def pdf_text(path):
  with fitz.open(path) as doc:return [page.get_text() for page in doc]
 def save(frame):frame.locator('#saveClient').click();expect(frame.locator('#saveStatus')).to_have_text('Saved to shared workspace')
 login(p)
 legacy=json.loads((Path(__file__).resolve().parents[1]/'tests/fixtures/legacy-exhibit-hashes.json').read_text())[0]['data'];legacy['id']='exhibit-legacy-qa';legacy['profile']['customer']='Existing A-D QA'
 assert api(p,'records/client/'+legacy['id'],'PUT',legacy)['status']==200
 f=contracts(p);expect(f.locator('#p_customer')).to_have_value('Existing A-D QA')
 assert f.locator('#tabs [data-exhibit-nav]').all_text_contents()==['Exhibit A','Exhibit B','Exhibit C','Exhibit D']
 download(p,f.locator('#downloadPdf'),out/'legacy-exhibits.pdf');legacy_pdf=' '.join(pdf_text(out/'legacy-exhibits.pdf'))
 for text in ['EXHIBIT A','Exhibit B','EXHIBIT C','EXHIBIT D','Synthetic approved text for regression testing only.']:assert text in legacy_pdf,text
 assert 'exhibits' not in next(c for c in records(p) if c['id']==legacy['id'])
 f.locator('[data-tab=clients]').click();f.locator('#newClient').click();expect(f.locator('#p_customer')).to_have_value('')
 f.locator('#p_customer').fill('LEVELS QA');f.locator('#p_legalName').fill('LEVELS Synthetic LLC');f.locator('#p_annualCases').fill('500000');save(f)
 levels=next(c for c in records(p) if c['profile']['customer']=='LEVELS QA');assert [e['letter'] for e in levels['exhibits']]==list('ABCD')
 f.locator('#editExhibits').click();settings=f.locator('#exhibitSettings');expect(settings).to_be_visible()
 settings.locator('#letter_b').fill('A');settings.locator('#applyExhibitSettings').click();expect(settings.locator('#exhibitSettingsError')).to_contain_text('unique exhibit letter')
 assert next(c for c in records(p) if c['id']==levels['id'])['exhibits'][1]['letter']=='B'
 settings.locator('#letter_b').fill('B');settings.locator('#letter_a').fill('Q');settings.locator('#title_a').fill('LEVELS Approved Quote');settings.locator('#subtitle_a').fill('Customer-specific pricing')
 settings.locator('[data-exhibit-row=b] input[type=checkbox]').uncheck()
 extra=[]
 for title in ['LEVELS Quality Terms','LEVELS Production Addendum','LEVELS Later Terms']:
  settings.locator('#addExhibit').click();row=settings.locator('[data-exhibit-row]').last;eid=row.get_attribute('data-exhibit-row');extra.append(eid);row.locator('[data-exhibit-setting=title]').fill(title);row.locator('[data-exhibit-setting=subtitle]').fill('Synthetic customer-specific subtitle')
 eid,fid,aaid=extra;settings.locator('[data-exhibit-row="'+aaid+'"] [data-exhibit-setting=letter]').fill('AA')
 for _ in range(5):settings.locator('[data-exhibit-row="'+fid+'"] [data-direction="-1"]').click()
 settings.screenshot(path=str(out/'edit-exhibits.png'))
 settings.locator('#applyExhibitSettings').click();expect(settings).not_to_be_visible();expect(f.locator('#saveStatus')).to_have_text('Exhibit settings saved to shared workspace')
 labels=['Exhibit F','Exhibit Q','Exhibit B (excluded)','Exhibit C','Exhibit D','Exhibit E','Exhibit AA'];assert f.locator('#tabs [data-exhibit-nav]').all_text_contents()==labels
 f.locator('[data-tab="'+eid+'"]').click();f.locator('input[data-section-key=heading]').fill('Quality requirements')
 long_text='LEVELS_QUALITY_MARKER\n\n'+'\n\n'.join('QA paragraph '+str(i)+' '+('W'*180) for i in range(80))+'\n\nLEVELS_END_MARKER'
 f.locator('textarea[data-section-key=text]').fill(long_text);f.locator('#addTextSection').click();f.locator('input[data-section-key=heading]').last.fill('QA final heading');f.locator('textarea[data-section-key=text]').last.fill('LEVELS_SECOND_SECTION');save(f)
 f.locator('[data-tab="'+fid+'"]').click();f.locator('input[data-section-key=heading]').fill('Production schedule');f.locator('textarea[data-section-key=text]').fill('LEVELS_F_APPROVED_MARKER');save(f)
 f.locator('[data-tab="'+aaid+'"]').click();f.locator('input[data-section-key=heading]').fill('Later terms');f.locator('textarea[data-section-key=text]').fill('LEVELS_AA_APPROVED_MARKER');save(f)
 f.locator('[data-tab=d]').click();f.locator('[data-d-text="0"]').fill('LEVELS_D_APPROVED_MARKER');save(f)
 f.locator('[data-tab=b]').click();f.locator('[data-bterms]').fill('LEVELS_B_EXCLUDED_MARKER');f.locator('#specFiles').set_input_files(str(out/'quote.pdf'));expect(f.locator('#saveStatus')).to_have_text('Attachments saved to shared workspace')
 f.locator('[data-tab=c]').click();f.locator('[data-material-note="0"]').fill('LEVELS_C_EXCLUDED_MARKER');save(f)
 f.locator('[data-tab=a]').click();expect(f.locator('#preview h1')).to_have_text('EXHIBIT Q');expect(f.locator('#editor h2')).to_have_text('Exhibit Q | LEVELS Approved Quote');assert 'Customer-specific pricing' in f.locator('#preview').inner_text()
 f.locator('#quoteFile').set_input_files(str(out/'quote.pdf'));expect(f.locator('#saveStatus')).to_have_text('Attachments saved to shared workspace')
 f.locator('[data-tab=pages]').click();assert f.locator('[data-page-check="B1"]').count()==0
 c_keys=[node.get_attribute('data-page-check') for node in f.locator('[data-page-check^="C"]').all()]
 for key in c_keys:f.locator('[data-page-check="'+key+'"]').uncheck()
 f.locator('[data-page-check="'+eid+':2"]').uncheck();excluded_keys=c_keys+[eid+':2']
 save(f)
 first=f.locator('[data-page-check]').first.get_attribute('data-page-check');assert first==fid+':1';assert f.locator('[data-page-check="A1"]').count()==1
 # A second browser reopens the exact saved client, custom text and page exclusions.
 other=browser.new_context(accept_downloads=True,viewport={'width':1440,'height':1100});z=other.new_page();z.on('pageerror',lambda e:errors.append(str(e)));z.on('dialog',lambda d:d.accept());login(z);zf=contracts(z);expect(zf.locator('#p_customer')).to_have_value('LEVELS QA');assert zf.locator('#tabs [data-exhibit-nav]').all_text_contents()==labels
 zf.locator('[data-tab="'+eid+'"]').click();expect(zf.locator('textarea[data-section-key=text]').first).to_have_value(long_text)
 zf.locator('[data-tab=pages]').click();expect(zf.locator('[data-page-check="C1"]')).not_to_be_checked();expect(zf.locator('[data-page-check="'+eid+':2"]')).not_to_be_checked()
 download(z,zf.locator('#downloadPdf'),out/'levels-selected.pdf');texts=pdf_text(out/'levels-selected.pdf');combined=' '.join(texts)
 assert 'EXHIBIT F' in texts[0];assert 'EXHIBIT Q' in texts[1];assert 'EXHIBIT D' in texts[2];assert 'EXHIBIT AA' in texts[-1]
 for marker in ['LEVELS_F_APPROVED_MARKER','LEVELS_D_APPROVED_MARKER','LEVELS_QUALITY_MARKER','LEVELS_END_MARKER','LEVELS_SECOND_SECTION','LEVELS_AA_APPROVED_MARKER']:assert marker in combined,marker
 for marker in ['EXHIBIT B','Exhibit B','EXHIBIT C','LEVELS_B_EXCLUDED_MARKER','LEVELS_C_EXCLUDED_MARKER']:assert marker not in combined,marker
 with fitz.open(out/'levels-selected.pdf') as doc:
  assert len(doc)>6
  for page in doc:
   for block in page.get_text('dict')['blocks']:
    if 'lines' not in block:continue
    for line in block['lines']:
     for span in line['spans']:assert span['bbox'][2]<568 and span['bbox'][3]<780,span
 download(z,zf.locator('#downloadZip'),out/'levels-package.zip')
 with zipfile.ZipFile(out/'levels-package.zip') as package:
  assert 'Exhibits_Selected_Pages.pdf' in package.namelist();index=json.loads(package.read('Exhibit_Index.json'));assert [e['letter'] for e in index]==['F','Q','D','E','AA']
  project=json.loads(package.read('BevHub_Project.json'));assert project['materials']==[] and project['bTerms']=='';assert project['exhibitPageExclusions']==excluded_keys;assert 'LEVELS_B_EXCLUDED_MARKER' not in json.dumps(project)
  sources=[name for name in package.namelist() if name.startswith('Source_Documents/')];assert len(sources)==1;assert 'Exhibit_Q_Approved_Quote_' in sources[0];assert package.read(sources[0])==(out/'quote.pdf').read_bytes()
 download(z,zf.locator('#backupClient'),out/'levels-full-backup.zip')
 with zipfile.ZipFile(out/'levels-full-backup.zip') as backup:
  full=json.loads(backup.read('BevHub_Project.json'));assert full['bTerms']=='LEVELS_B_EXCLUDED_MARKER';assert full['materials'][0]['notes']=='LEVELS_C_EXCLUDED_MARKER';assert [e['letter'] for e in full['exhibits']]==['F','Q','B','C','D','E','AA'];assert full['exhibitPageExclusions']==excluded_keys;assert any('Exhibit_B_Specifications/' in name for name in backup.namelist());assert all(backup.read(name)==(out/'quote.pdf').read_bytes() for name in backup.namelist() if name.startswith('Source_Documents/'))
 # Restore both the final package (renamed source paths) and the full backup as new clients.
 before=len(records(z));zf.locator('#projectFile').set_input_files(str(out/'levels-package.zip'));expect(zf.locator('#saveStatus')).to_have_text('Client imported');assert len(records(z))==before+1;assert zf.locator('#tabs [data-exhibit-nav]').all_text_contents()==['Exhibit F','Exhibit Q','Exhibit B (excluded)','Exhibit C (excluded)','Exhibit D','Exhibit E','Exhibit AA']
 zf.locator('[data-tab=a]').click();assert 'quote.pdf' in zf.locator('#editor').inner_text()
 zf.locator('#projectFile').set_input_files(str(out/'levels-full-backup.zip'));expect(zf.locator('#tabs [data-tab=c]')).to_have_text('Exhibit C');expect(zf.locator('#saveStatus')).to_have_text('Client imported');assert len(records(z))==before+2;assert zf.locator('#tabs [data-exhibit-nav]').all_text_contents()==labels
 # Switching back to the legacy record retains the original format and text.
 f.locator('#reloadShared').click();expect(f.locator('#saveStatus')).to_have_text('Shared clients reloaded');f.locator('[data-open-client="'+legacy['id']+'"]').click();expect(f.locator('#p_customer')).to_have_value('Existing A-D QA');assert f.locator('#tabs [data-exhibit-nav]').all_text_contents()==['Exhibit A','Exhibit B','Exhibit C','Exhibit D'];f.locator('[data-tab=d]').click();expect(f.locator('[data-d-text="0"]')).to_have_value(legacy['exhibitD'][0]['text'])
 old=next(c for c in records(p) if c['id']==legacy['id']);assert 'exhibits' not in old;assert old['exhibitD']==legacy['exhibitD']
 z.set_viewport_size({'width':390,'height':844});zf.locator('[data-tab=profile]').click();zf.locator('#editExhibits').click();expect(zf.locator('#exhibitSettings')).to_be_visible();assert z.evaluate('document.documentElement.scrollWidth<=window.innerWidth');zf.locator('#exhibitSettings').screenshot(path=str(out/'edit-exhibits-mobile.png'));zf.locator('#cancelExhibitSettings').click()
 assert not errors,errors;other.close();ctx.close();print('Legacy A–D and LEVELS E/F/AA: save/reopen, labels, sections, ordering, exclusions, pagination, package and backup restore passed',flush=True)
