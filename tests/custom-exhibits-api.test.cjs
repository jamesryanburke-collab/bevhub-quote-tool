const {test}=require('node:test'),assert=require('node:assert/strict');
const {fixture}=require('../test-support/cloudflare-fixture.cjs');
test('Client-specific exhibit settings survive save/reopen, backups and revision recovery',async()=>{
 const {onRequest}=await import('../functions/api/[[path]].js'),{defaultExhibits}=await import('../shared/exhibits.js'),f=fixture(),origin='https://exhibits.test';
 const call=(route,method='GET',body,cookie='',revision)=>onRequest({env:f.env,request:new Request(origin+'/api/'+route,{method,headers:{...(method==='GET'?{}:{Origin:origin}),...(cookie?{Cookie:cookie}:{}),...(revision?{'If-Match':String(revision)}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})})});
 try{
  const cookie=(await call('login','POST',{password:f.env.SITE_PASSWORD})).headers.get('Set-Cookie').split(';')[0];
  const legacy={profile:{customer:'Legacy QA'},skus:[],materials:[],exhibitD:[{heading:'Existing terms',text:'Preserve this synthetic legacy provision.'}]};
  const levels={profile:{customer:'LEVELS QA'},skus:[],materials:[],exhibitD:[],exhibits:[...defaultExhibits(),{id:'x-levels',kind:'text',letter:'E',title:'QA Packaging Terms',subtitle:'QA subtitle',included:true,sections:[{id:'s1',heading:'QA',text:'QA separate terms'}]}],exhibitPageExclusions:['C1']};
  assert.equal((await call('records/client/legacy','PUT',legacy,cookie)).status,200);
  assert.equal((await call('records/client/levels','PUT',levels,cookie)).status,200);
  const reordered=structuredClone(levels);reordered.exhibits.unshift(reordered.exhibits.pop());reordered.exhibits[1].letter='Q';reordered.exhibits[2].included=false;
  assert.equal((await call('records/client/levels','PUT',reordered,cookie,1)).status,200);
  const rows=await (await call('records/client','GET',undefined,cookie)).json(),old=rows.find(c=>c.id==='legacy'),custom=rows.find(c=>c.id==='levels');
  assert.equal(old.exhibits,undefined);assert.equal(old.exhibitD[0].text,legacy.exhibitD[0].text);assert.equal(custom.exhibits[0].letter,'E');assert.equal(custom.exhibits[1].letter,'Q');assert.equal(custom.exhibits[2].included,false);assert.deepEqual(custom.exhibitPageExclusions,['C1']);
  const invalid=structuredClone(custom);invalid.exhibits[0].letter='Q';assert.equal((await call('records/client/levels','PUT',invalid,cookie,2)).status,400);
  assert.equal((await call('records/client/levels','PUT',levels,cookie,1)).status,409);
  const backup=await (await call('backup','GET',undefined,cookie)).json();assert.equal(JSON.parse(backup.records.find(r=>r.id==='levels').payload).exhibits[0].sections[0].text,'QA separate terms');
  const restored=await (await call('restore/client/levels','POST',{revision:1},cookie,2)).json();assert.equal(restored.exhibits[0].letter,'A');assert.equal(restored.exhibits[4].sections[0].text,'QA separate terms');
 }finally{f.sql.close()}
});
