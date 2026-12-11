import sys
import unittest
from pathlib import Path
from contextlib import contextmanager
from flask import Flask

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from timing_global import register_global_timing

class GlobalTimingTests(unittest.TestCase):
    def setUp(self):
        self.auth=None
        self.rows=[dict(review_id=f'R{i}',festival_id='FST_REAL_01',festival_name='축제',
                        category_id='CAT_PARKING',category_name='주차',tag_id=None,tag_name=None,
                        source='네이버 블로그',content='비가 와서 불편',sentiment='부정',created_at='2025-05-01') for i in range(12)]
        self.rows.append(dict(self.rows[0],review_id='UNKNOWN',created_at=None))
        outer=self
        class Cursor:
            def execute(self,sql):
                assert sql.lstrip().startswith('SELECT'), 'Unexpected DB mutation'
                self.categories=sql.startswith('SELECT category_id')
            def fetchall(self):
                return [{'category_id':'CAT_PARKING','category_name':'주차'}] if self.categories else [dict(row) for row in outer.rows]
        @contextmanager
        def cursor(): yield Cursor()
        self.app=Flask(__name__)
        register_global_timing(self.app,cursor,lambda:self.auth)
        self.client=self.app.test_client()

    def test_month_nulls_and_environment(self):
        body=self.client.get('/api/analytics/timing').get_json()
        self.assertEqual(body['meta']['total_reviews'],13)
        self.assertEqual(body['meta']['null_date_count'],1)
        self.assertEqual(body['monthly'][4]['total'],12)
        self.assertEqual(body['context_signals']['weather'][0]['total'],13)

    def test_guest_cap_and_authenticated_pagination(self):
        url='/api/analytics/timing/reviews?kind=month&value=5&offset=10'
        guest=self.client.get(url).get_json()
        self.assertEqual(guest['offset'],0)
        self.assertEqual(len(guest['data']),10)
        self.assertTrue(guest['guest_limited'])
        self.auth='U1'
        member=self.client.get(url).get_json()
        self.assertEqual(len(member['data']),2)
        self.assertEqual(member['data'][0]['review_id'],'R10')
        self.assertTrue(member['data'][0]['highlights'])

    def test_year_does_not_invent_unknown_dates(self):
        body=self.client.get('/api/analytics/timing?year=2025').get_json()
        self.assertEqual(body['meta']['total_reviews'],12)
        self.assertEqual(body['meta']['null_date_count'],0)

    def test_invalid_filters_fail(self):
        for query in ['year=invalid','category_id=unknown']:
            self.assertEqual(self.client.get('/api/analytics/timing?'+query).status_code,400)
        for query in ['kind=month&value=0','kind=weather&value=unknown']:
            self.assertEqual(self.client.get('/api/analytics/timing/reviews?'+query).status_code,400)

if __name__=='__main__': unittest.main()
