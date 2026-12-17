import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router'
import { useAuth } from './auth'
import { authUrl, safeReturnPath } from '../utils/authNavigation'
import WorkspaceInvitation from '../components/WorkspaceInvitation'

const AccessContext=createContext(null)
export function isWorkspaceDestination(value) {
  try {const url=new URL(value,window.location.origin);return url.origin===window.location.origin&&['SCR_04','SCR_05','SCR_COLLAB'].includes(url.searchParams.get('screen'))&&!url.pathname.startsWith('/auth/')}
  catch{return false}
}
export function WorkspaceAccessProvider({children}) {
  const navigate=useNavigate(),{user,status}=useAuth(),[intent,setIntent]=useState(null)
  const requestWorkspace=useCallback((target='/?screen=SCR_04',options={})=>{
    const url=new URL(target,window.location.origin)
    const path=safeReturnPath(url.pathname+url.search+url.hash)
    if(user){navigate(path);return}
    setIntent(previous=>previous?.target===path&&previous.direct===!!options.direct?previous:{target:path,direct:!!options.direct})
  },[user,navigate])
  useEffect(()=>{if(intent&&user){setIntent(null);navigate(intent.target)}},[intent,user,navigate])
  const close=()=>{if(intent?.direct)navigate('/',{replace:true});setIntent(null)}
  const authenticate=mode=>{const target=intent.target;setIntent(null);navigate(authUrl(mode,target))}
  return <AccessContext.Provider value={{requestWorkspace}}>{children}{intent&&!user&&status!=='checking'&&<WorkspaceInvitation onClose={close} onAuthenticate={authenticate}/>}</AccessContext.Provider>
}
export const useWorkspaceAccess=()=>useContext(AccessContext)
