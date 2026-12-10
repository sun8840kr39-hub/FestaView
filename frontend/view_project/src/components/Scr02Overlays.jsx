import AppLink from '../utils/AppLink'
import { authUrl } from '../utils/authNavigation'
import { useEffect, useRef, useState } from 'react'
import { collectionChannels } from '../data/channelSamples'

function Modal({ title, children, onClose, sheet = false }) {
  const ref = useRef(null)
  useEffect(() => { ref.current?.showModal() }, [])
  return <dialog className={`scr02-modal${sheet ? ' scr02-sheet' : ''}`} aria-label={title} ref={ref} onCancel={event => { event.preventDefault(); onClose() }} onClose={onClose}><header><h2>{title}</h2><button type="button" onClick={onClose} aria-label="닫기">×</button></header>{children}</dialog>
}
export function AuthDialog({ mode, onClose, onSwitch }) {
  return <Modal title={mode === 'signup' ? '회원가입' : '로그인'} onClose={onClose}><p>로그인·회원가입 화면 시안입니다. 인증 API는 아직 연결되지 않았습니다.</p><label>이메일<input type="email" autoComplete="email" placeholder="이메일을 입력하세요" /></label><label>비밀번호<input type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} placeholder="비밀번호를 입력하세요" /></label><button className="scr02-primary" type="button" disabled>{mode === 'signup' ? '회원가입' : '로그인'} · 연결 예정</button><button type="button" className="scr02-link" onClick={() => onSwitch(mode === 'signup' ? 'login' : 'signup')}>{mode === 'signup' ? '로그인으로 이동' : '회원가입으로 이동'}</button></Modal>
}
export function EvidencePanel({ data, initial, onClose }) {
  const [topic, setTopic] = useState(initial.topic)
  const [tag, setTag] = useState(initial.tag)
  const [channel, setChannel] = useState(initial.channel)
  const [sentiment, setSentiment] = useState(initial.sentiment || '전체')
  const matchingIssues = data.issues.filter(issue => topic === '전체' || issue.topicName === topic)
  const reviews = matchingIssues.filter(issue => tag === '전체' || issue.name === tag).flatMap(issue => issue.reviews.map(review => ({ ...review, topic: issue.topicName, tag: issue.name }))).filter(review => (channel === '전체' || review.source === channel) && (sentiment === '전체' || review.sentiment === sentiment))
  return <Modal title="후기 근거 전체 보기" sheet onClose={onClose}><p className="scr02-note">가상 후기 예시입니다.</p><div className="scr02-panel-filters"><label>항목<select value={topic} onChange={event => { setTopic(event.target.value); setTag('전체') }}>{['전체', ...data.topics.map(item => item.name)].map(value => <option key={value}>{value}</option>)}</select></label><label>세부 문제<select value={tag} onChange={event => setTag(event.target.value)}>{['전체', ...new Set(matchingIssues.map(issue => issue.name))].map(value => <option key={value}>{value}</option>)}</select></label><label>감성<select value={sentiment} onChange={event => setSentiment(event.target.value)}>{['전체', '긍정', '부정', '중립'].map(value => <option key={value}>{value}</option>)}</select></label><label>수집 채널<select value={channel} onChange={event => setChannel(event.target.value)}>{['전체', ...collectionChannels].map(value => <option key={value}>{value}</option>)}</select></label></div><p aria-live="polite">후기 {reviews.length}문장</p>{reviews.slice(0, 10).map(review => <article className="scr02-panel-review" key={review.sampleId}><header><span>{review.source} · {review.sourceId}</span><span className="scr02-risk">부정</span></header><blockquote>{review.textBefore}<mark>{review.highlight}</mark>{review.textAfter}</blockquote><footer><span>{review.date} · {review.topic} / {review.tag}</span>{/^https?:\/\//i.test(review.link?.value || '') ? <AppLink href={review.link.value} target="_blank" rel="noopener noreferrer">원문 보기 ↗</AppLink> : <span>원문 미제공</span>}</footer></article>)}{!reviews.length && <p className="scr02-note">조건에 맞는 후기가 없습니다.</p>}{reviews.length > 10 && <p className="scr02-note">비로그인 미리보기는 10문장까지 표시합니다. 후기 근거를 더 확인하려면 로그인해 주세요. <AppLink className="scr02-link" href={authUrl('login', '/?screen=SCR_02&evidence=' + encodeURIComponent(JSON.stringify({ topic, tag, channel, sentiment })))}>로그인</AppLink></p>}</Modal>
}

