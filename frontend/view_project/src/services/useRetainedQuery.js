import { useEffect, useRef, useState } from 'react'

// Keep the last complete result mounted while a new scope is loading.
export default function useRetainedQuery(key, loader) {
  const latest=useRef(loader);latest.current=loader
  const [retry,setRetry]=useState(0)
  const [state,setState]=useState({key:null,data:null,loading:false,error:'',cause:null})
  useEffect(()=>{
    if(key===null)return
    const controller=new AbortController()
    let active=true
    const request=latest.current
    setState(previous=>({...previous,key,loading:true,error:'',cause:null}))
    Promise.resolve().then(()=>request(controller.signal)).then(data=>{
      if(active)setState({key,data,loading:false,error:'',cause:null})
    }).catch(error=>{
      if(active&&error.name!=='AbortError')setState(previous=>({...previous,key,loading:false,error:error.message || '자료를 불러오지 못했습니다.',cause:error}))
    })
    return()=>{active=false;controller.abort()}
  },[key,retry])
  return {data:state.data,pending:key!==null&&(state.key!==key||state.loading),error:state.key===key?state.error:'',cause:state.key===key?state.cause:null,reload:()=>setRetry(v=>v+1)}
}
