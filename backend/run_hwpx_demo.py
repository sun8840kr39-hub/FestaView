import os
import sys
import json
import uuid
import urllib.request
import pymysql
from dotenv import dotenv_values

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
HWPX_PATH = os.path.join(BASE_DIR, "sample_docs", "과업지시서_2027_상주곶감축제_TFS.hwpx")

if not os.path.exists(HWPX_PATH):
    print(f"[ERROR] 샘플 HWPX 파일을 찾을 수 없습니다: {HWPX_PATH}")
    sys.exit(1)

boundary = "----FestaViewBoundary" + uuid.uuid4().hex
filename = os.path.basename(HWPX_PATH)
with open(HWPX_PATH, "rb") as f:
    file_bytes = f.read()

parts = [
    (
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="title"\r\n\r\n'
        f"[시연] 2027 상주곶감축제 TFS 과업지시서 HWPX 업로드\r\n"
    ).encode("utf-8"),
    (
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="year"\r\n\r\n'
        f"2027\r\n"
    ).encode("utf-8"),
    (
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="file"; filename="{filename}"\r\n'
        f"Content-Type: application/octet-stream\r\n\r\n"
    ).encode("utf-8") + file_bytes + b"\r\n",
    f"--{boundary}--\r\n".encode("utf-8"),
]
body = b"".join(parts)

req = urllib.request.Request(
    "http://127.0.0.1:5000/api/projects/PRJ_REAL_01/docs",
    data=body,
    headers={"Content-Type": f"multipart/form-data; boundary={boundary}"},
    method="POST",
)

try:
    with urllib.request.urlopen(req, timeout=10) as resp:
        res = json.loads(resp.read().decode("utf-8"))
except Exception as e:
    print("[ERROR] 서버(127.0.0.1:5000)에 연결할 수 없습니다!")
    print("        먼저 '2_서버실행.bat'을 실행해서 서버 창을 켜둔 상태에서 다시 눌러주세요.")
    print(f"        상세 오류: {e}")
    sys.exit(1)

print(f"STATUS: {resp.status}")
print(f"ok={res['ok']}, source_type={res['source_type']}, original_file_deleted={res['original_file_deleted']}, pii_masked={res.get('pii_masked')}, saved_count={res['saved_count']}")
for d in res["docs"]:
    print(f"  - {d['doc_id']} | {d['category_id']} | {d['clause_summary'][:90].replace(chr(10), ' ')}...")

# Clean up temporary test rows so DB stays clean
cfg = dotenv_values(os.path.join(BASE_DIR, ".env"))
conn = pymysql.connect(
    host=cfg.get("DB_HOST", "127.0.0.1"),
    port=int(cfg.get("DB_PORT", "3306")),
    user=cfg.get("DB_USER", "root"),
    password=cfg.get("DB_PASSWORD", ""),
    database=cfg.get("DB_NAME", "festival_review"),
    charset="utf8mb4",
    autocommit=True,
)
try:
    with conn.cursor() as cur:
        doc_ids = [d["doc_id"] for d in res["docs"]]
        if doc_ids:
            fmt = ",".join(["%s"] * len(doc_ids))
            cur.execute(f"DELETE FROM official_docs WHERE doc_id IN ({fmt})", doc_ids)
        cur.execute("UPDATE projects SET doc_count = 2 WHERE project_id = 'PRJ_REAL_01'")
        print(f"\n[CLEANUP OK] Deleted {len(doc_ids)} test rows; PRJ_REAL_01 restored to clean state.")
finally:
    conn.close()
