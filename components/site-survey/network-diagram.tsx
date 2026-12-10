"use client"

import React, { useMemo, useState, Suspense } from "react"
import {
  ReactFlow, Background, Controls, Handle, Position,
  type Node, type Edge, type NodeProps,
} from "@xyflow/react"
import "@xyflow/react/dist/style.css"
import { Canvas } from "@react-three/fiber"
import { OrbitControls, Line, Text, Billboard } from "@react-three/drei"
import { Shield, Network, Wifi, Server, HardDrive, BatteryCharging, Boxes } from "lucide-react"

// ─── Data ───────────────────────────────────────────────────────────────────

export type DeviceRole = "firewall" | "switch" | "ap" | "server" | "nas" | "ups"

export interface DiagramDevice {
  role: DeviceRole
  brand: string
  model: string
  serial: string
  location: string
  ip: string
}

const ROLE: Record<DeviceRole, { label: string; icon: typeof Shield; color: string }> = {
  firewall: { label: "Firewall",   icon: Shield,          color: "#e24b4a" },
  switch:   { label: "Switch",     icon: Network,         color: "#378add" },
  ap:       { label: "Wi-Fi AP",   icon: Wifi,            color: "#1d9e75" },
  server:   { label: "Server",     icon: Server,          color: "#7f77dd" },
  nas:      { label: "NAS",        icon: HardDrive,       color: "#ef9f27" },
  ups:      { label: "UPS",        icon: BatteryCharging, color: "#888780" },
}

const deviceName = (d: DiagramDevice) =>
  [d.brand, d.model].filter(Boolean).join(" ") || ROLE[d.role].label

// Survey question key → device role
const DEVICE_ROLE_BY_KEY: Record<string, DeviceRole> = {
  firewall_devices: "firewall",
  switching_devices: "switch",
  wifi_devices: "ap",
  server_devices: "server",
  nas_devices: "nas",
  ups_devices: "ups",
}

// Build diagram devices from a survey's questions + answers (HARDWARE_NETWORK device lists).
export function devicesForDiagram(
  questions: { key: string; type: string }[],
  answers: Record<string, string | null>,
): DiagramDevice[] {
  return questions.flatMap(q => {
    const role = DEVICE_ROLE_BY_KEY[q.key]
    if (!role || q.type !== "DEVICE_LIST") return []
    const raw = answers[q.key]
    if (!raw || raw === "[]") return []
    let arr: Array<Record<string, string>>
    try { arr = JSON.parse(raw) } catch { return [] }
    if (!Array.isArray(arr)) return []
    return arr.map(d => ({
      role,
      brand: d.brand ?? "", model: d.model ?? "", serial: d.serial ?? "",
      location: d.location ?? "", ip: d.ip ?? "",
    }))
  })
}

// /24 subnet of an IPv4, or null when there is no usable address.
const subnetOf = (ip: string): string | null => {
  const m = (ip || "").trim().match(/^(\d{1,3}\.\d{1,3}\.\d{1,3})\.\d{1,3}$/)
  return m ? `${m[1]}.0/24` : null
}

const NO_SUBNET = "Χωρίς IP"

interface SubnetGroup { key: string; devices: DiagramDevice[] }

function groupBySubnet(devices: DiagramDevice[]): SubnetGroup[] {
  const map = new Map<string, DiagramDevice[]>()
  for (const d of devices) {
    const key = subnetOf(d.ip) ?? NO_SUBNET
    ;(map.get(key) ?? map.set(key, []).get(key)!).push(d)
  }
  // Real subnets first (sorted), unassigned last.
  return [...map.entries()]
    .sort(([a], [b]) => (a === NO_SUBNET ? 1 : b === NO_SUBNET ? -1 : a.localeCompare(b)))
    .map(([key, devices]) => ({ key, devices }))
}

// ─── 2D: React Flow ───────────────────────────────────────────────────────────

const GROUP_W = 240, ROW_H = 84, HEAD_H = 44, GROUP_GAP = 40

function DeviceNode({ data }: NodeProps) {
  const d = data.device as DiagramDevice
  const meta = ROLE[d.role]
  const Icon = meta.icon
  return (
    <div className="flex items-center gap-2.5 rounded-lg border px-2.5 py-2 w-[216px]"
      style={{ borderColor: meta.color + "55", background: meta.color + "14" }}>
      <Handle type="target" position={Position.Top} className="!opacity-0" />
      <span className="flex size-8 shrink-0 items-center justify-center rounded-md"
        style={{ background: meta.color + "22", color: meta.color }}>
        <Icon className="size-4" />
      </span>
      <div className="min-w-0">
        <p className="truncate text-[11px] font-semibold text-zinc-100">{deviceName(d)}</p>
        <p className="truncate text-[10px] text-zinc-400 tabular-nums">
          {d.ip || "—"}{d.location ? ` · ${d.location}` : ""}
        </p>
      </div>
      <Handle type="source" position={Position.Bottom} className="!opacity-0" />
    </div>
  )
}

function SubnetNode({ data }: NodeProps) {
  return (
    <div className="rounded-xl border border-zinc-700/70 bg-zinc-800/30 h-full w-full">
      <Handle type="target" position={Position.Top} className="!opacity-0" />
      <div className="flex items-center gap-1.5 px-3 pt-2.5 pb-1 text-[11px] font-semibold text-zinc-300">
        <Boxes className="size-3.5 text-zinc-400" />
        <span className="tabular-nums">{data.label as string}</span>
        <span className="ml-auto text-[10px] text-zinc-500">{data.count as number}</span>
      </div>
    </div>
  )
}

function GatewayNode({ data }: NodeProps) {
  const meta = ROLE.firewall
  const d = data.device as DiagramDevice | undefined
  return (
    <div className="flex items-center gap-2.5 rounded-lg border px-3 py-2.5 w-[200px]"
      style={{ borderColor: meta.color + "66", background: meta.color + "18" }}>
      <span className="flex size-8 shrink-0 items-center justify-center rounded-md"
        style={{ background: meta.color + "26", color: meta.color }}>
        <Shield className="size-4" />
      </span>
      <div className="min-w-0">
        <p className="truncate text-[11px] font-semibold text-zinc-100">
          {d ? deviceName(d) : "Internet"}
        </p>
        <p className="truncate text-[10px] text-zinc-400 tabular-nums">{d ? (d.ip || meta.label) : "WAN"}</p>
      </div>
      <Handle type="target" position={Position.Top} className="!opacity-0" />
      <Handle type="source" position={Position.Bottom} className="!opacity-0" />
    </div>
  )
}

const nodeTypes = { device: DeviceNode, subnet: SubnetNode, gateway: GatewayNode }

function buildFlow(devices: DiagramDevice[]): { nodes: Node[]; edges: Edge[] } {
  const firewalls = devices.filter(d => d.role === "firewall")
  const groups = groupBySubnet(devices.filter(d => d.role !== "firewall"))

  const nodes: Node[] = []
  const edges: Edge[] = []

  nodes.push({ id: "internet", type: "gateway", position: { x: 0, y: 0 }, data: {}, draggable: false })

  const fwIds = firewalls.length
    ? firewalls.map((d, i) => {
        const id = `fw-${i}`
        nodes.push({ id, type: "gateway", position: { x: i * 230, y: 130 }, data: { device: d }, draggable: false })
        edges.push({ id: `e-int-${id}`, source: "internet", target: id })
        return id
      })
    : ["internet"]

  groups.forEach((g, gi) => {
    const gid = `net-${gi}`
    const h = HEAD_H + g.devices.length * ROW_H + 12
    nodes.push({
      id: gid, type: "subnet",
      position: { x: gi * (GROUP_W + GROUP_GAP), y: 280 },
      data: { label: g.key, count: g.devices.length },
      style: { width: GROUP_W, height: h },
      draggable: false, selectable: false,
    })
    for (const src of fwIds) edges.push({ id: `e-${src}-${gid}`, source: src, target: gid, animated: true })
    g.devices.forEach((d, di) => {
      nodes.push({
        id: `${gid}-d${di}`, type: "device", parentId: gid, extent: "parent",
        position: { x: 12, y: HEAD_H + di * ROW_H }, data: { device: d }, draggable: false,
      })
    })
  })

  return { nodes, edges }
}

function Flow2D({ devices }: { devices: DiagramDevice[] }) {
  const { nodes, edges } = useMemo(() => buildFlow(devices), [devices])
  return (
    <ReactFlow
      nodes={nodes} edges={edges} nodeTypes={nodeTypes}
      fitView fitViewOptions={{ padding: 0.2 }}
      nodesConnectable={false} edgesFocusable={false}
      proOptions={{ hideAttribution: true }}
      defaultEdgeOptions={{ style: { stroke: "#52525b" } }}
    >
      <Background color="#3f3f46" gap={18} />
      <Controls showInteractive={false} />
    </ReactFlow>
  )
}

// ─── 3D: three.js via fiber ─────────────────────────────────────────────────

function Node3D({ position, color, label, sub }: { position: [number, number, number]; color: string; label: string; sub?: string }) {
  return (
    <group position={position}>
      <mesh>
        <boxGeometry args={[1.1, 0.7, 1.1]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <Billboard position={[0, 0.9, 0]}>
        <Text fontSize={0.32} color="#f4f4f5" anchorX="center" anchorY="middle" maxWidth={6}>{label}</Text>
        {sub && <Text position={[0, -0.42, 0]} fontSize={0.26} color="#a1a1aa" anchorX="center" anchorY="middle">{sub}</Text>}
      </Billboard>
    </group>
  )
}

function Scene3D({ devices }: { devices: DiagramDevice[] }) {
  const firewalls = devices.filter(d => d.role === "firewall")
  const groups = groupBySubnet(devices.filter(d => d.role !== "firewall"))

  const internet: [number, number, number] = [0, 5, 0]
  const fwPos = firewalls.map((_, i) => [(i - (firewalls.length - 1) / 2) * 3, 2.5, 0] as [number, number, number])
  const gateways = fwPos.length ? fwPos : [internet]

  const lines: Array<[[number, number, number], [number, number, number]]> = []
  fwPos.forEach(p => lines.push([internet, p]))

  const deviceNodes: React.ReactNode[] = []
  groups.forEach((g, gi) => {
    const gx = (gi - (groups.length - 1) / 2) * 6
    const anchor: [number, number, number] = [gx, 0, 0]
    gateways.forEach(p => lines.push([p, anchor]))
    g.devices.forEach((d, di) => {
      const pos: [number, number, number] = [gx, -1.5 - di * 1.4, 0]
      lines.push([anchor, pos])
      deviceNodes.push(
        <Node3D key={`${gi}-${di}`} position={pos} color={ROLE[d.role].color} label={deviceName(d)} sub={d.ip || ROLE[d.role].label} />,
      )
    })
  })

  return (
    <>
      <ambientLight intensity={0.8} />
      <directionalLight position={[5, 10, 7]} intensity={1} />
      <Node3D position={internet} color="#001b72" label="Internet" sub="WAN" />
      {firewalls.map((d, i) => (
        <Node3D key={`fw${i}`} position={fwPos[i]} color={ROLE.firewall.color} label={deviceName(d)} sub={d.ip || "Firewall"} />
      ))}
      {deviceNodes}
      {lines.map((l, i) => <Line key={i} points={l} color="#52525b" lineWidth={1} />)}
      <OrbitControls enablePan enableZoom makeDefault />
    </>
  )
}

// ─── Public component ─────────────────────────────────────────────────────────

export function NetworkDiagram({ devices }: { devices: DiagramDevice[] }) {
  const [view, setView] = useState<"2d" | "3d">("2d")
  if (devices.length === 0) return null

  return (
    <div className="mb-4 overflow-hidden rounded-xl border border-zinc-700/60 bg-zinc-900/40">
      <div className="flex items-center justify-between gap-2 border-b border-zinc-700/60 px-3 py-2">
        <p className="text-[11px] font-semibold text-zinc-300">
          Τοπολογία δικτύου <span className="text-zinc-500">· λογική, ανά ρόλο & subnet ({devices.length} συσκευές)</span>
        </p>
        <div className="flex rounded-lg border border-zinc-700/70 p-0.5 text-[11px] font-semibold">
          {(["2d", "3d"] as const).map(v => (
            <button key={v} onClick={() => setView(v)}
              className={`rounded-md px-2.5 py-1 transition-colors ${view === v ? "bg-zinc-700 text-zinc-100" : "text-zinc-400 hover:text-zinc-200"}`}>
              {v.toUpperCase()}
            </button>
          ))}
        </div>
      </div>
      <div className="h-[420px] w-full">
        {view === "2d"
          ? <Flow2D devices={devices} />
          : (
            <Canvas camera={{ position: [0, 0, 18], fov: 50 }}>
              <Suspense fallback={null}><Scene3D devices={devices} /></Suspense>
            </Canvas>
          )}
      </div>
    </div>
  )
}
