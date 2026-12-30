"use client";

import { Canvas } from "@react-three/fiber";
import { Html, Line, OrbitControls } from "@react-three/drei";
import { Suspense, useMemo, useState } from "react";
import type { OverlapRow } from "@/lib/types";
import {
  buildUndirectedEdges,
  displayName,
  layoutNodes,
  neighborsOf,
  type GraphEdge,
  type GraphNode,
} from "./graphData";

const SUBJECT = "#d4a017";
const TOPIC = "#3d9b94";
const EDGE = "#5a7a80";
const EDGE_HOT = "#e8c547";

function NodeMesh({
  node,
  maxW,
  active,
  dimmed,
  onSelect,
}: {
  node: GraphNode;
  maxW: number;
  active: boolean;
  dimmed: boolean;
  onSelect: (id: string | null) => void;
}) {
  const r = 0.14 + 0.28 * Math.sqrt(node.weight / maxW);
  const color = node.isSubject ? SUBJECT : TOPIC;
  return (
    <group position={[node.x, node.y, node.z]}>
      <mesh
        onClick={(e) => {
          e.stopPropagation();
          onSelect(node.id);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          document.body.style.cursor = "auto";
        }}
      >
        <sphereGeometry args={[r, 24, 24]} />
        <meshStandardMaterial
          color={color}
          roughness={0.45}
          metalness={0.12}
          transparent
          opacity={dimmed ? 0.18 : active ? 1 : 0.92}
          emissive={active ? color : "#000000"}
          emissiveIntensity={active ? 0.22 : 0}
        />
      </mesh>
      {(active || !dimmed) && (
        <Html
          distanceFactor={10}
          style={{
            pointerEvents: "none",
            transform: "translate(-50%, -140%)",
            whiteSpace: "nowrap",
            fontSize: active ? 12 : 10,
            fontWeight: active ? 600 : 500,
            color: active ? "#f4fbfc" : "#c5d9de",
            letterSpacing: "0.01em",
            textShadow: "0 1px 8px rgba(0,0,0,0.65)",
            opacity: dimmed ? 0.25 : 1,
          }}
          center
        >
          {node.label}
        </Html>
      )}
    </group>
  );
}

function EdgeLines({
  edges,
  nodes,
  selected,
  neigh,
}: {
  edges: GraphEdge[];
  nodes: GraphNode[];
  selected: string | null;
  neigh: Set<string> | null;
}) {
  const pos = useMemo(() => {
    const m = new Map<string, [number, number, number]>();
    for (const n of nodes) m.set(n.id, [n.x, n.y, n.z]);
    return m;
  }, [nodes]);
  const maxE = Math.max(...edges.map((e) => e.w), 1);

  return (
    <>
      {edges.map((e) => {
        const a = pos.get(e.a);
        const b = pos.get(e.b);
        if (!a || !b) return null;
        const onPath =
          !!selected &&
          ((e.a === selected && neigh?.has(e.b)) ||
            (e.b === selected && neigh?.has(e.a)));
        const mid: [number, number, number] = [
          (a[0] + b[0]) / 2,
          (a[1] + b[1]) / 2 + 0.35,
          (a[2] + b[2]) / 2,
        ];
        const alpha = selected
          ? onPath
            ? 0.95
            : 0.06
          : 0.18 + 0.45 * (e.w / maxE);
        return (
          <Line
            key={`${e.a}-${e.b}`}
            points={[a, mid, b]}
            color={onPath ? EDGE_HOT : EDGE}
            lineWidth={onPath ? 2.2 : 1 + (e.w / maxE) * 1.6}
            transparent
            opacity={alpha}
            dashed={false}
          />
        );
      })}
    </>
  );
}

function Scene({
  nodes,
  edges,
  selected,
  onSelect,
}: {
  nodes: GraphNode[];
  edges: GraphEdge[];
  selected: string | null;
  onSelect: (id: string | null) => void;
}) {
  const maxW = Math.max(...nodes.map((n) => n.weight), 1);
  const neigh = selected ? neighborsOf(selected, edges) : null;

  return (
    <>
      <color attach="background" args={["#08161b"]} />
      <ambientLight intensity={0.55} />
      <directionalLight position={[6, 8, 4]} intensity={1.05} />
      <directionalLight position={[-4, 2, -6]} intensity={0.35} color="#8eccc4" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.4, 0]} receiveShadow>
        <circleGeometry args={[8.5, 64]} />
        <meshStandardMaterial color="#0a1c22" roughness={1} metalness={0} />
      </mesh>
      <EdgeLines edges={edges} nodes={nodes} selected={selected} neigh={neigh} />
      {nodes.map((n) => {
        const active = selected === n.id || Boolean(neigh?.has(n.id));
        const dimmed = Boolean(selected) && !active;
        return (
          <NodeMesh
            key={n.id}
            node={n}
            maxW={maxW}
            active={selected === n.id || active}
            dimmed={dimmed}
            onSelect={(id) => onSelect(selected === id ? null : id)}
          />
        );
      })}
      <OrbitControls
        makeDefault
        enablePan={false}
        minDistance={6}
        maxDistance={16}
        autoRotate={!selected}
        autoRotateSpeed={0.35}
        maxPolarAngle={Math.PI * 0.72}
        minPolarAngle={Math.PI * 0.22}
      />
    </>
  );
}

export function OverlapNetwork3D({ rows }: { rows: OverlapRow[] }) {
  const { nodes, edges } = useMemo(() => {
    const edges = buildUndirectedEdges(rows);
    return { edges, nodes: layoutNodes(edges) };
  }, [rows]);
  const [selected, setSelected] = useState<string | null>(null);
  const selectedNode = nodes.find((n) => n.id === selected);
  const neigh = selected ? neighborsOf(selected, edges) : null;
  const links = selected
    ? edges
        .filter((e) => e.a === selected || e.b === selected)
        .sort((a, b) => b.w - a.w)
        .slice(0, 8)
    : [];

  if (!nodes.length) {
    return (
      <div className="flex h-[520px] items-center justify-center text-sm text-[var(--muted)]">
        No overlap graph to render.
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-xl border border-[var(--line)] bg-[#08161b]">
      <div className="h-[min(62vh,560px)] w-full">
        <Canvas
          camera={{ position: [0, 5.5, 9.5], fov: 42 }}
          dpr={[1, 1.75]}
          gl={{ antialias: true, alpha: false }}
          onPointerMissed={() => setSelected(null)}
        >
          <Suspense fallback={null}>
            <Scene
              nodes={nodes}
              edges={edges}
              selected={selected}
              onSelect={setSelected}
            />
          </Suspense>
        </Canvas>
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-3 md:p-4">
        <div className="rounded-md border border-[var(--line)] bg-[rgba(7,21,26,0.82)] px-3 py-2 text-[11px] text-[var(--muted)] backdrop-blur-sm">
          Drag to rotate · scroll to zoom · click a node to focus
        </div>
        <div className="flex gap-3 rounded-md border border-[var(--line)] bg-[rgba(7,21,26,0.82)] px-3 py-2 text-[11px] text-[var(--muted)] backdrop-blur-sm">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ background: SUBJECT }} />
            Subject
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ background: TOPIC }} />
            Topic
          </span>
        </div>
      </div>

      {selectedNode && (
        <div className="absolute bottom-3 left-3 right-3 max-w-md rounded-lg border border-[var(--line)] bg-[rgba(7,21,26,0.92)] p-3 backdrop-blur-md md:left-4 md:right-auto">
          <p className="text-[10px] uppercase tracking-[0.14em] text-[var(--muted)]">
            {selectedNode.isSubject ? "Subject" : "Topic"}
          </p>
          <h3 className="font-display mt-0.5 text-lg font-semibold text-[var(--ink)]">
            {displayName(selectedNode.id)}
          </h3>
          <p className="mt-1 text-xs text-[var(--muted)]">
            Link strength {selectedNode.weight} · {neigh?.size ?? 0} neighbours
          </p>
          {links.length > 0 && (
            <ul className="mt-2 space-y-1 border-t border-[var(--line)] pt-2 text-xs">
              {links.map((e) => {
                const other = e.a === selected ? e.b : e.a;
                return (
                  <li
                    key={`${e.a}-${e.b}`}
                    className="flex justify-between gap-3 text-[var(--muted)]"
                  >
                    <span className="truncate text-[var(--ink)]">{displayName(other)}</span>
                    <span className="tabular-nums">{e.w}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
