import { useEffect, useRef, useState } from "react";
import { useGetNetworkGraph } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Network, Phone, Wifi, ZoomIn, ZoomOut, Maximize2 } from "lucide-react";

type NodeData = { id: string; label: string; type: string; callCount: number; isTarget: boolean };
type EdgeData = { source: string; target: string; weight: number };

interface SimNode extends NodeData {
  x: number;
  y: number;
  vx: number;
  vy: number;
  fx?: number;
  fy?: number;
}

function runForce(nodes: SimNode[], edges: EdgeData[], iterations = 200) {
  const W = 800, H = 600;
  nodes.forEach((n, i) => {
    if (n.x === 0 && n.y === 0) {
      n.x = W / 2 + Math.cos(i / nodes.length * Math.PI * 2) * 250;
      n.y = H / 2 + Math.sin(i / nodes.length * Math.PI * 2) * 250;
    }
    n.vx = 0; n.vy = 0;
  });

  const nodeById = new Map(nodes.map(n => [n.id, n]));

  for (let iter = 0; iter < iterations; iter++) {
    const alpha = 1 - iter / iterations;
    // Repulsion
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i], b = nodes[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const force = (3000 / (dist * dist)) * alpha;
        a.vx -= dx / dist * force;
        a.vy -= dy / dist * force;
        b.vx += dx / dist * force;
        b.vy += dy / dist * force;
      }
    }
    // Attraction (edges)
    edges.forEach(e => {
      const a = nodeById.get(e.source), b = nodeById.get(e.target);
      if (!a || !b) return;
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.sqrt(dx * dx + dy * dy) || 1;
      const targetDist = 120;
      const force = (dist - targetDist) * 0.05 * alpha * Math.min(e.weight, 10);
      a.vx += dx / dist * force;
      a.vy += dy / dist * force;
      b.vx -= dx / dist * force;
      b.vy -= dy / dist * force;
    });
    // Center gravity
    nodes.forEach(n => {
      n.vx += (W / 2 - n.x) * 0.01 * alpha;
      n.vy += (H / 2 - n.y) * 0.01 * alpha;
      n.x += n.vx;
      n.y += n.vy;
      n.x = Math.max(30, Math.min(W - 30, n.x));
      n.y = Math.max(30, Math.min(H - 30, n.y));
    });
  }
  return nodes;
}

export default function NetworkGraphPage() {
  const [type, setType] = useState<"cdr" | "ipdr">("cdr");
  const [zoom, setZoom] = useState(1);
  const [selected, setSelected] = useState<SimNode | null>(null);
  const canvasRef = useRef<SVGSVGElement>(null);
  const [simNodes, setSimNodes] = useState<SimNode[]>([]);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const dragOffset = useRef({ x: 0, y: 0 });

  const { data, isLoading } = useGetNetworkGraph({ type, limit: 150 });

  useEffect(() => {
    if (!data?.nodes?.length) { setSimNodes([]); return; }
    const nodes: SimNode[] = data.nodes.map(n => ({ ...n, x: 0, y: 0, vx: 0, vy: 0 }));
    const resolved = runForce(nodes, data.edges ?? [], 300);
    setSimNodes(resolved);
  }, [data]);

  const edgeList = data?.edges ?? [];

  const nodeById = new Map(simNodes.map(n => [n.id, n]));
  const maxWeight = Math.max(...edgeList.map(e => e.weight), 1);

  function nodeColor(n: SimNode) {
    if (n.isTarget) return "#ef4444";
    if (n.type === "caller" || n.type === "ip") return "#3b82f6";
    return "#6b7280";
  }

  function nodeRadius(n: SimNode) {
    const base = 8;
    const scale = Math.min(n.callCount / 20, 3);
    return base + scale * 4;
  }

  function handleMouseDown(e: React.MouseEvent<SVGCircleElement>, node: SimNode) {
    e.stopPropagation();
    setDraggingId(node.id);
    setSelected(node);
    const svgRect = canvasRef.current!.getBoundingClientRect();
    dragOffset.current = { x: (e.clientX - svgRect.left) / zoom - node.x, y: (e.clientY - svgRect.top) / zoom - node.y };
  }

  function handleMouseMove(e: React.MouseEvent<SVGSVGElement>) {
    if (!draggingId) return;
    const svgRect = canvasRef.current!.getBoundingClientRect();
    const x = (e.clientX - svgRect.left) / zoom - dragOffset.current.x;
    const y = (e.clientY - svgRect.top) / zoom - dragOffset.current.y;
    setSimNodes(ns => ns.map(n => n.id === draggingId ? { ...n, x, y } : n));
  }

  return (
    <div className="p-6 space-y-4 h-full flex flex-col">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-lg font-bold font-mono tracking-wide">NETWORK GRAPH</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            {data ? `${data.totalNodes} nodes, ${data.totalEdges} connections` : "Communication topology"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-md border border-border overflow-hidden">
            <Button variant="ghost" size="sm" onClick={() => setType("cdr")} className={`rounded-none h-8 px-3 text-xs gap-1.5 ${type === "cdr" ? "bg-primary/20 text-primary" : ""}`}>
              <Phone className="w-3 h-3" />CDR
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setType("ipdr")} className={`rounded-none h-8 px-3 text-xs gap-1.5 ${type === "ipdr" ? "bg-primary/20 text-primary" : ""}`}>
              <Wifi className="w-3 h-3" />IPDR
            </Button>
          </div>
          <Button variant="outline" size="sm" className="h-8 w-8 p-0" onClick={() => setZoom(z => Math.min(3, z + 0.2))}><ZoomIn className="w-3.5 h-3.5" /></Button>
          <Button variant="outline" size="sm" className="h-8 w-8 p-0" onClick={() => setZoom(z => Math.max(0.3, z - 0.2))}><ZoomOut className="w-3.5 h-3.5" /></Button>
          <Button variant="outline" size="sm" className="h-8 w-8 p-0" onClick={() => setZoom(1)}><Maximize2 className="w-3.5 h-3.5" /></Button>
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 text-xs font-mono">
        <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-full bg-blue-500" /><span className="text-muted-foreground">Caller/IP</span></div>
        <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-full bg-gray-500" /><span className="text-muted-foreground">Callee/Dst</span></div>
        <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-full bg-red-500" /><span className="text-muted-foreground">Target</span></div>
        <div className="flex items-center gap-1.5"><div className="w-4 h-0.5 bg-muted-foreground" /><span className="text-muted-foreground">Connection (thickness = frequency)</span></div>
      </div>

      <div className="flex-1 bg-card border border-border rounded-lg overflow-hidden relative min-h-96">
        {isLoading ? (
          <div className="absolute inset-0 flex items-center justify-center"><Skeleton className="w-full h-full rounded-none" /></div>
        ) : !simNodes.length ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-muted-foreground">
            <Network className="w-12 h-12 mb-3 opacity-20" />
            <p className="text-sm">No graph data</p>
            <p className="text-xs mt-1">Upload CDR or IPDR data to visualize communication network</p>
          </div>
        ) : (
          <svg
            ref={canvasRef}
            className="w-full h-full cursor-default select-none"
            onMouseMove={handleMouseMove}
            onMouseUp={() => setDraggingId(null)}
            onMouseLeave={() => setDraggingId(null)}
          >
            <g transform={`scale(${zoom})`}>
              {/* Edges */}
              {edgeList.map((e, i) => {
                const a = nodeById.get(e.source), b = nodeById.get(e.target);
                if (!a || !b) return null;
                return (
                  <line
                    key={i}
                    x1={a.x} y1={a.y} x2={b.x} y2={b.y}
                    stroke="rgba(100,116,139,0.4)"
                    strokeWidth={Math.max(0.5, (e.weight / maxWeight) * 4)}
                  />
                );
              })}
              {/* Nodes */}
              {simNodes.map(n => (
                <g key={n.id} transform={`translate(${n.x},${n.y})`}>
                  <circle
                    r={nodeRadius(n)}
                    fill={nodeColor(n)}
                    fillOpacity={0.85}
                    stroke={n.id === selected?.id ? "white" : "transparent"}
                    strokeWidth={2}
                    className="cursor-grab active:cursor-grabbing"
                    onMouseDown={ev => handleMouseDown(ev, n)}
                  />
                  <text
                    y={nodeRadius(n) + 10}
                    textAnchor="middle"
                    fontSize={9}
                    fill="#94a3b8"
                    className="pointer-events-none"
                  >
                    {n.label.length > 14 ? n.label.slice(0, 14) + "…" : n.label}
                  </text>
                </g>
              ))}
            </g>
          </svg>
        )}
      </div>

      {/* Selected node info */}
      {selected && (
        <div className="bg-card border border-border rounded-lg px-4 py-3 flex items-center gap-4 text-xs font-mono">
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: nodeColor(selected) }} />
            <span className="text-primary">{selected.label}</span>
            {selected.isTarget && <Badge className="bg-red-600 text-white text-[10px] px-1.5 py-0">TARGET</Badge>}
          </div>
          <span className="text-muted-foreground">{selected.callCount.toLocaleString()} connections</span>
          <span className="text-muted-foreground capitalize">{selected.type}</span>
          <button className="ml-auto text-muted-foreground hover:text-foreground" onClick={() => setSelected(null)}>✕</button>
        </div>
      )}
    </div>
  );
}
