// SKY Open League: browser-only declarative exchange, independent of simulation.
export async function leagueReadZip(file, parseNation, admit) {
  const max=24000000, limits={'submission.json':8192,'nation.json':max};
  const reject=m=>{throw Error(m)};
  if(file.size>max+1000000||file.size<22) reject('ZIP size invalid');
  const bytes=new Uint8Array(await file.arrayBuffer()), d=new DataView(bytes.buffer);
  const u16=p=>d.getUint16(p,true),u32=p=>d.getUint32(p,true);
  let end=-1;
  for(let p=bytes.length-22;p>=Math.max(0,bytes.length-65557);p--)if(u32(p)===0x06054b50&&p+22+u16(p+20)===bytes.length){end=p;break;}
  if(end<0||u16(end+4)||u16(end+6)||u16(end+8)!==2||u16(end+10)!==2)reject('expected two ZIP entries on one disk');
  const cd=u32(end+16),cdSize=u32(end+12);
  if(cd+cdSize!==end)reject('invalid central directory');
  const decoder=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}), data=new Map(), ranges=[];
  const crc32=b=>{let c=-1;for(const x of b){c^=x;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^-1)>>>0;};
  let p=cd;
  for(let i=0;i<2;i++){
    if(p+46>end||u32(p)!==0x02014b50)reject('bad central entry');
    const flag=u16(p+8),method=u16(p+10),crc=u32(p+16),packed=u32(p+20),size=u32(p+24),nl=u16(p+28),extra=u16(p+30),comment=u16(p+32),mode=u32(p+38)>>>16,off=u32(p+42);
    if(p+46+nl+extra+comment>end||u16(p+34)!==0)reject('bad central entry length');
    const name=decoder.decode(bytes.subarray(p+46,p+46+nl));p+=46+nl+extra+comment;
    if(!Object.hasOwn(limits,name)||data.has(name)||size>limits[name]||(flag&~0x080e)||![0,8].includes(method)||![0,0x8000].includes(mode&0xf000))reject('unsupported or duplicate ZIP entry');
    if(off+30>cd||u32(off)!==0x04034b50||u16(off+6)!==flag||u16(off+8)!==method)reject('bad local entry');
    const n=u16(off+26),x=u16(off+28),start=off+30+n+x,stop=start+packed;
    if(start>cd||stop>cd||decoder.decode(bytes.subarray(off+30,off+30+n))!==name||ranges.some(([a,b])=>off<b&&stop>a))reject('overlapping or mismatched ZIP entry');
    if(!(flag&8)&&(u32(off+14)!==crc||u32(off+18)!==packed||u32(off+22)!==size))reject('local size mismatch');
    ranges.push([off,stop]);
    let out;
    if(method===0){if(packed!==size)reject('stored size mismatch');out=bytes.slice(start,stop);}
    else {
      const reader=new Blob([bytes.subarray(start,stop)]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
      out=new Uint8Array(size);let count=0;
      try{for(;;){const {done,value}=await reader.read();if(done)break;if(count+value.length>size)reject('inflated data exceeds declared size');out.set(value,count);count+=value.length;}if(count!==size)reject('inflated size mismatch');}
      finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
    }
    if(crc32(out)!==crc)reject('ZIP checksum mismatch');data.set(name,out);
  }
  if(p!==end||data.size!==2)reject('unexpected ZIP content');
  // JSON.parse alone accepts duplicate object keys; scan with the JSON grammar first.
  const strict=b=>{
    const s=decoder.decode(b), token=/"(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"|[-]?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null|[{}\[\],:]/y;
    let pos=0;
    const next=()=>{while(pos<s.length&&/[ \t\r\n]/.test(s[pos]))pos++;token.lastIndex=pos;const m=token.exec(s);if(!m)return null;pos=token.lastIndex;return m[0];};
    let t=next();const take=()=>{const v=t;t=next();return v;};
    const need=v=>{if(take()!==v)reject('invalid JSON');};
    const value=depth=>{
      if(depth>128)reject('JSON nesting limit');
      if(t==='{'){take();const seen=new Set();if(t!=='}')for(;;){if(!t?.startsWith('"'))reject('invalid JSON key');const k=JSON.parse(take());if(seen.has(k))reject('duplicate JSON key');seen.add(k);need(':');value(depth+1);if(t!==',')break;take();}need('}');}
      else if(t==='['){take();if(t!==']')for(;;){value(depth+1);if(t!==',')break;take();}need(']');}
      else {if(t===null||['}',']',',',':'].includes(t))reject('invalid JSON value');const v=JSON.parse(take());if(typeof v==='number'&&!Number.isFinite(v))reject('nonfinite JSON');}
    };
    value(0);if(t!==null||pos!==s.length)reject('invalid JSON suffix');return s;
  };
  const meta=JSON.parse(strict(data.get('submission.json'))),nationText=strict(data.get('nation.json')),nation=parseNation(nationText);
  const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
  const label=s=>typeof s==='string'&&s===s.trim()&&s.length>0&&s.length<=200;
  if(!exact(meta,['schema','challenge_id','profile','nation_id','agent'])||meta.schema!=='sky-exchange/1'||meta.challenge_id!=='sky-open-001'||![2,3].includes(meta.profile)||meta.profile!==nation.version||meta.nation_id!==nation.id||!exact(meta.agent,['provider','model','name'])||!Object.values(meta.agent).every(label)||!label(nation.name)||!nation.hulls.every(h=>label(h.name)))reject('submission identity, request or profile mismatch');
  admit(nation);
  const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
  const a=data.get('submission.json'),b=data.get('nation.json'),joined=new Uint8Array(a.length+1+b.length);joined.set(a);joined.set(b,a.length+1);
  return {key:nation.id+'--'+await hash(joined),nation,agent:meta.agent,challenge:meta.challenge_id,profile:meta.profile,nation_sha256:await hash(b),source:'imported'};
}

export function leaguePair(a,b){
  if(!a||!b||a.nation.id===b.nation.id)throw Error('서로 다른 국가를 선택해');
  if(a.challenge!==b.challenge||a.profile!==b.profile)throw Error('같은 요청과 프로필의 참가국을 선택해');
  return [a,b];
}

// Keep original ZIP bytes rather than trusting persisted parsed objects.
export async function leagueLocalStore(){
  const db=await new Promise((resolve,reject)=>{
    if(!globalThis.indexedDB){reject(Error('IndexedDB unavailable'));return;}
    const req=indexedDB.open('sky-open-league-v1',1);
    req.onupgradeneeded=()=>{req.result.createObjectStore('submissions',{keyPath:'key'});};
    req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('database blocked'));req.onsuccess=()=>resolve(req.result);
  });
  const transact=(mode,op)=>new Promise((resolve,reject)=>{
    const tx=db.transaction('submissions',mode),store=tx.objectStore('submissions'),req=op(store);
    tx.oncomplete=()=>resolve(req.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error??Error('database transaction aborted'));
  });
  return {list:()=>transact('readonly',s=>s.getAll()),save:record=>transact('readwrite',s=>s.put(record)),clear:()=>transact('readwrite',s=>s.clear())};
}

export async function createLeague({defaults,expand,parseNation,admit,start,report,registry={entries:[],rejected:[]}}){
  const $=id=>document.getElementById(id), entries=new Map(), dialog=$('league-dialog'), left=$('league-left'),right=$('league-right'),status=$('league-status');
  for(const n of defaults){
    const agent={provider:'unknown',model:'unknown',name:'기존 등록 기록'};
    const entry={key:'legacy-'+n.id,nation:n,agent,challenge:'sky-open-001',profile:n.version,source:'legacy'};
    admit(n);entries.set(entry.key,entry);
    const demo=expand(n);admit(demo);
    entries.set('demo-'+n.id,{...entry,key:'demo-'+n.id,nation:demo,profile:demo.version,challenge:'legacy-demo',source:'demo'});
  }
  const note=$('league-registry-note');
  const notices=[];let store=null,storedBytes=0;
  const addNote=message=>{notices.push(message);note.textContent=notices.join(' · ');};
  for(const item of registry.entries??[]){
    try{if(entries.size>=32)throw Error('registry capacity');admit(item.nation);if(item.profile!==item.nation.version||item.challenge!=='sky-open-001'||item.source!=='repository')throw Error('registry metadata invalid');entries.set(item.key,item);}catch(error){addNote('공개 등록 오류: '+error.message);}
  }
  addNote('공개 등록 '+[...entries.values()].filter(e=>e.source==='repository').length+'개');
  if(registry.rejected?.length)addNote('공개 제출 '+registry.rejected.length+'개 거부 (빌드 로그 참조)');
  try{
    store=await leagueLocalStore();
    const records=await store.list();
    for(const record of records){
      storedBytes+=record.file.size;
      if(entries.size>=32)continue;
      try{const item=await leagueReadZip(record.file,parseNation,admit);if(item.key!==record.key)throw Error('stored key mismatch');if(!entries.has(item.key))entries.set(item.key,{...item,source:'local'});}catch(error){addNote('로컬 제출 복원 실패: '+error.message);}
    }
    addNote('브라우저 등록 자동 저장');
  }catch(error){store=null;addNote('자동 저장 불가 · 현재 탭에서만 사용');}
  let active=defaults.map(n=>'demo-'+n.id),busy=false;
  const show=(message,error=false)=>{status.textContent=message;status.dataset.error=String(error);};
  const selected=()=>leaguePair(entries.get(left.value),entries.get(right.value));
  const artLabelFor=e=>e.source==='demo'?'시연':({approved:'조형 승인',unreviewed:'미검수','needs-revision':'수정 필요'}[e.artReview?.state]??'미검수');
  function summary(){
    for(const [select,id] of [[left,'league-left-detail'],[right,'league-right-detail']]){
      const e=entries.get(select.value);$(id).textContent=e?e.agent.provider+' / '+e.agent.model+' · '+e.agent.name+' · '+e.nation.hulls.length+'기 · v'+e.profile+(e.source==='demo'?' · 복제 시연':e.source==='legacy'?' · 기존 등록':e.source==='repository'?' · 공개 등록 · 자체 신고 모델':e.source==='local'?' · 로컬 저장 · 자체 신고 모델':' · 현재 탭 · 자체 신고 모델')+' · '+artLabelFor(e):'';
    }
    try{selected();$('league-start').disabled=busy;show('선택 가능 · 시작 전에는 현재 경기가 유지돼');}catch(e){$('league-start').disabled=true;show(e.message,true);}
  }
  function refresh(a,b){
    for(const select of [left,right]){
      select.replaceChildren();
      for(const e of entries.values()){const option=document.createElement('option');option.value=e.key;option.textContent=e.nation.name+' · v'+e.profile+(e.source==='demo'?' (기존 시연)':e.source==='legacy'?' (원본)':' · '+e.agent.model+(e.source==='repository'?' (공개)':e.source==='local'?' (로컬)':' (임시)'))+' · '+artLabelFor(e);select.append(option);}
    }
    left.value=a;right.value=b;summary();
  }
  refresh(...active);left.onchange=right.onchange=summary;
  $('league-open').onclick=()=>{refresh(...active);dialog.showModal();};
  $('league-close').onclick=()=>dialog.close();
  $('league-import').onchange=async e=>{
    if(busy)return;busy=true;$('league-start').disabled=true;$('league-import').disabled=true;
    const messages=[];let newest=null;
    try{
      for(const file of e.target.files){
        try{if(entries.size>=32)throw Error('세션 등록 한도 32개');const item=await leagueReadZip(file,parseNation,admit);if(entries.has(item.key))throw Error('이미 등록된 제출');let accepted=item;
        if(store&&storedBytes+file.size<=64000000){try{await store.save({key:item.key,file});storedBytes+=file.size;accepted={...item,source:'local'};}catch(error){addNote('자동 저장 실패 · 해당 제출은 현재 탭에서만 유지');}}
        else if(store)addNote('로컬 저장 한도 초과 · 해당 제출은 현재 탭에서만 유지');
        entries.set(item.key,accepted);newest=accepted;messages.push(file.name+': 등록됨');}catch(err){messages.push(file.name+': '+err.message);}
      }
    }finally{
      busy=false;e.target.value='';$('league-import').disabled=false;
      let a=left.value,b=right.value;
      if(newest){a=newest.key;const compatible=[...entries.values()].find(x=>x.nation.id!==newest.nation.id&&x.challenge===newest.challenge&&x.profile===newest.profile);if(compatible)b=compatible.key;}
      refresh(a,b);show(messages.join('\n'),messages.some(x=>!x.endsWith(': 등록됨')));
    }
  };
  $('league-start').onclick=async()=>{
    if(busy)return;
    try{const pair=selected();busy=true;$('league-start').disabled=true;dialog.close();const ok=await start(pair);if(ok)active=pair.map(e=>e.key);else{dialog.showModal();show('경기 시작 실패 · 기존 경기 유지',true);}}
    catch(e){show(e.message,true);}
    finally{busy=false;$('league-start').disabled=false;}
  };
  $('league-clear-local').disabled=!store;
  $('league-clear-local').onclick=async()=>{
    if(!store||busy)return;
    try{await store.clear();storedBytes=0;addNote('로컬 저장 삭제됨 · 새로고침 시 반영');show('현재 경기는 유지돼');}catch(error){show('로컬 저장 삭제 실패: '+error.message,true);}
  };
  $('league-export').onclick=()=>{const result=report();if(!result){show('내보낼 경기 결과가 없어',true);return;}const url=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='sky-match-feedback.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
  return {initial:active.map(k=>entries.get(k))};
}
