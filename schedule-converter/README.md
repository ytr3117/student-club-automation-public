# 部屋割り予定表 → カレンダー用CSV

月ごとの部屋割り表から予定を抽出し、Google Calendarのインポート向けCSVに変換します。予約を変更したりカレンダーへ直接書き込んだりせず、管理者が内容を確認してインポートします。

## 準備と実行
Python 3.10以上を推奨。PowerShellでこのフォルダを開きます。

```powershell
python -m pip install -r requirements.txt
python excel_to_csv.py "2027予定.xlsx"
python excel_to_csv.py "2027予定.xlsx" --month 6
python excel_to_csv.py "2027予定.xlsx" --split --out-dir output
```

Windowsで `python` が認識されず `py` が利用できる場合は、上記の `python` を `py` に置き換えてください。入力ファイルを指定してください。既存の `カレンダー用_全月.csv` は上書きされるので注意してください。月別分割は年と月ごと（例：カレンダー用_2027-06.csv）に出力します。

## 入力形式
Excelシート名は「予定表」（`--sheet` で変更可能）。月見出し行に「1月」などを記入し、日付・曜日の右側に部屋名を配置します。日付行に時刻範囲、直下の補足行にパート名を記入します。日付はExcelの日付型または YYYY/MM/DD としてください。
CSVの入力例 [sample_schedule.csv](examples/sample_schedule.csv) も動作します。Excelで開き、同等のレイアウトを.xlsxとして保存する場合はシート名を「予定表」に設定してください。

```powershell
python excel_to_csv.py examples/sample_schedule.csv -o output.csv
python -m unittest discover -s tests
```

[出力サンプル](examples/sample_output.csv)

## インポート前の確認
- 不正な時間（9--19、？など）、部屋名の欠損は警告し、該当予定を出力しません。
- 会場名だけがある列も予定列として処理します。同名の部屋は列番号を加えて区別しますが、会場は自動判定できないため元表と照合してください。
- 日付の月と見出しの月が異なる場合は警告し、実際の日付を優先します。
- 正常な時刻範囲のある日付行のみ対応。日をまたぐ予定、自由形式のメモや複数の時間帯があるセルは非対応です。
- 出力先は検証用カレンダーとし、CSVの全行を確認してから本番にインポートしてください。月指定の場合も全月分の入力を検査するため、対象月以外の警告が表示される場合があります。同じCSVの再インポートは重複につながるため注意してください。
