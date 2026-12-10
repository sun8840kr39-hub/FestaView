import AppLink from '../utils/AppLink'
import React, { useId } from 'react'
import { headerData } from '../data/analysisTopData'
import './AnalysisHeader.css'

export default function AnalysisHeader({ festival, period, onFestivalChange, onPeriodChange, taskCount = headerData.taskCount, onOpenTasks, channel, onChannelChange, channelCounts }) {
  const p = headerData
  const id = useId().replaceAll(':', '')
  const icon = name => <svg className="icon" aria-hidden="true"><use href={`#${id}-${name}`} /></svg>
  const taskContents = <>{icon('folder')}<span>{p.taskButtonLabel}</span><b className="task-count">{taskCount}</b></>
  return (
    <div className="fv-analysis-header"><div className="app">
      <svg className="icon-defs" aria-hidden="true"><defs>
        <symbol id={`${id}-folder`} viewBox="0 0 24 24"><path d="M3 7a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" /></symbol>
        <symbol id={`${id}-down`} viewBox="0 0 24 24"><path d="m6 9 6 6 6-6" /></symbol>
        <symbol id={`${id}-info`} viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="M12 11v6m0-10h.01" /></symbol>
      </defs></svg>
      <div className="main-head">
        <div className="page-heading"><div><h1>{p.title}</h1><p className="page-description">{p.description}</p></div>
          {p.taskLink.value ? <AppLink className="button task-shortcut" href={p.taskLink.value} aria-label={p.taskButtonLabel}>{taskContents}</AppLink> : <button type="button" className="button task-shortcut" aria-label={p.taskButtonLabel} onClick={onOpenTasks}>{taskContents}</button>}
        </div>
        <div className="filterbar"><div className="filter-fields">
          <label className="select-field"><span>{p.festivalLabel}</span><select aria-label={`${p.festivalLabel} 선택`} value={festival} onChange={event => onFestivalChange(event.target.value)}><optgroup label="실제 축제"><option disabled>실제 축제 · 준비 중</option></optgroup><optgroup label="가상 축제(데모)">{p.festivals.map(item => <option key={item.name} value={item.name}>{item.name}</option>)}</optgroup></select>{icon('down')}</label>
          <label className="select-field"><span>{p.periodLabel}</span><select aria-label={`${p.periodLabel} 선택`} value={period} onChange={event => onPeriodChange(event.target.value)}>{p.periods.map(item => <option key={item.periodValue} value={item.periodValue}>{item.periodText}</option>)}</select>{icon('down')}</label>
        </div>{p.showBadge && <span className="demo-badge">{icon('info')}{p.badgeText}</span>}</div>
        <div className="scr02-channel-filter" role="group" aria-label="수집 채널 필터">{channelCounts.map(item => <button key={item.name} type="button" className={`scr02-channel-chip${channel === item.name ? ' active' : ''}`} aria-pressed={channel === item.name} onClick={() => onChannelChange(item.name)}>{item.name}<span>{item.count}</span></button>)}</div><p className="scr02-channel-note">가상 예시 자료입니다. 채널 필터는 후기 목록에 적용되며, 요약과 차트는 전체 채널 기준입니다.</p>
      </div>
    </div></div>
  )
}

