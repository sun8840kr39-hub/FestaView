import { useSyncExternalStore } from 'react'
import { useAuth } from './auth'
const EVENT='festaview:context-tasks-changed'
const empty='[]'
export function useContextTasks() {
  const {user}=useAuth()
  const key=`festaview-context-tasks-v1-${user?.user_id || 'guest'}`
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
