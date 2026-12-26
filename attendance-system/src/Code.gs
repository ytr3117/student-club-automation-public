// Google Forms に紐付けるスクリプト。秘密情報はスクリプトプロパティに設定。
const TZ = 'Asia/Tokyo';
const HEADERS = ['タイムスタンプ','パート','名前','日付','理由','連絡','時間','操作','全体イベントID','パートイベントID','理由なしイベントID'];
const TYPES = ['欠席','遅刻','早退'];
function config_() {
  const p = PropertiesService.getScriptProperties();
  function required(k) {
    const v = p.getProperty(k);
    if (!v) throw new Error('未設定: ' + k);
    return v;
  }
  return {
    spreadsheetId:required('SPREADSHEET_ID'),
    sheetName:p.getProperty('LOG_SHEET_NAME') || '連絡記録',
    allId:required('ALL_CALENDAR_ID'),
    noReasonId:required('NO_REASON_CALENDAR_ID'),
    parts:JSON.parse(required('PART_CALENDAR_MAP')),
    webhooks:JSON.parse(p.getProperty('PART_WEBHOOK_MAP') || '{}'),
    adminWebhook:p.getProperty('ADMIN_WEBHOOK') || ''
  };
}
function initLogSheet() {
  const c = config_();
  const ss = SpreadsheetApp.openById(c.spreadsheetId);
  const sheet = ss.getSheetByName(c.sheetName) || ss.insertSheet(c.sheetName);
  if (sheet.getLastRow() === 0) sheet.appendRow(HEADERS);
  checkHeaders_(sheet);
  sheet.getRange('D:D').setNumberFormat('@');
  sheet.getRange('E:G').setNumberFormat('@');
}
function checkHeaders_(sheet) {
  if (!sheet || JSON.stringify(sheet.getRange(1,1,1,HEADERS.length).getValues()[0]) !== JSON.stringify(HEADERS)) {
    throw new Error('記録シートのヘッダーを確認し、initLogSheet を実行してください。');
  }
}
function parseDates_(raw, year) {
  const dates = new Map();
  String(raw || '').split(/[,、\n]/).forEach(v => {
    const m = v.trim().match(/^(?:(\d{4})[/-])?(\d{1,2})[/-](\d{1,2})$/);
    if (!m) throw new Error('日付は YYYY/MM/DD または M/D で入力してください。');
    const y = Number(m[1] || year), mo=Number(m[2]), d=Number(m[3]);
    const date = new Date(y,mo-1,d);
    if (y<1900 || date.getFullYear()!==y || date.getMonth()!==mo-1 || date.getDate()!==d) throw new Error('無効な日付です。');
    const key = [y,String(mo).padStart(2,'0'),String(d).padStart(2,'0')].join('/');
    dates.set(key,date);
  });
  return dates;
}
function safeCell_(v) { // スプレッドシートの数式として解釈させない
  const s=String(v || ''); return /^[=+\-@]/.test(s) ? "'" + s : s;
}
function sameRecord_(row, part, name, type, date) {
  const normalizeDate = value => {
    if (value instanceof Date) {
      return Utilities.formatDate(value, 'Asia/Tokyo', 'yyyy/MM/dd');
    }
    const text = String(value || '').trim();
    const match = text.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
    if (match) {
      return [match[1], match[2].padStart(2, '0'), match[3].padStart(2, '0')].join('/');
    }
    return text;
  };
  return String(row[1]).trim() === part &&
         String(row[2]).trim() === name &&
         String(row[5]).trim() === type &&
         normalizeDate(row[3]) === normalizeDate(date) &&
         String(row[7]).trim() === '新規';
}
function getCalendars_(c,part) {
  if (!Object.prototype.hasOwnProperty.call(c.parts,part)) throw new Error('未設定のパートです。');
  const ids=[c.allId,c.parts[part],c.noReasonId];
  if (new Set(ids).size!==3) throw new Error('3種類のカレンダーは別々に設定してください。');
  const calendars=ids.map(id=>CalendarApp.getCalendarById(id));
  if (calendars.some(x=>!x)) throw new Error('カレンダーの権限またはIDを確認してください。');
  return calendars;
}
function onFormSubmit(e) {
  if (!e || !e.response) throw new Error('フォーム送信時のインストール型トリガーが必要です。');
  const data={};
  e.response.getItemResponses().forEach(r=>data[r.getItem().getTitle()]=r.getResponse());
  const action=String(data['操作']||''), type=String(data['連絡']||'');
  const name=String(data['名前を記入してください']||'').trim(), part=String(data['パート']||'').trim();
  const reason=String(data['理由']||''), time=String(data['時間']||'');
  if (!name || !TYPES.includes(type) || !['新規','新規連絡','取り消し'].includes(action) || /[（）\r\n]/.test(name+part) || /^[=+\-@]/.test(name+part)) throw new Error('入力項目を確認してください。');
  const dates=parseDates_(data['日付を選択'],new Date().getFullYear());
  const c=config_(), calendars=getCalendars_(c,part);
  const lock=LockService.getScriptLock();
  lock.waitLock(30000);
  const changed=[];
  try {
    const sheet=SpreadsheetApp.openById(c.spreadsheetId).getSheetByName(c.sheetName);
    checkHeaders_(sheet);
    const values=sheet.getDataRange().getValues();
    for (const [dateKey,date] of dates) {
      const rows=values.map((r,i)=>({r,i})).filter(({r})=>sameRecord_(r,part,name,type,dateKey));
      if(action==='取り消し') {
        for (const {r,i} of rows){
          for(let j=0;j<3;j++){
            if(!r[8+j]) continue;
            const ev=calendars[j].getEventById(r[8+j]);
            if(ev) ev.deleteEvent();
          }
          sheet.getRange(i+1,8).setValue('取り消し');
        }
        if(rows.length) changed.push(dateKey);
      } else if(!rows.length) {
        const title=`【${type}】${name}（${part}）${time}`;
        const created=[];
        try {
          calendars.forEach((cal,j)=>created.push(cal.createAllDayEvent(title,date,j===2?{}:{description:reason?'理由：'+reason:''})));
          sheet.appendRow([new Date(),part,name,dateKey,safeCell_(reason),type,safeCell_(time),'新規',...created.map(ev=>ev.getId())]);
          changed.push(dateKey);
        } catch(err) {
          created.forEach(ev=>{try{ev.deleteEvent();}catch{console.error('ロールバック失敗。管理者がカレンダーを確認してください。');}});
          throw err;
        }
      }
    }
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  if (!changed.length) return;
  let msg=`【${type}${action==='取り消し'?'取り消し':'連絡'}】\n名前：${name}\n日付：${changed.join(', ')}`;
  if (action!=='取り消し') {if(time)msg+='\n時間：'+time;if(reason)msg+='\n理由：'+reason;}
  // 登録後に送信。通知の失敗でイベントを再登録しない。
  const failures=[];
  for(const url of new Set([c.webhooks[part],c.adminWebhook].filter(Boolean))){
    try{sendDiscordWebhook_(url,msg);}catch{failures.push('Discord通知失敗');}
  }
  if(failures.length)throw new Error(failures.join(' / ')+'。カレンダー登録は完了済みです。');
}
function sendTodayDiscordFromCalendar() {
  const c=config_();
  const cal=CalendarApp.getCalendarById(c.allId);
  if(!cal)throw new Error('全体カレンダーを確認してください。');
  const groups=new Map(TYPES.map(t=>[t,[]]));
  const seen=new Set();
  cal.getEventsForDay(new Date()).forEach(ev=>{
    if(!ev.isAllDayEvent())return;
    const m=ev.getTitle().match(/^【(欠席|遅刻|早退)】(.+?)（(.+?)）(.*)$/);
    if(!m)return;
    const [,type,name,part,time]=m, key=JSON.stringify([type,name,part,time]);
    if(seen.has(key))return;
    seen.add(key);
    groups.get(type).push(name+'（'+part+'）'+time+(ev.getDescription()?'\n　'+ev.getDescription():''));
  });
  const lines=[];
  groups.forEach((items,type)=>{if(items.length)lines.push('■ '+type+'\n'+items.map(v=>'・'+v).join('\n'));});
  if(lines.length && c.adminWebhook)sendDiscordWebhook_(c.adminWebhook,'【本日の連絡】\n'+lines.join('\n\n'));
}
// 旧トリガー名との互換用。LINEには送信しない。
function sendTodayLineFromCalendar(){sendTodayDiscordFromCalendar();}
function sendDiscordWebhook_(url,text) {
  if (!/^https:\/\/discord\.com\/api\/webhooks\/\d+\/[A-Za-z0-9_-]+$/.test(url)) throw new Error('Webhook URLを確認してください。');
  const lock=LockService.getScriptLock();
  lock.waitLock(30000);
  try{
    // 文字列を短く分割し、全員へのメンションを無効化。
    const chars=Array.from(text);
    for(let pos=0;pos<chars.length;pos+=900){
      const content=chars.slice(pos,pos+900).join('');
      let ok=false;
      for(let i=0;i<5;i++){
        let response;
        try{response=UrlFetchApp.fetch(url,{method:'post',contentType:'application/json',payload:JSON.stringify({content,allowed_mentions:{parse:[]}}),muteHttpExceptions:true});}
        catch{Utilities.sleep(1000);continue;}
        const code=response.getResponseCode();
        if(code>=200&&code<300){ok=true;break;}
        if(code===429){
          let wait=5000;
          try{wait=Number(JSON.parse(response.getContentText()).retry_after)*1000 || wait;}catch{}
          if(wait>30000)throw new Error('Discordの待機時間が長すぎます。');
          Utilities.sleep(Math.max(500,wait+500));
        }else if(code>=500){Utilities.sleep(1000);}
        else throw new Error('Discord HTTP '+code);
      }
      if(!ok)throw new Error('Discord送信の再試行上限');
    }
  }finally{lock.releaseLock();}
}
