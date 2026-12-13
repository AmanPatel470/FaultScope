export function calculateBlastRadius(
  nodes,
  dependencies,
  failedId
) {
  const nodeIds = new Set(
    nodes.map((node) => node.id)
  )

  if (!nodeIds.has(failedId)) {
    return null
  }

  const reverseGraph = new Map(
    nodes.map((node) => [node.id, []])
  )

  for (const edge of dependencies) {
    if (
      nodeIds.has(edge.source) &&
      nodeIds.has(edge.target)
    ) {
      reverseGraph
        .get(edge.target)
        .push(edge.source)
    }
  }

  const distances = new Map([
    [failedId, 0],
  ])

  const parents = new Map()
  const queue = [failedId]

  let cursor = 0

  while (cursor < queue.length) {
    const current = queue[cursor++]

    for (const dependent of reverseGraph.get(current)) {
      if (distances.has(dependent)) {
        continue
      }

      distances.set(
        dependent,
        distances.get(current) + 1
      )

      parents.set(dependent, current)
      queue.push(dependent)
    }
  }

  const results = nodes.map((node) => {
    const distance = distances.get(node.id)

    let status = 'unaffected'

    if (node.id === failedId) {
      status = 'failed'
    } else if (distance !== undefined) {
      status = 'affected'
    }

    const path = []

    if (distance !== undefined) {
      let current = node.id

      while (current !== undefined) {
        path.push(current)
        current = parents.get(current)
      }
    }

    return {
      ...node,
      status,
      distance: distance ?? null,
      path,
    }
  })

  const affected = results
    .filter((node) => node.status === 'affected')
    .sort((a, b) => a.distance - b.distance)

  const unaffected = results.filter(
    (node) => node.status === 'unaffected'
  )

  const direct = affected.filter(
    (node) => node.distance === 1
  )

  const indirect = affected.filter(
    (node) => node.distance > 1
  )

  return {
    failedId,
    nodes: results,
    affected,
    unaffected,
    direct,
    indirect,
    total: nodes.length,
    exposure: Math.round(
      distances.size / nodes.length * 100
    ),
    maxDepth: Math.max(...distances.values()),
  }
}
