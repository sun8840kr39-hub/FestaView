import sys
import unittest
from pathlib import Path
from contextlib import contextmanager
from functools import wraps
from flask import Flask
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from project_drafts import register_project_drafts

class Cursor:
    def __init__(self,rows): self.rows=rows; self.rowcount=0; self.result=None
    def execute(self,sql,args):
        self.rowcount=0
        if sql.startswith('INSERT'):
            key,draft,owner=args
            if key not in self.rows:
                self.rows[key]=dict(draft=draft,revision=1,updated_by=owner,updated_at=None); self.rowcount=1
        elif sql.startswith('UPDATE'):
            draft,owner,key,revision=args
            if key in self.rows and self.rows[key]['revision']==revision:
                self.rows[key].update(draft=draft,revision=revision+1,updated_by=owner); self.rowcount=1
        else: self.result=self.rows.get(args[0])
    def fetchone(self): return dict(self.result) if self.result else None

class DraftSyncTests(unittest.TestCase):
    def setUp(self):
        self.rows={}; app=Flask(__name__)
        @contextmanager
        def cursor(**kwargs): yield Cursor(self.rows)
        def auth(view):
            @wraps(view)
            def wrapped(**kwargs): return view(auth_user_id='owner',**kwargs)
            return wrapped
        def owned(cur,project,owner,need):
            return ({'project_id':project},None) if project=='mine' else (None,({'ok':False},403))
        register_project_drafts(app,auth,cursor,owned,lambda msg,status=400:({'ok':False,'error':msg},status))
        self.a=app.test_client(); self.b=app.test_client(); self.url='/api/projects/mine/draft-document'
    def test_devices_share_editor_and_stale_write_is_rejected(self):
        self.assertIsNone(self.a.get(self.url).json['data'])
        self.assertEqual(self.a.put(self.url,json={'draft':'완성본','revision':0}).status_code,200)
        self.assertEqual(self.b.get(self.url).json['data']['draft'],'완성본')
        self.assertEqual(self.b.put(self.url,json={'draft':'옛 브라우저','revision':0}).status_code,409)
        self.assertEqual(self.a.put(self.url,json={'draft':'수정본','revision':1}).status_code,200)
        self.assertEqual(self.b.put(self.url,json={'draft':'오래된 편집','revision':1}).status_code,409)
        self.assertEqual(self.b.get(self.url).json['data']['draft'],'수정본')
    def test_invalid_and_other_project_cannot_write(self):
        for body in [{},{'draft':42,'revision':0},{'draft':'x','revision':True},{'draft':'x','revision':-1}]:
            self.assertEqual(self.a.put(self.url,json=body).status_code,400)
        self.assertEqual(self.a.get('/api/projects/other/draft-document').status_code,403)
        self.assertEqual(self.rows,{})
if __name__=='__main__': unittest.main()
