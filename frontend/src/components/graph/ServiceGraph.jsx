
import { useCallback, useMemo, useState } from 'react'

import {
  ReactFlow,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  MarkerType,
} from '@xyflow/react'

import '@xyflow/react/dist/style.css'

import ServiceNode from './ServiceNode'

import {
  TOPOLOGY_LAYOUT,
  TOPOLOGY_DEPENDENCIES,
} from '../../constants/topology'

const nodeTypes = {
  service: ServiceNode,
}

export default function ServiceGraph({
  services,
  selectedId,
  onSelect,
}) {
  const [positions, setPositions] = useState({})

  const nodes = useMemo(() => {
    return TOPOLOGY_LAYOUT.map((item) => {
      const service = services.find(
        (entry) => Number(entry.port) === item.port
      )

      return {
        id: item.id,
        type: 'service',
        position: positions[item.id] ?? item.position,
        selected: selectedId === item.id,
        data: {
          name: service?.name ?? item.id,
          port: item.port,
          status: service?.status ?? 'unknown',
          latencyMs: service?.latencyMs ?? null,
        },
      }
    })
  }, [services, positions, selectedId])

  const edges = useMemo(() => {
    return TOPOLOGY_DEPENDENCIES.map((edge) => {
      const highlighted =
        edge.source === selectedId ||
        edge.target === selectedId

      const color = highlighted
        ? '#EF233C'
        : '#666D79'

      return {
        ...edge,
        type: 'smoothstep',
        animated: false,
        selectable: false,
        style: {
          stroke: color,
          strokeWidth: highlighted ? 2 : 1.5,
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color,
        },
      }
    })
  }, [selectedId])

  // Update node positions directly without applyNodeChanges.
  const onNodesChange = useCallback((changes) => {
    const positionChanges = changes.filter(
      (change) =>
        change.type === 'position' &&
        change.position
    )

    if (positionChanges.length === 0) return

    setPositions((previous) => {
      const updated = { ...previous }

      positionChanges.forEach((change) => {
        updated[change.id] = change.position
      })

      return updated
    })
  }, [])

  return (
    <div className="h-[480px] min-w-0 bg-canvas sm:h-[560px]">

      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onNodeClick={(_, node) => onSelect(node.id)}
        onPaneClick={() => onSelect(null)}
        nodesConnectable={false}
        nodesDraggable
        deleteKeyCode={null}
        minZoom={0.25}
        maxZoom={1.8}
        fitView
        fitViewOptions={{
            padding: 0.3,
            maxZoom: 1,
        }}
        colorMode="dark"
        proOptions={{ hideAttribution: false }}
      >

        <Background
          variant={BackgroundVariant.Dots}
          gap={20}
          size={1}
          color="#30333D"
        />

        <Controls
          showInteractive={false}
          position="bottom-left"
        />

        <MiniMap
        pannable
        zoomable
        nodeColor={(node) => {
            if (node.data.status === 'up') {
            return '#4ADE80'
            }

            if (node.data.status === 'down') {
            return '#FF5267'
            }

            if (node.data.status === 'stale') {
            return '#F5B942'
            }

            return '#666D79'
        }}
        maskColor="rgba(17,18,23,0.75)"
        position="bottom-right"
        style={{
            width: 120,
            height: 85,
        }}
        className="!hidden lg:!block"
    />

      </ReactFlow>

    </div>
  )
}
