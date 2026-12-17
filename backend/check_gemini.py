"""Run a small real API check without changing project drafts or DB records."""
import os
from pathlib import Path
from dotenv import dotenv_values
from pydantic import BaseModel
from gemini_draft import generate

class CheckResult(BaseModel):
    message: str

if __name__ == '__main__':
    config=dotenv_values(Path(__file__).with_name('.env'))
    key=config.get('GEMINI_API_KEY') or os.getenv('GEMINI_API_KEY','')
    model=config.get('GEMINI_MODEL') or 'gemini-3.5-flash-lite'
    result,reason=generate(key.strip(),model,'한국어로 짧게 응답하세요.',
                          '연결 확인용입니다. message에 연결되었습니다라고 작성하세요.',CheckResult)
    print('Gemini connection:', 'OK' if result else 'FAILED')
    print('Model:',model)
    print(result.message if result else reason)
    raise SystemExit(0 if result else 1)
