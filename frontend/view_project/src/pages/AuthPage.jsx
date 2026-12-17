import { getSocialProviders, startSocialLogin, finishSocialLogin, hasSocialCallback } from '../services/socialAuth'
import { useNavigate } from 'react-router'
import AppLink from '../utils/AppLink'
import { authenticate } from '../services/auth'
import { useEffect, useRef, useState } from 'react'
import logo from '../assets/페스타뷰 로고.png'
import { authUrl, safeReturnPath } from '../utils/authNavigation'
import './AuthPage.css'

export default function AuthPage({ mode = 'login' }) {
  const navigate = useNavigate()
  const signup = mode === 'signup'
  const returnTo = safeReturnPath(new URLSearchParams(window.location.search).get('returnTo') || (window.location.pathname.startsWith('/auth/') ? '/' : window.location.pathname + window.location.search))
  const returnParams = new URLSearchParams(new URL(returnTo, window.location.origin).search)
  const authContext = ['SCR_04', 'SCR_05'].includes(returnParams.get('screen'))
    ? '가입·로그인 후 내 축제 작업실에서 프로젝트를 준비할 수 있어요.'
    : ['evidence', 'term_evidence', 'timing_evidence'].some(key => returnParams.has(key))
      ? '가입·로그인 후 선택한 조건의 후기 근거로 돌아갑니다.'
      : returnParams.get('screen') === 'SCR_02'
        ? '가입·로그인 후 보던 축제 분석으로 돌아갑니다. 담은 과제는 계정에 저장되어 다른 기기에서도 확인할 수 있어요.'
        : ''
  const [values, setValues] = useState({ name: '', email: '', password: '', confirm: '' })
  const [errors, setErrors] = useState({})
  const [visible, setVisible] = useState(false)
  const [notice, setNotice] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const fields = useRef({})
  const [providers,setProviders]=useState(null)
  const [socialBusy,setSocialBusy]=useState(hasSocialCallback)
  const callbackStarted=useRef(false)
  useEffect(()=>{
    const controller=new AbortController()
    getSocialProviders(controller.signal).then(setProviders).catch(e=>{if(e.name!=='AbortError')setProviders({})})
    return()=>controller.abort()
  },[])
  useEffect(()=>{
    if(callbackStarted.current||!hasSocialCallback())return
    callbackStarted.current=true
    finishSocialLogin().then(path=>navigate(path,{replace:true})).catch(e=>{setNotice(e.message);setSocialBusy(false)})
  },[navigate])
  useEffect(()=>{
    // Back from the provider restores this page as it was left, with the buttons still locked.
    const unlock=event=>{if(event.persisted)setSocialBusy(false)}
    window.addEventListener('pageshow',unlock)
    return()=>window.removeEventListener('pageshow',unlock)
  },[])
  const socialLogin=async(provider,label)=>{
    if(socialBusy||submitting)return
    if(!providers?.[provider]?.enabled){setNotice(`${label} 로그인은 아직 설정되지 않았습니다. 이메일 로그인을 이용해 주세요.`);return}
    setSocialBusy(true);setNotice('')
    try {await startSocialLogin(provider,returnTo)}catch(e){setNotice(e.status===503?`${label} 로그인 설정을 확인해 주세요.`:e.message);setSocialBusy(false)}
  }

  const update = event => { const { name, value } = event.target; setValues(previous => ({ ...previous, [name]: value })); setErrors(previous => ({ ...previous, [name]: '' })); setNotice('') }
  const submit = async event => {
    event.preventDefault()
    if (submitting || socialBusy) return
    const next = {}
    if (signup && !values.name.trim()) next.name = '이름을 입력해 주세요.'
    if (!values.email.trim()) next.email = '이메일을 입력해 주세요.'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) next.email = '이메일 주소를 확인해 주세요.'
    if (!values.password) next.password = '비밀번호를 입력해 주세요.'
    if (signup && values.password && values.password.length < 8) next.password = '비밀번호는 8자 이상 입력해 주세요.'
    if (signup && !values.confirm) next.confirm = '비밀번호를 다시 입력해 주세요.'
    else if (signup && values.password !== values.confirm) next.confirm = '비밀번호가 일치하지 않습니다.'
    setErrors(next)
    if (Object.keys(next).length) { fields.current[Object.keys(next)[0]]?.focus(); setNotice(''); return }
    setSubmitting(true); setNotice('')
    try {
      await authenticate(mode, values)
      navigate(returnTo, { replace: true })
    } catch (error) {
      if (error.status === 409) { setErrors({ email: '이미 가입된 이메일입니다.' }); fields.current.email?.focus() }
      else setNotice(error.status === 401 ? '이메일 또는 비밀번호를 확인해 주세요.' : error.message)
    } finally { setSubmitting(false) }
  }
  const field = (name, label, type, placeholder, autoComplete) => <label className="auth-field" key={name}>
    <span>{label}</span><div className="auth-input-wrap"><input ref={element => { fields.current[name] = element }} name={name} type={type} value={values[name]} onChange={update} placeholder={placeholder} autoComplete={autoComplete} aria-invalid={!!errors[name]} aria-describedby={errors[name] ? `auth-error-${name}` : undefined} />{name === 'password' && <button type="button" className="auth-reveal" aria-pressed={visible} onClick={() => setVisible(value => !value)}>{visible ? '숨기기' : '보기'}</button>}</div>
    {errors[name] && <small className="auth-error" id={`auth-error-${name}`}>{errors[name]}</small>}
  </label>
  return <main className="fv-auth-page">
    <AppLink className="auth-home" href="/">← 홈으로</AppLink>
    <div className="auth-shell"><AppLink className="auth-brand" href="/" aria-label="FestaView 홈"><img src={logo} alt="" /><span>FestaView</span></AppLink>
      <section className="auth-card" aria-labelledby="auth-title">
        <header><h1 id="auth-title">{signup ? '회원가입' : '로그인'}</h1><p>{signup ? 'FestaView를 시작해 보세요.' : '축제 자료와 개선 과제를 한곳에서 관리하세요.'}</p></header>
        {authContext && <p className="auth-context">{authContext}</p>}
        <div className="auth-socials">{[['naver', 'N', '네이버'], ['kakao', '●', '카카오'], ['google', 'G', 'Google']].map(([provider, icon, label]) => <button className={`auth-social ${provider}`} key={provider} type="button" disabled={socialBusy || submitting || providers===null} onClick={() => socialLogin(provider,label)}><span aria-hidden="true">{icon}</span>{label}로 계속하기</button>)}</div>
        {socialBusy && <p className="auth-notice" role="status">소셜 로그인을 확인하는 중입니다…</p>}
        <div className="auth-divider"><span>이메일로 {signup ? '회원가입' : '로그인'}</span></div>
        <form noValidate onSubmit={submit}>
          {signup && field('name', '이름', 'text', '이름', 'name')}
          {field('email', '이메일', 'email', 'name@example.com', 'email')}
          {field('password', '비밀번호', visible ? 'text' : 'password', signup ? '8자 이상 입력' : '비밀번호', signup ? 'new-password' : 'current-password')}
          {signup && field('confirm', '비밀번호 확인', visible ? 'text' : 'password', '비밀번호 다시 입력', 'new-password')}
          {notice && <p className="auth-notice" role="status">{notice}</p>}
          <button className="auth-submit" type="submit" disabled={submitting || socialBusy} aria-busy={submitting || socialBusy}>{submitting ? '처리 중…' : signup ? '회원가입' : '로그인'}</button>
        </form>
        <p className="auth-switch">{signup ? '이미 계정이 있으신가요?' : '아직 계정이 없으신가요?'} <AppLink href={authUrl(signup ? 'login' : 'signup', returnTo)}>{signup ? '로그인' : '회원가입'}</AppLink></p>
        
      </section>
      <AppLink className="auth-return" href={returnTo}>이전 화면으로 돌아가기</AppLink>
    </div>
  </main>
}
