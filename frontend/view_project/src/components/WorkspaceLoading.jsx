import './WorkspaceLoading.css'
export default function WorkspaceLoading({ label = '작업실 자료를 불러오고 있어요.' }) {
  return <section className="fv-workspace-loading" role="status" aria-label={label}><p>{label}</p><div className="workspace-placeholder-heading"/><div className="workspace-placeholder-line"/><div className="workspace-placeholder-grid">{[0,1,2].map(key => <div key={key}/>)}</div></section>
}
