import { useLayoutEffect, useRef, useState } from 'react'

// Place large words first around the centre, rejecting overlapping rectangles.
function arrange(items, width, height) {
  const context=document.createElement('canvas').getContext('2d')
  const max=Math.max(1,...items.map(item=>item.sentence_count))
  for(let scale=1;scale>=0.48;scale-=0.08) {
    const placed=[]
    for(const item of items) {
      const size=Math.round((17+47*Math.sqrt(item.sentence_count/max))*Math.min(1,width/560)*scale)
      const fontSize=Math.max(12,size)
      context.font=`600 ${fontSize}px ${getComputedStyle(document.body).fontFamily}`
      const w=context.measureText(item.term).width+12,h=fontSize*1.22+5
      let position=null
      for(let step=0;step<16000;step++) {
        const angle=step*0.37,radius=1.9*Math.sqrt(step)
        const x=width/2+Math.cos(angle)*radius*1.65,y=height/2+Math.sin(angle)*radius*0.82
        const box={x:x-w/2,y:y-h/2,w,h}
        if(box.x<8||box.y<12||box.x+w>width-8||box.y+h>height-12)continue
        if(placed.some(p=>box.x<p.x+p.w+4&&box.x+w+4>p.x&&box.y<p.y+p.h+3&&box.y+h+3>p.y))continue
        position={...box,item,fontSize};break
      }
      if(!position)break
      placed.push(position)
    }
    if(placed.length===items.length)return placed
  }
  return null
}
export default function CollageWords({items,onSelect}) {
  const ref=useRef(null),[layout,setLayout]=useState(null)
  useLayoutEffect(()=>{
    const element=ref.current
    let disposed=false
    const update=()=>{if(!disposed)setLayout(arrange(items,element.clientWidth,element.clientHeight))}
    const observer=new ResizeObserver(update);observer.observe(element)
    update();document.fonts.ready.then(update)
    return()=>{disposed=true;observer.disconnect()}
  },[items])
  return <div ref={ref} className={`cloud-words cloud-collage${layout?'':' cloud-fallback'}`} aria-label="감성 표현 워드클라우드">
    {(layout || items.map(item=>({item,fontSize:20}))).map(({item,fontSize,x,y,w,h},index)=><button
      key={`${item.term}-${item.polarity}-${item.rule}`} className={item.polarity==='긍정'?'word-positive':'word-negative'}
      style={{...(layout?{position:'absolute',left:x,top:y,width:w,height:h,fontSize}:{fontSize}), '--float-duration': (7+index%5)+'s', '--float-delay': (-index*0.63)+'s', '--float-x': (index%2?1:-1)+'px', '--float-y': (index%3?-1.5:1.5)+'px'}}
      data-tooltip={`${item.term} · ${item.sentence_count.toLocaleString()}문장`}
      aria-label={`${item.term}, ${item.polarity}, ${item.sentence_count}문장. 후기 근거 보기`}
      onClick={()=>onSelect(item)}>{item.term}</button>)}
  </div>
}



