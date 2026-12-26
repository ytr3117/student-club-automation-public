// GAS API のローカル模擬実装。実サービスへ通信しない。
(() => {
  const members = [{id:'M01',name:'サンプル部員A',role:'admin'},{id:'M02',name:'サンプル部員B',role:'member'}];
  const initial = [{id:'K01',name:'部室の鍵',universityStatus:'返却済み',holderId:'',holderName:'',universityBorrowedTime:'',heldTime:'',lastOperation:'',lastOperatorName:'',lastOperationTime:''}];
  let keys = initial;
  try { keys = JSON.parse(localStorage.getItem('club-demo-v1')) || initial; } catch {}
  const now = () => new Date().toLocaleString('ja-JP');
  const actor = id => members.find(m=>m.id===id);
  function change(op,id,from,to) {
    const k=keys.find(k=>k.id===id), m=actor(from);
    if(!k||!m||(['大学貸出','大学返却'].includes(op)&&m.role!=='admin')) return {success:false,message:'対象が見つかりません'};
    const loan=k.universityStatus==='貸出中';
    if(op==='大学貸出'&&!loan){k.universityStatus='貸出中';k.universityBorrowedTime=now();}
    else if(op==='大学返却'&&loan&&!k.holderId){k.universityStatus='返却済み';k.universityBorrowedTime='';}
    else if(op==='所持開始'&&loan&&!k.holderId){k.holderId=from;k.holderName=m.name;k.heldTime=now();}
    else if(op==='所持終了'&&loan&&k.holderId===from){k.holderId='';k.holderName='';k.heldTime='';}
    else if(op==='受け渡し'&&loan&&k.holderId===from&&actor(to)&&from!==to){k.holderId=to;k.holderName=actor(to).name;k.heldTime=now();}
    else return {success:false,message:'現在の状態では操作できません。'};
    Object.assign(k,{lastOperation:op,lastOperatorName:m.name,lastOperationTime:now()});
    try{localStorage.setItem('club-demo-v1',JSON.stringify(keys));}catch{}
    return {success:true,message:k.name+'：'+op,keyId:id,keyName:k.name};
  }
  const api={
    getMembers:()=>members, getKeys:()=>{try{keys=JSON.parse(localStorage.getItem('club-demo-v1'))||keys}catch{} return keys;},
    getTodayAbsences:()=>({success:true,date:new Date().toLocaleDateString('ja-JP'),records:[{type:'欠席',name:'サンプル部員B',part:'金管',time:''}]}),
    getSchedule:()=>({success:true,records:[{title:'全体練習',date:'1/15',day:'金',allDay:false,startTime:'16:00',endTime:'19:00',description:'公開用サンプル',location:'練習室A'}]}),
    getNotices:()=>({success:true,records:[{id:'N01',content:'次回練習は練習室Aです。',priority:'通常',startTime:'1/15 10:00',endTime:'1/15 19:00'}]}),
    borrowUniversityKey:(id,m)=>change('大学貸出',id,m),returnUniversityKey:(id,m)=>change('大学返却',id,m),
    takeKey:(id,m)=>change('所持開始',id,m),releaseKey:(id,m)=>change('所持終了',id,m),
    handoverKey:(id,m,t)=>change('受け渡し',id,m,t)
  };
  function runner(ok=()=>{},fail=console.error){
    return new Proxy({}, {get(_,p){
      if(p==='withSuccessHandler')return f=>runner(f,fail);
      if(p==='withFailureHandler')return f=>runner(ok,f);
      return (...args)=>setTimeout(()=>{try{ok(api[p](...args));}catch(e){fail(e);}},50);
    }});
  }
  window.google={script:{get run(){return runner();}}};
})();
