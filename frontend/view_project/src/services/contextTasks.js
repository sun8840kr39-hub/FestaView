import { useEffect, useSyncExternalStore } from 'react'
import { useAuth } from './auth'
const EVENT='festaview:context-tasks-changed'
const empty='[]'
const PREFIX='festaview-context-tasks-v1-'
const GUEST_KEY=`${PREFIX}guest`
function readList(key){try{const value=JSON.parse(localStorage.getItem(key)||empty);return Array.isArray(value)?value:[]}catch{return []}}
// 로그인 전에 보관한 과제를 로그인한 사용자 목록으로 옮긴다. 같은 과제(id)는 사용자 쪽을 유지한다.
function adoptGuestTasks(userKey){
  try{
    const guest=readList(GUEST_KEY)
    if(!guest.length)return
    const own=readList(userKey),ids=new Set(own.map(item=>item.id))
    localStorage.setItem(userKey,JSON.stringify([...own,...guest.filter(item=>!ids.has(item.id))]))
    localStorage.removeItem(GUEST_KEY)
    window.dispatchEvent(new Event(EVENT))
  }catch{/* 저장소 사용 불가 */}
}
export function useContextTasks() {
  const {user}=useAuth()
  const key=user?.user_id?`${PREFIX}${user.user_id}`:GUEST_KEY
  useEffect(()=>{if(user?.user_id)adoptGuestTasks(key)},[user?.user_id,key])
  const snapshot=()=>{try{return localStorage.getItem(key)||empty}catch{return empty}}
  const text=useSyncExternalStore(notify=>{
    const storage=e=>{if(!e.key||e.key===key)notify()}
    window.addEventListener(EVENT,notify);window.addEventListener('storage',storage)
    return()=>{window.removeEventListener(EVENT,notify);window.removeEventListener('storage',storage)}
  },snapshot,()=>empty)
  let tasks=[];try{const value=JSON.parse(text);if(Array.isArray(value))tasks=value}catch{/* Invalid local entry. */}
  const write=next=>{localStorage.setItem(key,JSON.stringify(next));window.dispatchEvent(new Event(EVENT))}
  return {tasks,save:task=>write([...tasks.filter(item=>item.id!==task.id),task]),remove:id=>write(tasks.filter(item=>item.id!==id))}
}
export function contextTaskId(scope) {
  return JSON.stringify([scope.kind,scope.value,scope.category_id||'',scope.year||''])
}
