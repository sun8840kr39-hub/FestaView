"""Project editor document with optimistic concurrency; browser copies never auto-import."""
from flask import jsonify, request

def register_project_drafts(app, login_required, get_cursor, owned, bad):
    @app.route('/api/projects/<project_id>/draft-document', methods=['GET', 'PUT'])
    @login_required
    def project_draft_document(project_id, auth_user_id):
        body = request.get_json(silent=True) if request.method == 'PUT' else None
        if request.method == 'PUT':
            if not isinstance(body, dict) or not isinstance(body.get('draft'), str) or len(body['draft']) > 500000 or type(body.get('revision')) is not int or body['revision'] < 0:
                return bad('초안 내용과 저장 버전을 확인해 주세요', 400)
        with get_cursor(commit=request.method == 'PUT') as cur:
            project, error = owned(cur, project_id, auth_user_id, need='editor' if body is not None else 'viewer')
            if error: return error
            if body is not None:
                if body['revision'] == 0:
                    cur.execute('INSERT IGNORE INTO project_draft_documents (project_id,draft,revision,updated_by) VALUES (%s,%s,1,%s)', (project_id,body['draft'],auth_user_id))
                else:
                    cur.execute('UPDATE project_draft_documents SET draft=%s,revision=revision+1,updated_by=%s WHERE project_id=%s AND revision=%s', (body['draft'],auth_user_id,project_id,body['revision']))
                if cur.rowcount != 1:
                    return bad('다른 화면에서 초안이 변경되었습니다. 현재 내용을 복사해 보관한 뒤 서버 초안을 다시 불러와 주세요.',409)
            cur.execute('SELECT draft,revision,updated_by,updated_at FROM project_draft_documents WHERE project_id=%s',(project_id,))
            row=cur.fetchone()
        if row and row.get('updated_at'): row['updated_at']=str(row['updated_at'])
        return jsonify(ok=True,data=row)
