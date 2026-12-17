import { useAccountTasks } from './accountTasks'
export function useContextTasks() {
  const store = useAccountTasks()
  const tasks = store.tasks.filter(row => row.kind === 'context').map(row => row.payload)
  return { tasks, loading: store.loading, error: store.error,
    save: payload => store.save({kind:'context',scope:'global',key:payload.id,payload}),
    remove: id => { const task = store.tasks.find(row => row.kind === 'context' && row.key === id); return task ? store.remove(task) : Promise.resolve() }
  }
}
export function contextTaskId(scope) {
  return JSON.stringify([scope.kind,scope.value,scope.category_id||'',scope.year||''])
}
