// Browser frame bench for docs/PERF-BASELINE.md. Paste into the console (or the Browser pane's
// javascript tool) on a running game (`?mute&play=Name`), then:
//   await __bench({ frames: 120 })        → frame ms, draw calls, triangles, GPU ms, top subsystems
//   __sceneStats()                        → objects, meshes, instanced, shadow casters, lights
// It stubs requestAnimationFrame and steps __game.frame itself (a hidden pane throttles rAF),
// pins quality to high (the governor would drop it), and leaves both that way until a reload.
(() => {
  const g = window.__game;
  if (!g) throw new Error('Join a game first (window.__game).');
  window.requestAnimationFrame = () => 0;
  g.quality.sample = () => {};
  g.stage.setQuality('high');
  const r = g.stage.renderer, info = r.info;
  info.autoReset = false;
  const gl = r.getContext(), tq = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  // Time each member of the Game that has update/sync/tick, plus the renderer's passes.
  const sys = new Map();
  const wrap = (obj, fn, label) => {
    const orig = obj[fn];
    if (typeof orig !== 'function' || orig.__bench) return;
    const w = function (...a) { const s = performance.now(); try { return orig.apply(this, a); } finally { sys.set(label, (sys.get(label) ?? 0) + performance.now() - s); } };
    w.__bench = true;
    obj[fn] = w;
  };
  for (const [k, v] of Object.entries(g)) if (v && typeof v === 'object') for (const fn of ['update', 'sync', 'frame']) wrap(v, fn, `${k}.${fn}`);
  wrap(g.stage, 'render', 'stage.render (all passes)');
  wrap(r, 'render', 'renderer.render (each pass)');
  const shadow = r.shadowMap;
  wrap(shadow, 'render', 'shadowMap.render');

  window.__bench = async ({ frames = 120, warm = 20, wait = 33 } = {}) => {
    const step = () => new Promise((res) => setTimeout(res, wait));
    for (let i = 0; i < warm; i++) { await step(); g.frame(performance.now()); }
    sys.clear();
    const ms = [], calls = [], tris = [], queries = [];
    let heap0 = performance.memory?.usedJSHeapSize ?? 0;
    for (let i = 0; i < frames; i++) {
      await step();
      info.reset();
      const q = tq ? gl.createQuery() : null;
      if (q) gl.beginQuery(tq.TIME_ELAPSED_EXT, q);
      const s = performance.now();
      g.frame(performance.now());
      ms.push(performance.now() - s);
      if (q) { gl.endQuery(tq.TIME_ELAPSED_EXT); queries.push(q); }
      calls.push(info.render.calls); tris.push(info.render.triangles);
    }
    const gpu = [];
    for (let k = 0; k < 40 && queries.length; k++) {
      await step();
      for (let i = queries.length - 1; i >= 0; i--) {
        const q = queries[i];
        if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) continue;
        if (!gl.getParameter(tq.GPU_DISJOINT_EXT)) gpu.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
        gl.deleteQuery(q); queries.splice(i, 1);
      }
    }
    const st = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.reduce((x, y) => x + y, 0) / Math.max(1, s.length);
      return { mean: +m.toFixed(2), p95: +(s[Math.ceil(s.length * 0.95) - 1] ?? 0).toFixed(2), worst: +(s[s.length - 1] ?? 0).toFixed(2) }; };
    const top = [...sys].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => [k, +(v / frames).toFixed(2)]);
    return {
      view: g.viewMode, at: g.ownState?.(1) && [Math.round(g.ownState(1).x), Math.round(g.ownState(1).y)], minutes: Math.round(window.__forceTime ?? g.gameMinutes),
      frameMs: st(ms), gpuMs: gpu.length ? st(gpu) : 'no timer query', calls: st(calls), trisK: Math.round(st(tris).mean / 1000),
      programs: info.programs?.length, geometries: info.memory.geometries, textures: info.memory.textures,
      heapMiB: Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1048576), heapDeltaKiB: Math.round(((performance.memory?.usedJSHeapSize ?? 0) - heap0) / 1024),
      perFrameMs: top,
    };
  };

  // One frame's draws grouped by who owns them (the top-level object under the scene: its name, or
  // its material and geometry type), split into the main pass and the shadow pass.
  window.__drawAttrib = (top = 18) => {
    const rows = new Map();
    const orig = r.renderBufferDirect;
    const owner = (o) => { let t = o; while (t.parent && t.parent !== g.stage.scene) t = t.parent;
      const named = [o, o.parent, t].find((x) => x && x.name)?.name;
      return named || `${t.type}:${[].concat(o.material)[0]?.type}:${o.geometry?.type}`; };
    r.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
      const pass = scene ? 'main' : 'shadow';
      const key = owner(object);
      const row = rows.get(key) ?? { main: 0, shadow: 0, trisK: 0, inst: 0 };
      row[pass]++;
      const n = geometry.index ? geometry.index.count : geometry.attributes.position?.count ?? 0;
      const inst = object.isInstancedMesh ? object.count : 1;
      if (pass === 'main') { row.trisK += n / 3 * inst / 1000; row.inst += inst; }
      rows.set(key, row);
      return orig.apply(this, arguments);
    };
    try { g.frame(performance.now()); } finally { r.renderBufferDirect = orig; }
    const all = [...rows].sort((a, b) => b[1].main + b[1].shadow - a[1].main - a[1].shadow);
    const sum = all.reduce((s, [, v]) => ({ main: s.main + v.main, shadow: s.shadow + v.shadow, trisK: s.trisK + v.trisK }), { main: 0, shadow: 0, trisK: 0 });
    const byTris = [...rows].sort((a, b) => b[1].trisK - a[1].trisK).slice(0, 10).map(([k, v]) => [k, Math.round(v.trisK)]);
    return { total: { main: sum.main, shadow: sum.shadow, trisK: Math.round(sum.trisK) },
      byCalls: all.slice(0, top).map(([k, v]) => [k, v.main, v.shadow, Math.round(v.trisK)]), byTrisK: byTris };
  };

  window.__sceneStats = () => {
    const c = { objects: 0, meshes: 0, instanced: 0, instances: 0, castShadow: 0, visibleMeshes: 0, autoMatrix: 0, lights: 0, transparent: 0, materials: new Set(), topLevel: g.stage.scene.children.length };
    g.stage.scene.traverse((o) => {
      c.objects++;
      if (o.matrixAutoUpdate) c.autoMatrix++;
      if (o.isLight) c.lights++;
      if (!o.isMesh) return;
      c.meshes++;
      if (o.isInstancedMesh) { c.instanced++; c.instances += o.count; }
      if (o.castShadow) c.castShadow++;
      let vis = true; for (let p = o; p; p = p.parent) if (!p.visible) { vis = false; break; }
      if (vis) c.visibleMeshes++;
      for (const m of [].concat(o.material)) { c.materials.add(m); if (m.transparent && vis) c.transparent++; }
    });
    c.materials = c.materials.size;
    return c;
  };
  return 'bench ready';
})();
