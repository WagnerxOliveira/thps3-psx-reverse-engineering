"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Box, Grid3X3, RotateCcw, Map, Layers, Download, Sparkles } from "lucide-react";
import levelsData from "@/data/levels_geometry.json";
import modelsData from "@/data/models_3d_catalog.json";
import { getBlueprintUrl, getGlbUrl } from "@/lib/media";

interface LevelGeo {
  id: string;
  name: string;
  location: string;
  type: string;
  psx: string;
  lib: string | null;
  trg: string | null;
  psx_wad_offset_hex: string;
  psx_size_bytes: number;
  glb_path: string;
  glb_size_bytes: number;
  blueprint_path: string;
  object_count: number;
  exported_triangles: number;
  exported_vertices: number;
  texture_count: number;
  gap_count?: number;
  collectible_count?: number;
  rail_count?: number;
  dimensions_ps1: { width_x: number; height_y: number; depth_z: number };
  dimensions_meters: {
    width_x_m: number;
    height_y_m: number;
    depth_z_m: number;
    footprint_area_m2: number;
  };
}

interface Model3D {
  id: string;
  category: string;
  name: string;
  source_file: string;
  wad_offset_hex: string;
  glb_path: string;
  glb_size_bytes: number;
  triangles: number;
  vertices: number;
  textures: number;
  dimensions_meters: {
    width_x_m: number;
    height_y_m: number;
    depth_z_m: number;
    footprint_area_m2: number;
  };
}

const levels = levelsData.levels as LevelGeo[];
const allModels = modelsData.models as Model3D[];

export default function Geometry3DExplorer() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const [catFilter, setCatFilter] = useState<string>("level");
  const [selectedModel, setSelectedModel] = useState<Model3D>(allModels[0]);
  const [viewMode, setViewMode] = useState<"3d" | "blueprint">("3d");
  const [wireframe, setWireframe] = useState<boolean>(false);
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [loading3d, setLoading3d] = useState<boolean>(false);
  const [resetTick, setResetTick] = useState<number>(0);

  const filteredModels = useMemo(
    () => allModels.filter((m) => m.category === catFilter),
    [catFilter]
  );

  const matchingLevel = useMemo(() => {
    if (selectedModel.category !== "level") return null;
    const lvId = selectedModel.id.replace(/^level_/, "");
    return levels.find((l) => l.id === lvId) || null;
  }, [selectedModel]);

  // Real Three.js WebGL GLB Viewer with OrbitControls, PS1 nearest-neighbor texture sharpness & wireframe toggle!
  useEffect(() => {
    if (viewMode !== "3d") return;
    const host = canvasHostRef.current;
    if (!host) return;

    let cancelled = false;
    let animId = 0;
    let renderer: import("three").WebGLRenderer | null = null;
    let cleanupResize: (() => void) | null = null;

    setLoading3d(true);

    (async () => {
      const THREE = await import("three");
      const { OrbitControls } = await import("three/examples/jsm/controls/OrbitControls.js");
      const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js");
      if (cancelled || !host) return;

      host.innerHTML = "";
      const width = host.clientWidth || 800;
      const height = host.clientHeight || 480;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x070b14);
      scene.fog = new THREE.FogExp2(0x070b14, 0.0005);

      const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 8000);
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      host.appendChild(renderer.domElement);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.08;
      controls.autoRotate = autoRotate;
      controls.autoRotateSpeed = 0.7;

      // Bright neutral studio lighting for authentic PS1 textures
      scene.add(new THREE.AmbientLight(0xffffff, 1.35));
      const dir1 = new THREE.DirectionalLight(0xe0f7ff, 1.1);
      dir1.position.set(120, 200, 120);
      scene.add(dir1);
      const dir2 = new THREE.DirectionalLight(0xffd599, 0.55);
      dir2.position.set(-120, 80, -120);
      scene.add(dir2);

      const loader = new GLTFLoader();
      const url = getGlbUrl(selectedModel.glb_path);

      loader.load(
        url,
        (gltf) => {
          if (cancelled) return;
          const root = gltf.scene;
          root.traverse((obj) => {
            const mesh = obj as import("three").Mesh;
            if (mesh.isMesh && mesh.material) {
              const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
              mats.forEach((m) => {
                const std = m as import("three").MeshStandardMaterial;
                std.wireframe = wireframe;
                std.side = THREE.DoubleSide;
                if (std.map) {
                  std.map.magFilter = THREE.NearestFilter;
                  std.map.needsUpdate = true;
                }
              });
            }
          });

          // Center model & fit camera cleanly to bounding sphere
          const box = new THREE.Box3().setFromObject(root);
          const center = new THREE.Vector3();
          const size = new THREE.Vector3();
          box.getCenter(center);
          box.getSize(size);
          root.position.sub(center);
          scene.add(root);

          const maxDim = Math.max(size.x, size.y, size.z, 1);
          const grid = new THREE.GridHelper(maxDim * 1.4, 24, 0x00e5ff, 0x162238);
          grid.position.y = -size.y / 2 - 0.1;
          scene.add(grid);

          const dist = maxDim * 1.15;
          camera.position.set(dist * 0.75, dist * 0.52, dist * 0.75);
          camera.near = Math.max(0.05, maxDim / 2000);
          camera.far = Math.max(2000, maxDim * 20);
          camera.updateProjectionMatrix();
          controls.target.set(0, 0, 0);
          controls.update();
          setLoading3d(false);
        },
        undefined,
        () => {
          if (!cancelled) setLoading3d(false);
        }
      );

      const onResize = () => {
        if (!host || !renderer) return;
        const w = host.clientWidth || 800;
        const h = host.clientHeight || 480;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      window.addEventListener("resize", onResize);
      cleanupResize = () => window.removeEventListener("resize", onResize);

      const animate = () => {
        if (cancelled) return;
        animId = requestAnimationFrame(animate);
        controls.update();
        renderer?.render(scene, camera);
      };
      animate();
    })();

    return () => {
      cancelled = true;
      cancelAnimationFrame(animId);
      cleanupResize?.();
      if (renderer) {
        renderer.dispose();
        renderer.domElement.remove();
      }
    };
  }, [selectedModel, viewMode, wireframe, autoRotate, resetTick]);

  return (
    <section id="geometry" className="py-12 border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <span className="text-xs font-mono uppercase tracking-widest text-cyan-400">
              FASE 5 • .PSX v4_2 + CLUT ABGR1555 → GLTF 2.0 (.GLB) + BLUEPRINTS 2D
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-white mt-1">
              Geometria 3D Interativa, Fases &amp; Dimensões Exatas ({modelsData.total_models} Modelos)
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              Inspecione em WebGL todas as 15 fases (incluindo a fase exclusiva Downhill e a fase oculta New York!), os 17 skatistas e os pacotes de coletáveis/objetos.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              { id: "level", label: "Fases (15)" },
              { id: "skater", label: "Skatistas (17)" },
              { id: "prop_collectible", label: "Coletáveis & Props (3)" },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setCatFilter(t.id);
                  const first = allModels.find((m) => m.category === t.id);
                  if (first) setSelectedModel(first);
                  setViewMode("3d");
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono border transition cursor-pointer ${
                  catFilter === t.id
                    ? "bg-cyan-500/20 border-cyan-400 text-cyan-200"
                    : "bg-white/5 border-white/10 text-slate-300 hover:bg-white/10"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* 3D VIEWER + MODEL SELECTOR */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-5 mb-8">
          {/* Sidebar list of models */}
          <div className="rounded-2xl bg-[#0d131f] border border-white/10 p-3 max-h-[520px] overflow-y-auto space-y-1.5">
            {filteredModels.map((m) => {
              const active = m.id === selectedModel.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedModel(m)}
                  className={`w-full text-left px-3 py-2.5 rounded-xl border transition cursor-pointer ${
                    active
                      ? "bg-cyan-500/15 border-cyan-400/60 text-white"
                      : "bg-white/[0.02] border-transparent hover:bg-white/5 text-slate-300"
                  }`}
                >
                  <div className="text-xs font-semibold truncate">{m.name}</div>
                  <div className="text-[10px] font-mono text-slate-400 flex items-center justify-between mt-0.5">
                    <span>{m.triangles.toLocaleString()} tris • {m.textures} tex</span>
                    <span>{m.wad_offset_hex}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Interactive Three.js Viewport / 2D Blueprint Switcher */}
          <div className="lg:col-span-3 rounded-2xl overflow-hidden bg-[#070b14] border border-cyan-500/30 flex flex-col">
            {/* Viewer Toolbar */}
            <div className="px-4 py-2.5 bg-[#0d131f] border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-mono">
                <Box className="w-4 h-4 text-cyan-400" />
                <span className="text-white font-semibold">{selectedModel.name}</span>
                <span className="text-slate-500">({selectedModel.source_file})</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setViewMode("3d")}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-mono border cursor-pointer ${
                    viewMode === "3d"
                      ? "bg-cyan-500/20 border-cyan-400 text-cyan-200"
                      : "bg-white/5 border-white/10 text-slate-300"
                  }`}
                >
                  <Layers className="w-3 h-3 inline mr-1" />3D WebGL
                </button>
                {matchingLevel && (
                  <button
                    type="button"
                    onClick={() => setViewMode("blueprint")}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-mono border cursor-pointer ${
                      viewMode === "blueprint"
                        ? "bg-amber-500/20 border-amber-400 text-amber-200"
                        : "bg-white/5 border-white/10 text-slate-300"
                    }`}
                  >
                    <Map className="w-3 h-3 inline mr-1" />Planta 2D CAD
                  </button>
                )}
                {viewMode === "3d" && (
                  <>
                    <button
                      type="button"
                      onClick={() => setWireframe((w) => !w)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-mono border cursor-pointer ${
                        wireframe
                          ? "bg-fuchsia-500/20 border-fuchsia-400 text-fuchsia-200"
                          : "bg-white/5 border-white/10 text-slate-300"
                      }`}
                    >
                      <Grid3X3 className="w-3 h-3 inline mr-1" />Wireframe
                    </button>
                    <button
                      type="button"
                      onClick={() => setAutoRotate((r) => !r)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-mono border cursor-pointer ${
                        autoRotate
                          ? "bg-emerald-500/20 border-emerald-400 text-emerald-200"
                          : "bg-white/5 border-white/10 text-slate-300"
                      }`}
                    >
                      <Sparkles className="w-3 h-3 inline mr-1" />Girar
                    </button>
                    <button
                      type="button"
                      onClick={() => setResetTick((t) => t + 1)}
                      className="px-2 py-1 rounded-md text-[11px] font-mono bg-white/5 border border-white/10 text-slate-300 hover:text-white cursor-pointer"
                      title="Resetar câmera"
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                  </>
                )}
                <a
                  href={getGlbUrl(selectedModel.glb_path)}
                  download={`${selectedModel.id}.glb`}
                  className="px-2.5 py-1 rounded-md text-[11px] font-mono bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-cyan-200"
                >
                  <Download className="w-3 h-3 inline mr-1" />.GLB
                </a>
              </div>
            </div>

            {/* Canvas or Blueprint */}
            <div className="relative h-[420px] sm:h-[460px] w-full">
              {viewMode === "3d" ? (
                <>
                  <div ref={canvasHostRef} data-testid="threejs-canvas-host" className="w-full h-full" />
                  {loading3d && (
                    <div className="absolute inset-0 flex items-center justify-center bg-[#070b14]/80 text-xs font-mono text-cyan-300">
                      Carregando malha PS1 .GLB ({Math.round(selectedModel.glb_size_bytes / 1024)} KB)...
                    </div>
                  )}
                  <div className="absolute bottom-2.5 left-3 px-2.5 py-1 rounded bg-black/65 border border-white/10 text-[10px] font-mono text-slate-300 pointer-events-none">
                    Arraste para orbitar • Scroll para zoom • {selectedModel.triangles.toLocaleString()} triângulos •{" "}
                    {selectedModel.dimensions_meters.width_x_m}m × {selectedModel.dimensions_meters.depth_z_m}m ×{" "}
                    {selectedModel.dimensions_meters.height_y_m}m
                  </div>
                </>
              ) : matchingLevel ? (
                <div className="w-full h-full flex items-center justify-center bg-[#080c14] p-2">
                  <img
                    src={getBlueprintUrl(matchingLevel.blueprint_path)}
                    alt={`Planta 2D ${matchingLevel.name}`}
                    className="max-h-full max-w-full object-contain rounded-lg"
                  />
                </div>
              ) : null}
            </div>
          </div>
        </div>

        {/* COMPLETE LEVEL DIMENSIONS & TELEMETRY TABLE */}
        <div className="rounded-2xl bg-[#0d131f] border border-white/10 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-white">
              Tabela Completa de Tamanho &amp; Geometria das 15 Fases (Escala PS1: {levelsData.ps1_units_per_meter} u/m)
            </h3>
            <span className="text-[11px] font-mono text-slate-400">Clique em qualquer fase para abrir no visualizador 3D</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-white/[0.03] text-slate-400 border-b border-white/10">
                <tr>
                  <th className="px-4 py-2.5">Fase</th>
                  <th className="px-3 py-2.5">Arquivo .PSX</th>
                  <th className="px-3 py-2.5 text-right">Largura × Prof. × Altura (m)</th>
                  <th className="px-3 py-2.5 text-right">Área (m²)</th>
                  <th className="px-3 py-2.5 text-right">Triângulos</th>
                  <th className="px-3 py-2.5 text-right">Texturas</th>
                  <th className="px-3 py-2.5 text-right">Rails</th>
                  <th className="px-3 py-2.5 text-right">Gaps</th>
                  <th className="px-3 py-2.5 text-right">Coletáveis</th>
                  <th className="px-3 py-2.5">CD.WAD Offset</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {levels.map((lv) => (
                  <tr
                    key={lv.id}
                    onClick={() => {
                      setCatFilter("level");
                      const m = allModels.find((x) => x.id === `level_${lv.id}`);
                      if (m) setSelectedModel(m);
                      setViewMode("3d");
                    }}
                    className="hover:bg-cyan-500/10 cursor-pointer transition"
                  >
                    <td className="px-4 py-2.5 font-sans font-semibold text-white">
                      {lv.name}
                      {lv.type === "career_ps1_exclusive" && (
                        <span className="ml-2 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[9px] font-mono">
                          PS1 EXCL.
                        </span>
                      )}
                      {lv.type === "bonus_hidden" && (
                        <span className="ml-2 px-1.5 py-0.5 rounded bg-fuchsia-500/20 text-fuchsia-300 text-[9px] font-mono">
                          OCULTA
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-cyan-300">{lv.psx}</td>
                    <td className="px-3 py-2.5 text-right text-slate-200">
                      {lv.dimensions_meters.width_x_m} × {lv.dimensions_meters.depth_z_m} × {lv.dimensions_meters.height_y_m}
                    </td>
                    <td className="px-3 py-2.5 text-right text-amber-300">
                      {lv.dimensions_meters.footprint_area_m2.toLocaleString()}
                    </td>
                    <td className="px-3 py-2.5 text-right text-slate-200">{lv.exported_triangles.toLocaleString()}</td>
                    <td className="px-3 py-2.5 text-right text-slate-300">{lv.texture_count}</td>
                    <td className="px-3 py-2.5 text-right text-slate-300">{lv.rail_count ?? "—"}</td>
                    <td className="px-3 py-2.5 text-right text-emerald-300">{lv.gap_count ?? 0}</td>
                    <td className="px-3 py-2.5 text-right text-cyan-300">{lv.collectible_count ?? 0}</td>
                    <td className="px-3 py-2.5 text-slate-400">{lv.psx_wad_offset_hex}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
