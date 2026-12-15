"""Read-only cross-festival timing analysis. Virtual data is excluded."""
from flask import request, jsonify
from analytics import TIMING_CONTEXT_GROUPS, _sentiment_stats, analyze_sentence

def register_global_timing(app, get_cursor, optional_user, review_access_limited=None):
    def load():
        category = request.args.get('category_id', '').strip()
        year = request.args.get('year', '').strip()
        if year and (not year.isdigit() or not 1900 <= int(year) <= 2200):
            raise ValueError('작성 연도가 올바르지 않습니다.')
        with get_cursor() as cur:
            cur.execute('SELECT category_id,category_name FROM categories ORDER BY sort_order')
            categories = cur.fetchall()
            if category and category not in {c['category_id'] for c in categories}:
                raise ValueError('운영 항목이 올바르지 않습니다.')
            cur.execute("""SELECT r.review_id,r.festival_id,f.name AS festival_name,r.category_id,
                c.category_name,r.tag_id,t.tag_name,r.source,r.content,r.sentiment,
                DATE_FORMAT(r.created_at,'%Y-%m-%d') AS created_at
                FROM reviews r JOIN festivals f ON f.festival_id=r.festival_id
                JOIN categories c ON c.category_id=r.category_id
                LEFT JOIN tags t ON t.tag_id=r.tag_id
                WHERE LEFT(r.festival_id,9)='FST_REAL_' AND r.sentiment IN ('긍정','부정')
                ORDER BY r.created_at DESC,r.review_id""")
            all_rows = cur.fetchall()
        years = sorted({r['created_at'][:4] for r in all_rows if r['created_at']})
        rows = [r for r in all_rows if (not category or r['category_id']==category)
                and (not year or (r['created_at'] and r['created_at'][:4]==year))]
        return rows, categories, years

    def match(row, kind, value):
        if kind == 'month':
            return bool(row['created_at'] and int(row['created_at'][5:7]) == int(value))
        words = dict(TIMING_CONTEXT_GROUPS[kind])[value]
        return any(word in (row['content'] or '') for word in words)

    def stats(rows):
        pos=sum(r['sentiment']=='긍정' for r in rows)
        return {**_sentiment_stats(pos,len(rows)-pos),
                'festival_count':len({r['festival_id'] for r in rows})}

    @app.get('/api/analytics/timing')
    def global_timing():
        try:
            rows,categories,years=load()
        except ValueError as e:
            return jsonify(ok=False,error=str(e)),400
        monthly=[{'month':m,'label':f'{m}월',**stats([r for r in rows if match(r,'month',m)])}
                 for m in range(1,13)]
        contexts={group:[{'label':label,**stats([r for r in rows if match(r,group,label)])}
                         for label,_ in entries] for group,entries in TIMING_CONTEXT_GROUPS.items()}
        sources={r['festival_id']:r['festival_name'] for r in rows}
        return jsonify(ok=True,monthly=monthly,context_signals=contexts,categories=categories,years=years,
                       meta={'total_reviews':len(rows),'null_date_count':sum(not r['created_at'] for r in rows),
                             'festival_count':len(sources),'festivals':[{'festival_id':k,'name':v} for k,v in sources.items()],
                             'scope':'전체 실제 축제 · 가상 데이터 제외'})

    @app.get('/api/analytics/timing/reviews')
    def global_timing_reviews():
        try:
            rows,_,_=load()
            kind=request.args.get('kind','month'); value=request.args.get('value','')
            if kind=='month':
                if not value.isdigit() or not 1<=int(value)<=12: raise ValueError('월이 올바르지 않습니다.')
            elif kind not in TIMING_CONTEXT_GROUPS or value not in dict(TIMING_CONTEXT_GROUPS[kind]):
                raise ValueError('환경 조건이 올바르지 않습니다.')
            offset=max(0,int(request.args.get('offset',0)))
            rows=[r for r in rows if match(r,kind,value)]
        except ValueError as e:
            return jsonify(ok=False,error=str(e)),400
        user_id=optional_user()
        authenticated=user_id is not None
        limited=review_access_limited(user_id) if review_access_limited else not authenticated
        if limited: offset=0
        shown=[]
        for row in rows[offset:offset+10]:
            row=dict(row); row['highlights']=analyze_sentence(row['content'] or '')['highlights']; shown.append(row)
        return jsonify(ok=True,total=len(rows),data=shown,offset=offset,limit=10,
                       authenticated=authenticated,guest_limited=not authenticated and len(rows)>10,
                       review_limited=limited,accessible_total=min(len(rows),10) if limited else len(rows))
