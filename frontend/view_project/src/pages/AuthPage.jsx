import { useRef, useState } from 'react'
import logo from '../assets/페스타뷰 로고.png'
import { authUrl, safeReturnPath } from '../utils/authNavigation'
import './AuthPage.css'

export default function AuthPage({ mode = 'login' }) {
  const signup = mode === 'signup'
  const returnTo = safeReturnPath(new URLSearchParams(window.location.search).get('returnTo'))
  const [values, setValues] = useState({ name: '', email: '', password: '', confirm: '' })
  const [errors, setErrors] = useState({})
  const [visible, setVisible] = useState(false)
  const [notice, setNotice] = useState('')
  const fields = useRef({})
  const update = event => { const { name, value } = event.target; setValues(previous => ({ ...previous, [name]: value })); setErrors(previous => ({ ...previous, [name]: '' })); setNotice('') }
  const submit = event => {
    event.preventDefault()
    const next = {}
    if (signup && !values.name.trim()) next.name = '이름을 입력해 주세요.'
    if (!values.email.trim()) next.email = '이메일을 입력해 주세요.'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) next.email = '이메일 주소를 확인해 주세요.'
    if (!values.password) next.password = '비밀번호를 입력해 주세요.'
    if (signup && !values.confirm) next.confirm = '비밀번호를 다시 입력해 주세요.'
    else if (signup && values.password !== values.confirm) next.confirm = '비밀번호가 일치하지 않습니다.'
    setErrors(next)
    if (Object.keys(next).length) { fields.current[Object.keys(next)[0]]?.focus(); setNotice(''); return }
    setNotice(signup ? '입력 내용을 확인했습니다. 회원가입 기능은 연결 준비 중이며, 계정은 생성되지 않았습니다.' : '로그인 기능은 연결 준비 중입니다. 입력 정보는 전송되지 않았습니다.')
  }
  const field = (name, label, type, placeholder, autoComplete) => <label className="auth-field" key={name}>
    <span>{label}</span><div className="auth-input-wrap"><input ref={element => { fields.current[name] = element }} name={name} type={type} value={values[name]} onChange={update} placeholder={placeholder} autoComplete={autoComplete} aria-invalid={!!errors[name]} aria-describedby={errors[name] ? `auth-error-${name}` : undefined} />{name === 'password' && <button type="button" className="auth-reveal" aria-pressed={visible} onClick={() => setVisible(value => !value)}>{visible ? '숨기기' : '보기'}</button>}</div>
    {errors[name] && <small className="auth-error" id={`auth-error-${name}`}>{errors[name]}</small>}
  </label>
  return <main className="fv-auth-page">
    <a className="auth-home" href="/">← 홈으로</a>
    <div className="auth-shell"><a className="auth-brand" href="/" aria-label="FestaView 홈"><img src={logo} alt="" /><span>FestaView</span></a>
      <section className="auth-card" aria-labelledby="auth-title">
        <header><h1 id="auth-title">{signup ? '회원가입' : '로그인'}</h1><p>{signup ? 'FestaView를 시작해 보세요.' : '축제 자료와 개선 과제를 한곳에서 관리하세요.'}</p></header>
        {returnTo.includes('SCR_04') || returnTo.includes('SCR_05') ? <p className="auth-context">내 축제 작업실을 이용하려면 로그인이 필요합니다.</p> : null}
        <div className="auth-socials">{[['naver', 'N', '네이버'], ['kakao', '●', '카카오'], ['google', 'G', 'Google']].map(([provider, icon, label]) => <button className={`auth-social ${provider}`} key={provider} type="button" onClick={() => setNotice(`${label} 로그인은 연결 준비 중입니다.`)}><span aria-hidden="true">{icon}</span>{label}로 계속하기</button>)}</div>
        <div className="auth-divider"><span>이메일로 {signup ? '회원가입' : '로그인'}</span></div>
        <form noValidate onSubmit={submit}>
          {signup && field('name', '이름', 'text', '이름', 'name')}
          {field('email', '이메일', 'email', 'name@example.com', 'email')}
          {field('password', '비밀번호', visible ? 'text' : 'password', '비밀번호', signup ? 'new-password' : 'current-password')}
          {signup && field('confirm', '비밀번호 확인', visible ? 'text' : 'password', '비밀번호 다시 입력', 'new-password')}
          {notice && <p className="auth-notice" role="status">{notice}</p>}
          <button className="auth-submit" type="submit">{signup ? '회원가입' : '로그인'}</button>
        </form>
        <p className="auth-switch">{signup ? '이미 계정이 있으신가요?' : '아직 계정이 없으신가요?'} <a href={authUrl(signup ? 'login' : 'signup', returnTo)}>{signup ? '로그인' : '회원가입'}</a></p>
        <p className="auth-connection">인증 서비스 연결 준비 중</p>
      </section>
      <a className="auth-return" href={returnTo}>이전 화면으로 돌아가기</a>
    </div>
  </main>
}
