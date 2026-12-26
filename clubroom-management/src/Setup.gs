// 新規テスト用スプレッドシートに空のシートを作る。既存データは上書きしない。
// 関数末尾の _ によりブラウザからは呼べない。GASエディタから実行。
function setupSampleSheets_() {
  const ss=SpreadsheetApp.openById(prop_('SPREADSHEET_ID'));
  const schemas={
    '部員':[['部員ID','名前','PIN','権限','有効'],['M01','サンプル部員A','','admin',true],['M02','サンプル部員B','','member',true]],
    '鍵':[['鍵ID','鍵名','大学貸出','所持者ID','大学貸出日時','所持開始日時'],['K01','部室の鍵','返却済み','','','']],
    '鍵履歴':[['履歴ID','日時','鍵ID','鍵名','操作','操作者ID','操作者名','所持者ID','所持者名','備考']],
    'お知らせ':[['お知らせID','掲載開始','掲載終了','内容','重要度'],['N01',new Date(Date.now()-86400000),new Date(Date.now()+86400000),'次回は全体練習です。','通常']],
    '設定':[['項目','値']]
  };
  for(const [name,rows] of Object.entries(schemas)){
    const sheet=ss.getSheetByName(name)||ss.insertSheet(name);
    if(sheet.getLastRow()===0){
      sheet.getRange(1,1,rows.length,rows[0].length).setValues(rows);
      sheet.setFrozenRows(1);
    }
  }
}
