const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
function sheet(rows){
  return {rows,getDataRange(){return {getValues:()=>rows.map(r=>[...r])}},getRange(r,c){return {setValue(v){rows[r-1][c-1]=v;return this},clearContent(){rows[r-1][c-1]='';return this}}},appendRow(r){rows.push(r)}};
}
const sheets={
  '部員':sheet([['ID','名前','PIN','権限','有効'],['M01','A','','admin',true],['M02','B','','member',true],['M03','C','','member',false]]),
  '鍵':sheet([['ID','鍵名','大学貸出','所持者ID','大学貸出日時','所持開始日時'],['K01','鍵','返却済み','','','']]),
  '鍵履歴':sheet([['履歴ID']])
};
const ctx=vm.createContext({PropertiesService:{getScriptProperties:()=>({getProperty:()=> 'test'})},SpreadsheetApp:{openById:()=>({getSheetByName:n=>sheets[n]})},LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},Utilities:{getUuid:()=> 'uuid',formatDate:()=> 'test-date'},console});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/Code.gs'),'utf8'),ctx);
const call=(name,...args)=>vm.runInContext(name+'('+args.map(JSON.stringify).join(',')+')',ctx);
assert.equal(call('borrowUniversityKey','K01','M02').success,false);
assert.equal(call('borrowUniversityKey','K01','M01').success,true);
assert.equal(call('takeKey','K01','M03').success,false);
assert.equal(call('takeKey','K01','M01').success,true);
assert.equal(call('takeKey','K01','M02').success,false);
assert.equal(call('returnUniversityKey','K01','M01').success,false);
assert.equal(call('handoverKey','K01','M01','M02').success,true);
assert.equal(call('releaseKey','K01','M01').success,false);
assert.equal(call('releaseKey','K01','M02').success,true);
assert.equal(call('returnUniversityKey','K01','M01').success,true);
assert.equal(sheets['鍵'].rows[1][2],'返却済み');
assert.equal(sheets['鍵履歴'].rows.length,6);
console.log('鍵操作・権限・履歴の模擬テスト成功');
