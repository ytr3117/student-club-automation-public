const assert=require('node:assert/strict'), vm=require('node:vm'), fs=require('node:fs'), path=require('node:path');
const ctx=vm.createContext({Utilities:{formatDate(value, zone, format) {
  assert.equal(zone, 'Asia/Tokyo');
  assert.equal(format, 'yyyy/MM/dd');
  return new Date(value.getTime()+9*3600000).toISOString().slice(0,10).replaceAll('-', '/');
}}});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/Code.gs'),'utf8'),ctx);
assert.equal(vm.runInContext("Array.from(parseDates_('2027/1/2, 1/2, 1/3', 2027).keys()).join(',')",ctx),'2027/01/02,2027/01/03');
for(const s of ['2/30','13/1','2027/02/29','bad'])assert.throws(()=>vm.runInContext('parseDates_('+JSON.stringify(s)+',2027)',ctx));
assert.equal(vm.runInContext("parseDates_('2028/2/29',2028).size",ctx),1);
assert.equal(vm.runInContext("sameRecord_(['','金管','A','2027/01/02','','欠席','','新規'],'金管','A','遅刻','2027/01/02')",ctx),false);
const record = (date, operation='新規') => "['','金管','A',"+date+",'', '欠席','',"+JSON.stringify(operation)+"]";
for(const value of ["'2027/01/02'", "'2027-1-2'", "new Date('2027-01-01T15:00:00Z')"]) {
  assert.equal(vm.runInContext("sameRecord_("+record(value)+",'金管','A','欠席','2027/01/02')",ctx),true);
}
for(const [part,name,type,date] of [
  ['サックス','A','欠席','2027/01/02'],
  ['金管','B','欠席','2027/01/02'],
  ['金管','A','遅刻','2027/01/02'],
  ['金管','A','欠席','2028/01/02'],
  ['金管','A','欠席','2027/01/03']
]) {
  assert.equal(vm.runInContext("sameRecord_("+record("'2027/01/02'")+","+[part,name,type,date].map(v=>JSON.stringify(v)).join(',')+")",ctx),false);
}
assert.equal(vm.runInContext("sameRecord_("+record("'2027/01/02'",'取り消し')+",'金管','A','欠席','2027/01/02')",ctx),false);
console.log('日付・重複・取り消し照合テスト成功');
