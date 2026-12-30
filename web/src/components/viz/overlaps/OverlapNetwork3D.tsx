"use client";

import { Canvas } from "@react-three/fiber";
import { Html, Line, OrbitControls } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useState } from "react";
import type { OverlapRow } from "@/lib/types";
import {
  buildUndirectedEdges,
  displayName,
  layoutNodes,
  neighborsOf,
  type GraphEdge,
  type GraphNode,
} from "./graphData";

type Palette = {
  ground: string;
  subject: string;
  topic: string;
  edge: string;
  edgeHot: string;
};

function readPalette(): Palette {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string) => css.getPropertyValue(`--viz-${name}`).trim();
  return {
    ground: v("ground"),
    subject: v("subject"),
    topic: v("topic"),
    edge: v("edge"),
    edgeHot: v("edge-hot"),
  };
}

/** Canvas colours from the CSS tokens, re-read when the theme flips. */
function usePalette() {
  const [palette, setPalette] = useState(readPalette);
  useEffect(() => {
    const observer = new MutationObserver(() => setPalette(readPalette()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);
  return palette;
}

function NodeMesh({
  palette,
  node,
  maxW,
  active,
  dimmed,
  onSelect,
}: {
  palette: Palette;
  node: GraphNode;
  maxW: number;
  active: boolean;
  dimmed: boolean;
  onSelect: (id: string | null) => void;
}) {
  const r = 0.14 + 0.28 * Math.sqrt(node.weight / maxW);
  const color = node.isSubject ? palette.subject : palette.topic;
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
          emissive={color}
          emissiveIntensity={active ? 0.22 : 0}
        />
      </mesh>
      {(active || !dimmed) && (
        <Html
          position={[0, r + 0.32, 0]}
          distanceFactor={9}
          style={{
            pointerEvents: "none",
            whiteSpace: "nowrap",
            fontSize: 13,
            fontWeight: active ? 600 : 500,
            color: "var(--color-ink)",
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
  palette,
  edges,
  nodes,
  selected,
  neigh,
}: {
  palette: Palette;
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
          : 0.45 + 0.5 * (e.w / maxE);
        return (
          <Line
            key={`${e.a}-${e.b}`}
            points={[a, mid, b]}
            color={onPath ? palette.edgeHot : palette.edge}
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
  palette,
  nodes,
  edges,
  selected,
  onSelect,
}: {
  palette: Palette;
  nodes: GraphNode[];
  edges: GraphEdge[];
  selected: string | null;
  onSelect: (id: string | null) => void;
}) {
  const maxW = Math.max(...nodes.map((n) => n.weight), 1);
  const neigh = selected ? neighborsOf(selected, edges) : null;

  return (
    <>
      <color attach="background" args={[palette.ground]} />
      <ambientLight intensity={1.4} />
      <directionalLight position={[6, 8, 4]} intensity={1.05} />
      <directionalLight position={[-4, 2, -6]} intensity={0.35} />
      <EdgeLines palette={palette} edges={edges} nodes={nodes} selected={selected} neigh={neigh} />
      {nodes.map((n) => {
        const active = selected === n.id || Boolean(neigh?.has(n.id));
        const dimmed = Boolean(selected) && !active;
        return (
          <NodeMesh
            key={n.id}
            palette={palette}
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
  const palette = usePalette();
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
      <div className="flex h-[520px] items-center justify-center text-sm text-muted">
        No overlaps to show.
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-xl border border-rule">
      <div className="h-[min(62vh,560px)] w-full">
        <Canvas
          camera={{ position: [0, 5.5, 9.5], fov: 42 }}
          dpr={[1, 1.75]}
          gl={{ antialias: true, alpha: false }}
          onPointerMissed={() => setSelected(null)}
        >
          <Suspense fallback={null}>
            <Scene
              palette={palette}
              nodes={nodes}
              edges={edges}
              selected={selected}
              onSelect={setSelected}
            />
          </Suspense>
        </Canvas>
      </div>

      <div className="flex flex-wrap justify-between gap-x-8 gap-y-2 border-t border-rule px-4 py-3 text-sm text-muted">
        <span>Drag to rotate, scroll to zoom, click a node to follow its links</span>
        <span className="flex gap-6">
          <span className="inline-flex items-center gap-2">
            <span className="size-3 rounded-full" style={{ background: "var(--viz-subject)" }} />
            Subject
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="size-3 rounded-full" style={{ background: "var(--viz-topic)" }} />
            Topic
          </span>
        </span>
      </div>

      {selectedNode && (
        <div className="absolute left-3 right-3 top-3 max-w-sm rounded-xl bg-paper p-4 shadow-[var(--shadow-float)] md:left-4 md:right-auto md:w-80">
          <h3 className="text-lg">
            {displayName(selectedNode.id)}
          </h3>
          <p className="text-sm text-muted">
            {selectedNode.isSubject ? "Subject" : "Topic"} linked to {neigh?.size ?? 0} others
          </p>
          {links.length > 0 && (
            <ul className="mt-2 space-y-1 border-t border-rule pt-2 text-sm">
              {links.map((e) => {
                const other = e.a === selected ? e.b : e.a;
                return (
                  <li
                    key={`${e.a}-${e.b}`}
                    className="flex justify-between gap-3 text-muted"
                  >
                    <span className="truncate text-ink">{displayName(other)}</span>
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
