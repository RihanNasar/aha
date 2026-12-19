import '@xyflow/react/dist/style.css'
import { Handle, MarkerType, Position, ReactFlow, type Edge, type Node, type NodeProps } from '@xyflow/react'
import { useMemo } from 'react'
import type { StudyTopic } from './api'
import { StatusLabel } from './ui'

type TopicNode = Node<{ topic: StudyTopic; onPick: (t: StudyTopic) => void }, 'topic'>
const WIDTH = 190
const GAP = 50
const ROW = 125

function TopicCard({ data: { topic, onPick } }: NodeProps<TopicNode>) {
  return (
    <button className="nodrag nopan pointer-events-auto w-[190px] rounded-[18px] border border-[#c9c4d8] bg-white px-3.5 py-2.5 text-left hover:bg-lav" onClick={() => onPick(topic)}>
      <Handle type="target" position={Position.Left} />
      <span className="mb-1 block leading-snug font-semibold">{topic.name}</span>
      <StatusLabel status={topic.status} forStudent />
      <Handle type="source" position={Position.Right} />
    </button>
  )
}
const nodeTypes = { topic: TopicCard }

/** Columns by how many steps of groundwork a topic needs, so arrows always point right. */
function layout(topics: StudyTopic[], onPick: (t: StudyTopic) => void) {
  const byId = new Map(topics.map((t) => [t.id, t]))
  const needs = (t: StudyTopic): Set<string> => new Set(t.builds_on.flatMap((b) => [b, ...needs(byId.get(b)!)]))
  // An arrow already implied by a longer path is left out.
  const direct = (t: StudyTopic) => t.builds_on.filter((b) => !t.builds_on.some((o) => o !== b && needs(byId.get(o)!).has(b)))
  const depth = (t: StudyTopic): number => (t.builds_on.length ? 1 + Math.max(...t.builds_on.map((b) => depth(byId.get(b)!))) : 0)
  const columns: StudyTopic[][] = []
  for (const t of topics) (columns[depth(t)] ??= []).push(t)
  const nodes: TopicNode[] = columns.flatMap((column, x) =>
    column.map((topic, y) => ({
      id: topic.id,
      type: 'topic' as const,
      data: { topic, onPick },
      focusable: false,
      position: { x: x * (WIDTH + GAP), y: (y - (column.length - 1) / 2) * ROW },
    })),
  )
  const edges: Edge[] = topics.flatMap((t) =>
    direct(t).map((b) => ({
      id: `${b}-${t.id}`,
      source: b,
      target: t.id,
      style: { stroke: '#16141b', strokeWidth: 1.5 },
      markerEnd: { type: MarkerType.ArrowClosed, color: '#16141b' },
    })),
  )
  return { nodes, edges, height: Math.max(...columns.map((c) => c.length)) * ROW + 50 }
}

export default function TopicMap({ topics, onPick }: { topics: StudyTopic[]; onPick: (t: StudyTopic) => void }) {
  const map = useMemo(() => layout(topics, onPick), [topics, onPick])
  return (
    <div className="panel mt-4 overflow-hidden" style={{ height: map.height }}>
      <ReactFlow
        forceColorMode="light"
        nodes={map.nodes}
        edges={map.edges}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.1, maxZoom: 1 }}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={false}
        edgesFocusable={false}
        panOnDrag={false}
        zoomOnScroll={false}
        zoomOnPinch={false}
        zoomOnDoubleClick={false}
        preventScrolling={false}
        deleteKeyCode={null}
      />
    </div>
  )
}
