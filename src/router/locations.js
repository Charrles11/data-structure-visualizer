export function workbenchLocation(category, slug) {
  return { name: 'workbench', params: { category, slug } }
}

export const bfsWorkbench = workbenchLocation('graph', 'bfs')
