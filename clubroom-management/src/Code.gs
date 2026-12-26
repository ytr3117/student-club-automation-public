// 公開版：元の鍵管理ロジックを維持。設定値はスクリプトプロパティへ。
function prop_(name) {
  const value = PropertiesService.getScriptProperties().getProperty(name);
  if (!value) throw new Error("未設定: " + name);
  return value;
}


function doGet(e) {

  const mode =
    (e && e.parameter && e.parameter.mode) || 'board';

  if (mode === 'manage') {

    return HtmlService
      .createHtmlOutputFromFile('index')
      .setTitle('Club Management 鍵管理');

  }

  return HtmlService
    .createHtmlOutputFromFile('board')
    .setTitle('Club Management');

}


// 部員一覧を取得
function getMembers() {

  const ss = SpreadsheetApp.openById(prop_("SPREADSHEET_ID"));
  const sheet = ss.getSheetByName('部員');

  const values = sheet.getDataRange().getValues();

  return values.slice(1)
    .filter(row => row[0] !== '' && row[4] === true)
    .map(row => ({
      id: String(row[0]),
      name: String(row[1]),
      role: String(row[3])
    }));
}


// 鍵一覧を取得
// ==============================
// 鍵一覧を取得
// ==============================
function getKeys() {

  const ss =
    SpreadsheetApp.openById(
      prop_("SPREADSHEET_ID")
    );

  const sheet =
    ss.getSheetByName('鍵');

  const historySheet =
    ss.getSheetByName('鍵履歴');

  if (!sheet) {
    return [];
  }

  const values =
    sheet.getDataRange().getValues();

  const historyValues =
    historySheet
      ? historySheet.getDataRange().getValues()
      : [];

  // 部員一覧
  const memberSheet =
    ss.getSheetByName('部員');

  const memberValues =
    memberSheet
      ? memberSheet.getDataRange().getValues()
      : [];

  const memberMap = {};

  for (
    let i = 1;
    i < memberValues.length;
    i++
  ) {

    const memberId =
      String(memberValues[i][0] || '').trim();

    const memberName =
      String(memberValues[i][1] || '').trim();

    if (memberId) {
      memberMap[memberId] =
        memberName;
    }
  }


  const keys = [];


  for (
    let i = 1;
    i < values.length;
    i++
  ) {

    const row =
      values[i];


    // ------------------------------
    // 鍵情報
    // ------------------------------

    const keyId =
      String(row[0] || '').trim();

    const keyName =
      String(row[1] || '').trim();

    const universityStatus =
      String(row[2] || '').trim();

    const holderId =
      String(row[3] || '').trim();

    const universityBorrowedAt =
      row[4];

    const heldAt =
      row[5];


    if (!keyId) {
      continue;
    }


    // ------------------------------
    // 所持者名
    // ------------------------------

    const holderName =
      holderId
        ? (memberMap[holderId] || '')
        : '';


    // ------------------------------
    // 大学貸出日時
    // ------------------------------

    let universityBorrowedTime =
      '';

    if (
      universityBorrowedAt instanceof Date
    ) {

      universityBorrowedTime =
        Utilities.formatDate(
          universityBorrowedAt,
          'Asia/Tokyo',
          'M/d H:mm'
        );

    }


    // ------------------------------
    // 所持開始日時
    // ------------------------------

    let heldTime =
      '';

    if (
      heldAt instanceof Date
    ) {

      heldTime =
        Utilities.formatDate(
          heldAt,
          'Asia/Tokyo',
          'M/d H:mm'
        );

    }


    // ------------------------------
    // 最新履歴
    // ------------------------------

    let lastOperation =
      '';

    let lastOperatorName =
      '';

    let lastOperationTime =
      '';


    for (
      let j =
        historyValues.length - 1;
      j >= 1;
      j--
    ) {

      const historyRow =
        historyValues[j];

      const historyKeyId =
        String(
          historyRow[2] || ''
        ).trim();


      if (
        historyKeyId !== keyId
      ) {
        continue;
      }


      lastOperation =
        String(
          historyRow[4] || ''
        ).trim();


      lastOperatorName =
        String(
          historyRow[6] || ''
        ).trim();


      if (
        historyRow[1]
      ) {

        lastOperationTime =
          Utilities.formatDate(
            new Date(historyRow[1]),
            'Asia/Tokyo',
            'M/d H:mm'
          );

      }


      break;

    }


    // ------------------------------
    // データを返す
    // ------------------------------

    keys.push({

      id:
        keyId,

      name:
        keyName,

      // 大学から借りているか
      universityStatus:
        universityStatus,

      // 現在の所持者
      holderId:
        holderId,

      holderName:
        holderName,

      universityBorrowedTime:
        universityBorrowedTime,

      heldTime:
        heldTime,

      lastOperation:
        lastOperation,

      lastOperatorName:
        lastOperatorName,

      lastOperationTime:
        lastOperationTime

    });

  }


  return keys;

}

// ==============================
// 大学から鍵を借りる
// ==============================
function borrowUniversityKey(keyId, operatorId) {

  const lock =
    LockService.getScriptLock();

  lock.waitLock(10000);

  try {

    const ss =
      SpreadsheetApp.openById(
        prop_("SPREADSHEET_ID")
      );

    const keySheet =
      ss.getSheetByName('鍵');

    const memberSheet =
      ss.getSheetByName('部員');

    const historySheet =
      ss.getSheetByName('鍵履歴');


    // ------------------------------
    // 操作者確認
    // ------------------------------

    const members =
      memberSheet
        .getDataRange()
        .getValues();

    let operatorName =
      '';

    let operatorFound =
      false;

    for (
      let i = 1;
      i < members.length;
      i++
    ) {

      if (
        String(members[i][0]).trim()
        ===
        String(operatorId).trim() && members[i][4] === true && members[i][3] === "admin"
      ) {

        operatorName =
          String(members[i][1]);

        operatorFound =
          true;

        break;

      }

    }


    if (!operatorFound) {

      return {
        success: false,
        message:
          '操作者が見つかりません。'
      };

    }


    // ------------------------------
    // 鍵検索
    // ------------------------------

    const keys =
      keySheet
        .getDataRange()
        .getValues();

    let keyRow =
      -1;

    let keyName =
      '';

    let universityStatus =
      '';

    let holderId =
      '';


    for (
      let i = 1;
      i < keys.length;
      i++
    ) {

      if (
        String(keys[i][0]).trim()
        ===
        String(keyId).trim()
      ) {

        keyRow =
          i + 1;

        keyName =
          String(keys[i][1]);

        universityStatus =
          String(keys[i][2]);

        holderId =
          String(keys[i][3] || '');

        break;

      }

    }


    if (keyRow === -1) {

      return {
        success: false,
        message:
          '鍵が見つかりません。'
      };

    }


    // ------------------------------
    // すでに大学から借りている
    // ------------------------------

    if (
      universityStatus === '貸出中'
    ) {

      return {
        success: false,
        message:
          'この鍵はすでに大学から借りています。'
      };

    }


    const now =
      new Date();


    // ------------------------------
    // 鍵シート更新
    //
    // C 大学貸出
    // D 所持者ID
    // E 大学貸出日時
    // F 所持開始日時
    // ------------------------------

    keySheet
      .getRange(keyRow, 3)
      .setValue('貸出中');

    // 大学から借りた時点では
    // 誰かが持っているとは限らない
    keySheet
      .getRange(keyRow, 4)
      .clearContent();

    keySheet
      .getRange(keyRow, 5)
      .setValue(now);

    keySheet
      .getRange(keyRow, 6)
      .clearContent();


    // ------------------------------
    // 履歴
    // ------------------------------

    historySheet.appendRow([

      Utilities.getUuid(),

      now,

      keyId,

      keyName,

      '大学貸出',

      operatorId,

      operatorName,

      '',

      '',

      ''

    ]);


    return {

      success: true,

      message:
        keyName +
        'を大学から借りました。',

      keyId:
        keyId,

      keyName:
        keyName

    };


  } finally {

    lock.releaseLock();

  }

}

// ==============================
// 大学へ鍵を返却する
// ==============================
function returnUniversityKey(
  keyId,
  operatorId
) {

  const lock =
    LockService.getScriptLock();

  lock.waitLock(10000);

  try {

    const ss =
      SpreadsheetApp.openById(
        prop_("SPREADSHEET_ID")
      );

    const keySheet =
      ss.getSheetByName('鍵');

    const memberSheet =
      ss.getSheetByName('部員');

    const historySheet =
      ss.getSheetByName('鍵履歴');


    // ------------------------------
    // 操作者
    // ------------------------------

    const members =
      memberSheet
        .getDataRange()
        .getValues();

    let operatorName =
      '';

    let operatorFound =
      false;

    for (
      let i = 1;
      i < members.length;
      i++
    ) {

      if (
        String(members[i][0]).trim()
        ===
        String(operatorId).trim() && members[i][4] === true && members[i][3] === "admin"
      ) {

        operatorName =
          String(members[i][1]);

        operatorFound =
          true;

        break;

      }

    }


    if (!operatorFound) {

      return {
        success: false,
        message:
          '操作者が見つかりません。'
      };

    }


    // ------------------------------
    // 鍵検索
    // ------------------------------

    const keys =
      keySheet
        .getDataRange()
        .getValues();

    let keyRow =
      -1;

    let keyName =
      '';

    let universityStatus =
      '';

    let holderId =
      '';

    let holderName =
      '';


    for (
      let i = 1;
      i < keys.length;
      i++
    ) {

      if (
        String(keys[i][0]).trim()
        ===
        String(keyId).trim()
      ) {

        keyRow =
          i + 1;

        keyName =
          String(keys[i][1]);

        universityStatus =
          String(keys[i][2]);

        holderId =
          String(keys[i][3] || '');

        break;

      }

    }


    if (keyRow === -1) {

      return {
        success: false,
        message:
          '鍵が見つかりません。'
      };

    }


    if (
      universityStatus !== '貸出中'
    ) {

      return {
        success: false,
        message:
          'この鍵は現在、大学から借りていません。'
      };

    }


    // ------------------------------
    // 現在の所持者
    // ------------------------------

    if (holderId) {

      for (
        let i = 1;
        i < members.length;
        i++
      ) {

        if (
          String(members[i][0]).trim()
          ===
          String(holderId).trim()
        ) {

          holderName =
            String(members[i][1]);

          break;

        }

      }

      // 所持者がいる状態では
      // 大学へ返却しない
      return {
        success: false,
        message:
          '現在、' +
          holderName +
          'さんがこの鍵を持っています。' +
          '先に鍵を手放してください。'
      };

    }


    const now =
      new Date();


    // ------------------------------
    // 鍵シート更新
    // ------------------------------

    keySheet
      .getRange(keyRow, 3)
      .setValue('返却済み');

    keySheet
      .getRange(keyRow, 4)
      .clearContent();

    keySheet
      .getRange(keyRow, 5)
      .clearContent();

    keySheet
      .getRange(keyRow, 6)
      .clearContent();


    // ------------------------------
    // 履歴
    // ------------------------------

    historySheet.appendRow([

      Utilities.getUuid(),

      now,

      keyId,

      keyName,

      '大学返却',

      operatorId,

      operatorName,

      '',

      '',

      ''

    ]);


    return {

      success: true,

      message:
        keyName +
        'を大学へ返却しました。',

      keyId:
        keyId,

      keyName:
        keyName

    };


  } finally {

    lock.releaseLock();

  }

}

// ==============================
// 鍵を持つ
// ==============================
function takeKey(keyId, memberId) {

  const lock =
    LockService.getScriptLock();

  lock.waitLock(10000);

  try {

    const ss =
      SpreadsheetApp.openById(
        prop_("SPREADSHEET_ID")
      );

    const keySheet =
      ss.getSheetByName('鍵');

    const memberSheet =
      ss.getSheetByName('部員');

    const historySheet =
      ss.getSheetByName('鍵履歴');


    // ------------------------------
    // 部員確認
    // ------------------------------

    const members =
      memberSheet
        .getDataRange()
        .getValues();

    let memberName =
      '';

    let memberFound =
      false;

    for (
      let i = 1;
      i < members.length;
      i++
    ) {

      if (
        String(members[i][0]).trim()
        ===
        String(memberId).trim() && members[i][4] === true
      ) {

        memberName =
          String(members[i][1]);

        memberFound =
          true;

        break;

      }

    }


    if (!memberFound) {

      return {
        success: false,
        message:
          '部員が見つかりません。'
      };

    }


    // ------------------------------
    // 鍵検索
    // ------------------------------

    const keys =
      keySheet
        .getDataRange()
        .getValues();

    let keyRow =
      -1;

    let keyName =
      '';

    let universityStatus =
      '';

    let holderId =
      '';


    for (
      let i = 1;
      i < keys.length;
      i++
    ) {

      if (
        String(keys[i][0]).trim()
        ===
        String(keyId).trim()
      ) {

        keyRow =
          i + 1;

        keyName =
          String(keys[i][1]);

        universityStatus =
          String(keys[i][2]);

        holderId =
          String(keys[i][3] || '');

        break;

      }

    }


    if (keyRow === -1) {

      return {
        success: false,
        message:
          '鍵が見つかりません。'
      };

    }


    // ------------------------------
    // 大学から借りていない
    // ------------------------------

    if (
      universityStatus !== '貸出中'
    ) {

      return {
        success: false,
        message:
          'この鍵は現在、大学から借りていません。'
      };

    }


    // ------------------------------
    // すでに誰かが持っている
    // ------------------------------

    if (holderId) {

      let holderName =
        '';

      for (
        let i = 1;
        i < members.length;
        i++
      ) {

        if (
          String(members[i][0]).trim()
          ===
          String(holderId).trim()
        ) {

          holderName =
            String(members[i][1]);

          break;

        }

      }

      return {
        success: false,
        message:
          'この鍵は現在、' +
          holderName +
          'さんが持っています。'
      };

    }


    const now =
      new Date();


    // ------------------------------
    // 所持者を設定
    // ------------------------------

    keySheet
      .getRange(keyRow, 4)
      .setValue(memberId);

    keySheet
      .getRange(keyRow, 6)
      .setValue(now);


    // ------------------------------
    // 履歴
    // ------------------------------

    historySheet.appendRow([

      Utilities.getUuid(),

      now,

      keyId,

      keyName,

      '所持開始',

      memberId,

      memberName,

      memberId,

      memberName,

      ''

    ]);


    return {

      success: true,

      message:
        keyName +
        'を持ちました。',

      keyId:
        keyId,

      keyName:
        keyName

    };


  } finally {

    lock.releaseLock();

  }

}

// ==============================
// 鍵を手放す
// ==============================
function releaseKey(keyId, memberId) {

  const lock =
    LockService.getScriptLock();

  lock.waitLock(10000);

  try {

    const ss =
      SpreadsheetApp.openById(
        prop_("SPREADSHEET_ID")
      );

    const keySheet =
      ss.getSheetByName('鍵');

    const memberSheet =
      ss.getSheetByName('部員');

    const historySheet =
      ss.getSheetByName('鍵履歴');


    const members =
      memberSheet
        .getDataRange()
        .getValues();

    let memberName =
      '';

    let memberFound =
      false;


    for (
      let i = 1;
      i < members.length;
      i++
    ) {

      if (
        String(members[i][0]).trim()
        ===
        String(memberId).trim() && members[i][4] === true
      ) {

        memberName =
          String(members[i][1]);

        memberFound =
          true;

        break;

      }

    }


    if (!memberFound) {

      return {
        success: false,
        message:
          '部員が見つかりません。'
      };

    }


    const keys =
      keySheet
        .getDataRange()
        .getValues();

    let keyRow =
      -1;

    let keyName =
      '';

    let holderId =
      '';


    for (
      let i = 1;
      i < keys.length;
      i++
    ) {

      if (
        String(keys[i][0]).trim()
        ===
        String(keyId).trim()
      ) {

        keyRow =
          i + 1;

        keyName =
          String(keys[i][1]);

        holderId =
          String(keys[i][3] || '');

        break;

      }

    }


    if (keyRow === -1) {

      return {
        success: false,
        message:
          '鍵が見つかりません。'
      };

    }


    if (!holderId) {

      return {
        success: false,
        message:
          '現在、この鍵を持っている人はいません。'
      };

    }


    // ------------------------------
    // 本人確認
    // ------------------------------

    if (
      holderId !==
      String(memberId).trim()
    ) {

      return {
        success: false,
        message:
          '現在この鍵を持っている人だけが、鍵を手放せます。'
      };

    }


    const now =
      new Date();


    // ------------------------------
    // 所持者を解除
    // ------------------------------

    keySheet
      .getRange(keyRow, 4)
      .clearContent();

    keySheet
      .getRange(keyRow, 6)
      .clearContent();


    // ------------------------------
    // 履歴
    // ------------------------------

    historySheet.appendRow([

      Utilities.getUuid(),

      now,

      keyId,

      keyName,

      '所持終了',

      memberId,

      memberName,

      memberId,

      memberName,

      ''

    ]);


    return {

      success: true,

      message:
        keyName +
        'を手放しました。',

      keyId:
        keyId,

      keyName:
        keyName

    };


  } finally {

    lock.releaseLock();

  }

}

// ==============================
// 鍵を別の部員へ渡す
// ==============================
function handoverKey(
  keyId,
  fromMemberId,
  toMemberId
) {

  const lock =
    LockService.getScriptLock();

  lock.waitLock(10000);

  try {

    const ss =
      SpreadsheetApp.openById(
        prop_("SPREADSHEET_ID")
      );

    const keySheet =
      ss.getSheetByName('鍵');

    const memberSheet =
      ss.getSheetByName('部員');

    const historySheet =
      ss.getSheetByName('鍵履歴');


    const members =
      memberSheet
        .getDataRange()
        .getValues();


    let fromName =
      '';

    let toName =
      '';

    let fromFound =
      false;

    let toFound =
      false;


    for (
      let i = 1;
      i < members.length;
      i++
    ) {

      const id =
        String(members[i][0]).trim();

      const name =
        String(members[i][1]);


      if (
        id ===
        String(fromMemberId).trim() && members[i][4] === true
      ) {

        fromName =
          name;

        fromFound =
          true;

      }


      if (
        id ===
        String(toMemberId).trim() && members[i][4] === true
      ) {

        toName =
          name;

        toFound =
          true;

      }

    }


    if (!fromFound) {

      return {
        success: false,
        message:
          '現在の所持者が見つかりません。'
      };

    }


    if (!toFound) {

      return {
        success: false,
        message:
          '渡す相手が見つかりません。'
      };

    }


    if (
      String(fromMemberId).trim()
      ===
      String(toMemberId).trim()
    ) {

      return {
        success: false,
        message:
          '同じ人には渡せません。'
      };

    }


    // ------------------------------
    // 鍵検索
    // ------------------------------

    const keys =
      keySheet
        .getDataRange()
        .getValues();

    let keyRow =
      -1;

    let keyName =
      '';

    let holderId =
      '';


    for (
      let i = 1;
      i < keys.length;
      i++
    ) {

      if (
        String(keys[i][0]).trim()
        ===
        String(keyId).trim()
      ) {

        keyRow =
          i + 1;

        keyName =
          String(keys[i][1]);

        holderId =
          String(keys[i][3] || '');

        break;

      }

    }


    if (keyRow === -1) {

      return {
        success: false,
        message:
          '鍵が見つかりません。'
      };

    }


    // ------------------------------
    // 現在の所持者か確認
    // ------------------------------

    if (
      holderId !==
      String(fromMemberId).trim()
    ) {

      return {
        success: false,
        message:
          '現在この鍵を持っている人ではありません。'
      };

    }


    const now =
      new Date();


    // ------------------------------
    // 所持者変更
    // ------------------------------

    keySheet
      .getRange(keyRow, 4)
      .setValue(toMemberId);

    keySheet
      .getRange(keyRow, 6)
      .setValue(now);


    // ------------------------------
    // 履歴
    // ------------------------------

    historySheet.appendRow([

      Utilities.getUuid(),

      now,

      keyId,

      keyName,

      '所持者変更',

      fromMemberId,

      fromName,

      toMemberId,

      toName,

      '手渡し'

    ]);


    return {

      success: true,

      message:
        keyName +
        'を' +
        toName +
        'さんに渡しました。',

      keyId:
        keyId,

      keyName:
        keyName

    };


  } finally {

    lock.releaseLock();

  }

}

// ==============================
// 当日の欠席・遅刻・早退を取得
// ==============================
// ==============================
// 今日の有効な欠席・遅刻・早退を取得
// ==============================
function getTodayAbsences() {
  const id = PropertiesService.getScriptProperties().getProperty('ABSENCE_CALENDAR_ID');
  const today = new Date();
  const date = Utilities.formatDate(today, 'Asia/Tokyo', 'M/d');
  if (!id) return {success: true, date, records: []};
  const calendar = CalendarApp.getCalendarById(id);
  if (!calendar) return {success: false, message: '出欠カレンダーが見つかりません。'};
  const records = new Map();
  calendar.getEventsForDay(today).forEach(ev => {
    if (!ev.isAllDayEvent()) return;
    const match = ev.getTitle().match(/^【(欠席|遅刻|早退)】(.+?)（(.+?)）(.*)$/);
    if (!match) return;
    const [, type, name, part, time] = match;
    records.set(JSON.stringify([type,name,part,time]), {type,name,part,time:time.trim()});
  });
  return {success: true, date, records: Array.from(records.values())};
}

// 今日から4日後までの予定
function getSchedule() {
  const scheduleId = PropertiesService.getScriptProperties().getProperty("SCHEDULE_CALENDAR_ID");
  if (!scheduleId) return {success: true, records: []};

  

  const calendar =
    CalendarApp.getCalendarById(scheduleId);

  if (!calendar) {
    return {
      success: false,
      message: 'カレンダーが見つかりません。'
    };
  }

  const today = new Date();

  const start = new Date(today);
  start.setHours(0, 0, 0, 0);

  const end = new Date(start);
  end.setDate(end.getDate() + 4);
  end.setHours(23, 59, 59, 999);

  const events =
    calendar.getEvents(start, end);

  const records = [];

  events.forEach(function(event) {

    records.push({
  title: event.getTitle(),

  date: Utilities.formatDate(
    event.getStartTime(),
    'Asia/Tokyo',
    'M/d'
  ),

  day: Utilities.formatDate(
    event.getStartTime(),
    'Asia/Tokyo',
    'E'
  ),

  allDay: event.isAllDayEvent(),

  startTime: event.isAllDayEvent()
    ? ''
    : Utilities.formatDate(
        event.getStartTime(),
        'Asia/Tokyo',
        'H:mm'
      ),

  endTime: event.isAllDayEvent()
    ? ''
    : Utilities.formatDate(
        event.getEndTime(),
        'Asia/Tokyo',
        'H:mm'
      ),

  // Googleカレンダーの詳細
  description:
    event.getDescription() || '',

  // 場所
  location:
    event.getLocation() || ''
});

  });

  return {
    success: true,
    records: records
  };
}
function getNotices() {

  const ss =
    SpreadsheetApp.openById(prop_("SPREADSHEET_ID"));

  const sheet =
    ss.getSheetByName('お知らせ');

  if (!sheet) {

    return {
      success: false,
      message: 'お知らせシートが見つかりません。',
      records: []
    };

  }

  const values =
    sheet.getDataRange().getValues();

  if (values.length <= 1) {

    return {
      success: true,
      records: []
    };

  }

  const now =
    new Date();

  const records = [];

  for (
    let i = 1;
    i < values.length;
    i++
  ) {

    const id =
      values[i][0];

    const start =
      values[i][1];

    const end =
      values[i][2];

    const content =
      values[i][3];

    const priority =
      values[i][4];

    if (!content) {
      continue;
    }

    if (
      !(start instanceof Date) ||
      !(end instanceof Date)
    ) {
      continue;
    }

    if (
      now < start ||
      now > end
    ) {
      continue;
    }

    records.push({

      id: id,

      // 並び替え用
      sortTime:
        start.getTime(),

      content: content,

      priority:
        priority || '通常',

      startTime:
        Utilities.formatDate(
          start,
          'Asia/Tokyo',
          'M/d H:mm'
        ),

      endTime:
        Utilities.formatDate(
          end,
          'Asia/Tokyo',
          'M/d H:mm'
        )

    });

  }

  // 掲載開始日時の新しい順
  records.sort(function(a, b) {

    return b.sortTime - a.sortTime;

  });

  // ブラウザ側にはDateオブジェクトを渡さない
  records.forEach(function(record) {

    delete record.sortTime;

  });

  return {

    success: true,

    records: records

  };

}