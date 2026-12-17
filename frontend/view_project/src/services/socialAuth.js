import { authRequest, acceptSocialToken } from './auth'
import { safeReturnPath } from '../utils/authNavigation'

const FLOW_KEY='festaview-oauth-flow'
const ERRORS={cancelled:'소셜 로그인을 취소했습니다.',expired:'로그인 시간이 만료되었습니다. 다시 시도해 주세요.'}
const HOSTS={kakao:'kauth.kakao.com',naver:'nid.naver.com',google:'accounts.google.com'}

export async function getSocialProviders(signal) {
  const response=await fetch('/api/auth/oauth/providers',{signal})
  const body=await response.json()
  if(!response.ok||!body.ok)throw new Error('소셜 로그인 정보를 확인하지 못했습니다.')
  return body.providers
}

export async function startSocialLogin(provider,returnTo) {
  if(!HOSTS[provider])throw new Error('지원하지 않는 로그인 방식입니다.')
  const flow=crypto.randomUUID()
  const next=new URL('/auth/login',window.location.origin)
  next.searchParams.set('oauth_flow',flow)
  const result=await authRequest(`oauth/${provider}/login?${new URLSearchParams({mode:'json',next:next.href})}`,{token:null})
  const url=new URL(result.authorize_url)
  if(url.protocol!=='https:'||url.hostname!==HOSTS[provider])throw new Error('인증 주소를 확인할 수 없습니다.')
  try {sessionStorage.setItem(FLOW_KEY,JSON.stringify({flow,provider,returnTo:safeReturnPath(returnTo),createdAt:Date.now()}))}
  catch {throw new Error('브라우저 저장소를 사용할 수 없어 소셜 로그인을 시작할 수 없습니다.')}
  window.location.assign(url.href)
}

export function hasSocialCallback() {
  const params=new URLSearchParams(window.location.hash.slice(1))
  return params.has('token')||params.has('oauth_error')
}

export async function finishSocialLogin() {
  const params=new URLSearchParams(window.location.hash.slice(1))
  const token=params.get('token'),provider=params.get('provider'),failure=params.get('oauth_error')
  const url=new URL(window.location.href),flow=url.searchParams.get('oauth_flow')
  // Remove credentials from the visible URL before network requests or errors.
  url.hash='';url.searchParams.delete('oauth_flow')
  window.history.replaceState(window.history.state,'',url.pathname+url.search)
  let pending
  try {pending=JSON.parse(sessionStorage.getItem(FLOW_KEY)||'null');sessionStorage.removeItem(FLOW_KEY)}catch{/* Treat absent flow as invalid. */}
  if(failure) {
    // Keep the original destination so a retry still returns there.
    if(pending?.flow===flow&&pending.returnTo) {
      url.searchParams.set('returnTo',safeReturnPath(pending.returnTo))
      window.history.replaceState(window.history.state,'',url.pathname+url.search)
    }
    throw new Error(ERRORS[failure]||'소셜 로그인을 완료하지 못했습니다. 다시 시도해 주세요.')
  }
  if(!token||!pending||pending.flow!==flow||pending.provider!==provider||!HOSTS[provider]||Date.now()-pending.createdAt>10*60*1000||pending.createdAt>Date.now()) {
    throw new Error('소셜 로그인 요청을 확인할 수 없습니다. 다시 로그인해 주세요.')
  }
  await acceptSocialToken(token)
  return safeReturnPath(pending.returnTo)
}
