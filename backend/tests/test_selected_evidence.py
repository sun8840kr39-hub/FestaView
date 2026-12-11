import os
os.environ.setdefault("SECRET_KEY", "local-unit-test-key-not-for-deployment")
"""Selection-generation regression tests: all DB access is replaced by an in-memory cursor."""
import sys
from pathlib import Path
from contextlib import contextmanager
import unittest
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import app as backend
from evidence_selection import parse_evidence_selection

REVIEWS = [
 {'review_id':'REV_A','tag_id':'TAG_A','tag_name':'혼잡','content':'선택한 주차 혼잡 근거','created_at':'2026-12-10','festival_id':'FEST_A','category_id':'CAT_PARKING','sentiment':'부정'},
 {'review_id':'REV_B','tag_id':'TAG_B','tag_name':'공간 부족','content':'선택하지 않은 공간 부족 근거','created_at':'2026-12-09','festival_id':'FEST_A','category_id':'CAT_PARKING','sentiment':'부정'},
 {'review_id':'REV_OTHER','tag_id':'TAG_A','tag_name':'혼잡','content':'다른 축제 근거','created_at':'2026-12-09','festival_id':'FEST_B','category_id':'CAT_PARKING','sentiment':'부정'},
 {'review_id':'REV_POS','tag_id':'TAG_A','tag_name':'혼잡','content':'긍정 근거','created_at':'2026-12-09','festival_id':'FEST_A','category_id':'CAT_PARKING','sentiment':'긍정'},
]
class Cursor:
 def execute(self,sql,params=()):
  sql=' '.join(sql.split()); self.rows=[]
  if sql.startswith(('INSERT','UPDATE')): writes.append((sql,params));return
  if 'FROM projects p' in sql:self.rows=[{'project_id':'PROJECT','user_id':'USER_TEST','festival_id':'FEST_A','festival_name':'검증 축제','stage':'대조','title':'테스트 프로젝트','doc_count':1,'updated_at':'2026-12-11 14:00:00'}]
  elif sql.startswith('SELECT category_name'):self.rows=[{'category_name':'주차'}]
  elif 'FROM official_docs' in sql:self.rows=[{'doc_id':'DOC','title':'운영 계획','year':2026,'page_ref':'p.1','clause_summary':'주차 동선 안내 인력을 배치한다.'}]
  elif sql.startswith('SELECT COUNT'):self.rows=[{'total':5,'negative':2}]
  elif 'FROM reviews r' in sql:
   rows=[r for r in REVIEWS if r['festival_id']==params[0] and r['category_id']==params[1] and r['sentiment']=='부정']
   if 'COALESCE(r.tag_id' in sql:
    import re
    n=re.search(r"COALESCE\(r.tag_id, 'untagged'\) IN \(([^)]+)\)",sql).group(1).count('%s')
    tags=params[2:2+n]; ids=params[2+n:-1]
    rows=[r for r in rows if (r['tag_id'] or 'untagged') in tags and r['review_id'] in ids]
   self.rows=rows[:params[-1]]
 def fetchone(self):return self.rows[0] if self.rows else None
 def fetchall(self):return self.rows
@contextmanager
def fake_cursor(commit=False):yield Cursor()
writes=[]
class SelectionTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  from unittest.mock import patch
  cls.cursor_patch=patch.object(backend,'get_cursor',fake_cursor)
  cls.id_patch=patch.object(backend,'_next_id',lambda *args:'ACT_TEST')
  cls.cursor_patch.start();cls.id_patch.start()
 @classmethod
 def tearDownClass(cls):
  cls.cursor_patch.stop();cls.id_patch.stop()
 def setUp(self):writes.clear();self.client=backend.app.test_client();self.headers={'Authorization':f'Bearer {backend._issue_token("USER_TEST")}'}
 def request(self,**extra):return self.client.post('/api/projects/PROJECT/actions/generate',headers=self.headers,json={'category_id':'CAT_PARKING','use_llm':False,**extra})
 def test_selected_only(self):
  result=self.request(tag_ids=['TAG_A'],review_ids=['REV_A'])
  self.assertEqual(result.status_code,201)
  body=result.get_json();self.assertEqual(body['result']['evidence_review_ids'],['REV_A'])
  self.assertEqual(body['inputs']['reviews_sent'],1)
  self.assertEqual(body['inputs']['selected_tag_ids'],['TAG_A'])
  self.assertNotIn('공간 부족',body['result']['issue_evidence'])
  self.assertTrue(writes)
 def test_invalid_scope_does_not_write(self):
  for review in ['REV_OTHER','REV_POS','REV_UNKNOWN','REV_B']:
   with self.subTest(review=review):
    self.assertEqual(self.request(tag_ids=['TAG_A'],review_ids=[review]).status_code,422)
    self.assertEqual(writes,[])
 def test_empty_selection_does_not_expand_to_category(self):
  self.assertEqual(self.request(tag_ids=[],review_ids=[]).status_code,400)
  self.assertEqual(self.request(tag_ids=['TAG_A']).status_code,400)
  self.assertEqual(writes,[])
 def test_legacy_request_keeps_working(self):self.assertEqual(self.request().status_code,201)
 def test_prompt_does_not_include_unselected_evidence(self):
  selection=parse_evidence_selection({'tag_ids':['TAG_A'],'review_ids':['REV_A']})
  data=backend._collect_action_inputs(Cursor(),{'festival_id':'FEST_A'},'CAT_PARKING',selection)
  prompt=backend._build_prompt({'festival_name':'검증 축제'},data)
  self.assertIn('REV_A',prompt);self.assertNotIn('REV_B',prompt);self.assertNotIn('선택하지 않은 공간 부족 근거',prompt)
 def test_input_types_and_limit(self):
  for payload in [{'tag_ids':'TAG_A','review_ids':['REV_A']},{'tag_ids':['TAG_A'],'review_ids':['R']*31}]:
   with self.assertRaises(ValueError):parse_evidence_selection(payload)
if __name__=='__main__':unittest.main(verbosity=2)
