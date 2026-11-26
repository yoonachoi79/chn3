// 실시간 저장소: Firebase Realtime Database, 설정이 없으면 같은 브라우저 탭끼리 연결되는 체험 모드
(function(){
  const cfg = window.FIREBASE_CONFIG;
  const live = !!(cfg && cfg.databaseURL && window.firebase);

  function makeFirebase(){
    firebase.initializeApp(cfg);
    const db = firebase.database();
    let offset=0;
    db.ref('.info/serverTimeOffset').on('value', s=>{ offset=s.val()||0; });
    return {
      live:true,
      now(){ return Date.now()+offset; },
      on(path, cb){ const r=db.ref(path); const h=s=>cb(s.val()); r.on('value',h); return ()=>r.off('value',h); },
      set(path, v){ return db.ref(path).set(v); },
      update(path, v){ return db.ref(path).update(v); },
      remove(path){ return db.ref(path).remove(); },
      stamp(){ return firebase.database.ServerValue.TIMESTAMP; }
    };
  }

  function makeLocal(){
    const KEY='w11-local-store';
    let data={};
    const load=()=>{ try{ data=JSON.parse(localStorage.getItem(KEY)||'{}'); }catch(e){ data={}; } };
    const save=()=>{ try{ localStorage.setItem(KEY, JSON.stringify(data)); }catch(e){} };
    const parts=p=>p.split('/').filter(Boolean);
    const get=p=>parts(p).reduce((o,k)=>o==null?null:(o[k]===undefined?null:o[k]), data);
    const put=(p,v)=>{
      const ks=parts(p); let o=data;
      ks.slice(0,-1).forEach(k=>{ if(typeof o[k]!=='object'||o[k]===null) o[k]={}; o=o[k]; });
      const last=ks[ks.length-1];
      if(v===null||v===undefined) delete o[last]; else o[last]=JSON.parse(JSON.stringify(v));
    };
    let bc=null; try{ bc=new BroadcastChannel('w11-local'); }catch(e){}
    const subs=new Set();
    const fire=()=>subs.forEach(s=>s.cb(get(s.path)));
    if(bc) bc.onmessage=()=>{ load(); fire(); };
    window.addEventListener('storage',e=>{ if(e.key===KEY){ load(); fire(); } });
    const commit=()=>{ save(); fire(); if(bc) bc.postMessage(1); return Promise.resolve(); };
    load();
    return {
      live:false,
      now(){ return Date.now(); },
      on(path, cb){ const s={path,cb}; subs.add(s); cb(get(path)); return ()=>subs.delete(s); },
      set(path, v){ load(); put(path,v); return commit(); },
      update(path, v){ load(); Object.keys(v).forEach(k=>put(path+'/'+k, v[k])); return commit(); },
      remove(path){ load(); put(path,null); return commit(); },
      stamp(){ return Date.now(); }
    };
  }

  window.Store = live ? makeFirebase() : makeLocal();

  // 문제 번호(qid)
  window.qidOf = (scene, step) => scene.type==='plan' ? 'plan'+step : scene.id;
  window.allQs = () => {
    const out=[];
    window.S.forEach(s=>{
      if(s.type==='single') out.push({qid:s.id, scene:s, kind:'single', options:s.options, name:s.time});
      if(s.type==='triage') out.push({qid:s.id, scene:s, kind:'triage', name:s.time});
      if(s.type==='plan') s.steps.forEach((st,j)=>out.push({qid:'plan'+j, scene:s, kind:'single', options:st.options, name:st.name, step:j}));
    });
    return out;
  };
  // 답 기록 {a:보기 번호, t:서버 시각}. 시간 안에 낸 답만 인정 (전송 지연 1.5초 여유)
  window.GRACE = 1500;
  window.validAns = (v, start, dur) => {
    if(!v || typeof v.a!=='number') return null;
    if(start && dur && typeof v.t==='number' && v.t > start + dur*1000 + window.GRACE) return null;
    return v;
  };
  window.esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
})();
