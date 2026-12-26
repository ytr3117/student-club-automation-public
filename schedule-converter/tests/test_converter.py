import csv
import tempfile
import unittest
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from excel_to_csv import extract_events, load_rows, parse_time_range, main

class ConverterTests(unittest.TestCase):
    def test_time(self):
        self.assertEqual(parse_time_range('16:30-19'),('16:30','19:00'))
        for bad in ['9--19','25-26','19-16','9:70-12','？']:
            self.assertIsNone(parse_time_range(bad))
    def test_sample(self):
        ev,w=extract_events(load_rows(ROOT/'examples/sample_schedule.csv'))
        self.assertEqual(len(ev),4)
        self.assertEqual(len(w),1)
        self.assertEqual(ev[1]['Subject'],'16:30-20:30（金管）')
        self.assertEqual(ev[0]['Location'],'会場A')
    def test_filter_split(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.assertEqual(main([str(ROOT/'examples/sample_schedule.csv'),'--month','1','--out-dir',tmp]),0)
            self.assertEqual(main([str(ROOT/'examples/sample_schedule.csv'),'--split','--out-dir',tmp]),0)
            for fname,month,count in [('カレンダー用_1月.csv','01',3),('カレンダー用_2027-01.csv','01',3),('カレンダー用_2027-02.csv','02',1)]:
                with open(Path(tmp)/fname,encoding='utf-8-sig') as f: rows=list(csv.DictReader(f))
                self.assertEqual(len(rows),count)
                self.assertTrue(all(r['Start Date'].startswith(month+'/') for r in rows))
if __name__=='__main__': unittest.main()
