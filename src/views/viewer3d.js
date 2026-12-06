import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { call, join, fileUrl, relTo, fileToB64 } from '../api.js';
import { h, clear, icon, toast, select } from '../ui.js';

const EXT = /\.(glb|gltf|fbx|obj)$/i;

export async function viewerView(p) {
  const dir = join(p.path, 'modelos');
  const root = h('div.split'), list = h('div.list'), stage = h('div.stage'), hud = h('div.hud'), stats = h('div.stats');
  const canvas = h('canvas');
  stage.append(canvas, hud, stats);
  root.append(list, stage);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x14181e);
  const cam = new THREE.PerspectiveCamera(45, 1, 0.01, 2000);
  const ctl = new OrbitControls(cam, canvas); ctl.enableDamping = true;
  scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x2a2018, 1.4));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(3, 6, 4); scene.add(sun);
  const grid = new THREE.GridHelper(10, 20, 0x334155, 0x1f2937); scene.add(grid);
  const clock = new THREE.Clock();
  let obj = null, mixer = null, wire = false, current = null, skel = null;

  const resize = () => { const r = stage.getBoundingClientRect(); if (!r.width) return; renderer.setSize(r.width, r.height, false); cam.aspect = r.width / r.height; cam.updateProjectionMatrix(); };
  new ResizeObserver(resize).observe(stage);
  const loop = () => {
    if (!root.isConnected) { if (root.dataset.m) { renderer.dispose(); return; } requestAnimationFrame(loop); return; }
    root.dataset.m = 1; requestAnimationFrame(loop); const dt = clock.getDelta(); mixer?.update(dt); ctl.update(); renderer.render(scene, cam); };
  requestAnimationFrame(loop);

  async function load(path) {
    current = path; paintList();
    if (obj) { scene.remove(obj); obj = null; mixer = null; }
    if (skel) { scene.remove(skel); skel.dispose?.(); skel = null; }
    clear(hud); stats.textContent = 'carregando…';
    const url = fileUrl(path), ext = path.split('.').pop().toLowerCase();
    try {
      let clips = [];
      if (ext === 'glb' || ext === 'gltf') { const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url); obj = g.scene; clips = g.animations; }
      else if (ext === 'fbx') { obj = await new FBXLoader().loadAsync(url); clips = obj.animations || []; }
      else obj = await new OBJLoader().loadAsync(url);
      scene.add(obj);
      obj.updateMatrixWorld(true);
      let box = new THREE.Box3().setFromObject(obj), onlySkeleton = false;
      // GLB só com esqueleto (ex.: mocap do GEM-X): sem malha não há o que ver nem caixa; desenha os ossos.
      if (box.isEmpty()) {
        const pts = [];
        obj.traverse(o => { if (o !== obj) { o.isBone = true; pts.push(o.getWorldPosition(new THREE.Vector3())); } });
        if (pts.length > 1) {
          onlySkeleton = true; box = new THREE.Box3().setFromPoints(pts);
          skel = new THREE.SkeletonHelper(obj); skel.material.depthTest = false; skel.renderOrder = 10; scene.add(skel);
        }
      }
      const size = box.isEmpty() ? new THREE.Vector3(1, 1, 1) : box.getSize(new THREE.Vector3()), c = box.isEmpty() ? new THREE.Vector3() : box.getCenter(new THREE.Vector3());
      const r = Math.max(size.x, size.y, size.z) || 1;
      grid.scale.setScalar(r / 4); grid.position.y = box.min.y;
      cam.position.copy(c).add(new THREE.Vector3(r * 0.9, r * 0.6, r * 1.3)); ctl.target.copy(c); cam.near = r / 500; cam.far = r * 100; cam.updateProjectionMatrix();
      let tris = 0, meshes = 0, bones = 0; const mats = new Set();
      obj.traverse(o => {
        if (o.isMesh) { meshes++; const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; [].concat(o.material).forEach(m => mats.add(m)); }
        if (o.isBone) bones++;
      });
      const info = (await call('list_dir', { path: path.replace(/[\\/][^\\/]*$/, '') })).find(f => f.path === path);
      stats.textContent = (onlySkeleton ? 'Só esqueleto (sem malha) · ' : '') + `${Math.round(tris).toLocaleString('pt-BR')} triângulos · ${meshes} malhas · ${mats.size} materiais · ${bones} ossos · ${size.x.toFixed(2)} × ${size.y.toFixed(2)} × ${size.z.toFixed(2)} m · ${info ? (info.size / 1048576).toFixed(1) + ' MB' : ''}`;
      if (clips.length) {
        mixer = new THREE.AnimationMixer(obj);
        let action = null;
        const play = (i) => { action?.stop(); if (i >= 0) { action = mixer.clipAction(clips[i]); action.play(); } };
        hud.append(select([[-1, 'Sem animação'], ...clips.map((c, i) => [String(i), `${c.name || 'clipe ' + i} · ${c.duration.toFixed(1)}s`])], '0', v => play(+v)));
        play(0);
      }
      hud.append(
        h('button.btn.small', { onclick: () => { wire = !wire; obj.traverse(o => o.isMesh && [].concat(o.material).forEach(m => m.wireframe = wire)); } }, 'Wireframe'),
        h('button.btn.small', { onclick: () => { grid.visible = !grid.visible; } }, 'Grade'),
        h('button.btn.small', { onclick: () => { scene.background = scene.background.getHex() === 0x14181e ? new THREE.Color(0x8a96a8) : new THREE.Color(0x14181e); } }, 'Fundo'));
    } catch (e) { stats.textContent = 'Não consegui abrir: ' + (e.message || e); }
  }

  let files = [];
  function paintList() {
    clear(list).append(
      h('label.btn.small', { style: { justifyContent: 'center', marginBottom: '6px' } }, icon('plus', 14), 'Enviar modelo',
        h('input', { type: 'file', multiple: true, accept: '.glb,.gltf,.fbx,.obj,.bin,.png,.jpg', style: { display: 'none' }, onchange: async e => {
          for (const f of e.target.files) await call('write_b64', { path: join(dir, 'enviados', f.name), data: await fileToB64(f) });
          toast('Modelo enviado.', 'ok'); refresh();
        } })),
      h('p.dim', { style: { fontSize: '12px', margin: '2px 4px 8px' } }, 'Modelos em modelos/. A IA deixa aqui o que finalizou.'));
    if (!files.length) list.append(h('p.dim', { style: { padding: '0 6px' } }, 'Nenhum modelo ainda.'));
    for (const f of files) list.append(h('div.li' + (f.path === current ? '.on' : ''), { title: f.path, onclick: () => load(f.path) }, relTo(dir, f.path)));
  }
  async function refresh() {
    await call('make_dir', { path: dir });
    files = (await call('list_dir', { path: dir, recursive: true }) || []).filter(f => !f.is_dir && EXT.test(f.name)).sort((a, b) => b.modified - a.modified);
    paintList();
    if (!current && files[0]) load(files[0].path);
  }
  await refresh();
  if (!files.length) stats.textContent = 'Envie um modelo ou peça para a IA salvar em modelos/.';
  return root;
}
