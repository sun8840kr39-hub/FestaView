"""Narrow adapter for the team's analytics helper, without unrelated routes."""
from flask import jsonify, request
from analytics import analyze_sentence, LEXICON_VERSION

def register_highlight_api(app):
    @app.post('/api/analytics/highlights')
    def compute_review_highlights():
        body = request.get_json(silent=True) or {}
        if isinstance(body.get('texts'), list):
            texts = body['texts'][:200]
            return jsonify(ok=True, lexicon_version=LEXICON_VERSION, count=len(texts),
                           data=[analyze_sentence(str(text or '')) for text in texts])
        if body.get('text') is None:
            return jsonify(ok=False, error='text 또는 texts(배열)가 필요합니다'), 400
        return jsonify(ok=True, lexicon_version=LEXICON_VERSION,
                       data=analyze_sentence(str(body['text'])))
