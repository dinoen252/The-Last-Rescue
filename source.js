import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
const $ = (id) => document.getElementById(id),
  V = (...a) => new T.Vector3(...a),
  Q = () => new T.Quaternion(),
  Y = V(0, 1, 0),
  pi = Math.PI,
  { sin, cos, min, max, abs } = Math,
  clamp = T.MathUtils.clamp,
  mix = T.MathUtils.lerp,
  rand = Math.random,
  canvas = document.querySelector("canvas"),
  renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    preserveDrawingBuffer: true,
  }),
  scene = new T.Scene(),
  cam = new T.PerspectiveCamera(47, 1, 0.04, 160);
function resize() {
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
  renderer.setPixelRatio(min(1.6, devicePixelRatio, 1600 / innerWidth));
  renderer.setSize(innerWidth, innerHeight);
}
resize();
onresize = resize;
const bytes = (i) =>
  Uint8Array.from(atob(pack[i]), (x) => x.charCodeAt(0)).buffer;
let ctx,
  buffers = [],
  mute = false;
let musicStarted = false;
function audioStatus() {
  $("sound").textContent = mute
    ? "SOUND OFF"
    : ctx?.state === "running" && musicStarted
      ? "SOUND ON"
      : "▶ PLAY MUSIC";
}
function audioInit() {
  if (!ctx) {
    ctx = new AudioContext();
    ctx.onstatechange = audioStatus;
    for (let i = 0; i < 5; i++)
      ctx.decodeAudioData(bytes(i + 1)).then((b) => {
        buffers[i] = b;
        if (i === 0) {
          play(0, 0.48);
          musicStarted = true;
          audioStatus();
        }
      });
  }
  if (!mute && ctx.state !== "running") ctx.resume().catch(audioStatus);
  audioStatus();
}
function play(i, vol = 1, start = 0, len = 0, speed = 1) {
  if (!buffers[i] || (mute && i)) return;
  let s = ctx.createBufferSource(),
    gain = ctx.createGain();
  s.buffer = buffers[i];
  s.loop = !i;
  s.playbackRate.value = speed;
  s.connect(gain).connect(ctx.destination);
  gain.gain.value = vol;
  if (len) {
    gain.gain.setTargetAtTime(0, ctx.currentTime + len / speed - 0.05, 0.015);
    s.start(0, start, len);
  } else s.start();
  if (mute) ctx.suspend();
}
$("sound").onclick = () => {
  if (mute || ctx?.state !== "running" || !musicStarted) {
    mute = false;
    audioInit();
  } else {
    mute = true;
    ctx.suspend();
  }
  audioStatus();
};
for (let event of ["pointerdown", "keydown"])
  window.addEventListener(event, (e) => {
    if (!mute && e.target !== $("sound") && ctx?.state !== "running")
      audioInit();
  });
audioInit();
const group = (p, x = 0, y = 0, z = 0) => {
    let g = new T.Group();
    p.add(g);
    g.position.set(x, y, z);
    return g;
  },
  root = group(scene),
  world = group(scene),
  actors = group(scene);
const cube = new T.BoxGeometry(),
  orb = new T.IcosahedronGeometry(1, 0),
  round = new T.IcosahedronGeometry(1, 1),
  spire = new T.ConeGeometry(1, 1, 7),
  rod = new T.CylinderGeometry(1, 1, 1, 10),
  mats = {};
function mat(c) {
  return c.isMaterial
    ? c
    : (mats[c] ??= new T.MeshLambertMaterial({ color: c, flatShading: true }));
}
const lit = (c) => new T.MeshBasicMaterial({ color: c, side: T.DoubleSide }),
  gold = new T.MeshStandardMaterial({
    color: 0xffbf45,
    metalness: 0.36,
    roughness: 0.32,
  }),
  fire = lit(0xff5322),
  sun = lit(0xffedaa),
  dark = 0x241e30;
function obj(p, g, c, x, y, z, w, h = w, d = w) {
  let o = new T.Mesh(g, mat(c));
  o.position.set(x, y, z);
  o.scale.set(w, h, d);
  p.add(o);
  return o;
}
function line(p, a, b, r, c, g = rod) {
  let o = obj(
    p,
    g,
    c,
    ...a.clone().lerp(b, 0.5).toArray(),
    r,
    a.distanceTo(b),
    r,
  );
  o.quaternion.setFromUnitVectors(Y, b.clone().sub(a).normalize());
  return o;
}
function glowTex() {
  let c = document.createElement("canvas");
  c.width = c.height = 128;
  let a = c.getContext("2d"),
    r = a.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (let [k, v] of [
    [0, 1],
    [0.15, 0.58],
    [0.45, 0.17],
    [1, 0],
  ])
    r.addColorStop(k, "rgba(255,255,255," + v + ")");
  a.fillStyle = r;
  a.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(c);
}
const soft = glowTex();
function glow(p, x, y, z, s, c) {
  let o = new T.Sprite(
    new T.SpriteMaterial({
      map: soft,
      color: c,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  o.position.set(x, y, z);
  o.scale.setScalar(s);
  p.add(o);
  return o;
}
function shadow(p, r) {
  let o = obj(
    p,
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map: soft,
      color: 0x140d19,
      transparent: true,
      depthWrite: false,
    }),
    0,
    0.035,
    0,
    r,
    r,
  );
  o.rotation.x = -pi / 2;
  return o;
}
shadow(root, 2.4);
scene.add(new T.HemisphereLight(0xfff2e3, 0x927598, 1.7));
let key = new T.DirectionalLight(0xffddb2, 2.1);
key.position.set(6, 9, 4);
scene.add(key);
let rim = new T.DirectionalLight(0xffbc68, 3);
rim.position.set(-4, 5, -8);
scene.add(rim);
let sky = obj(
  scene,
  new T.SphereGeometry(115, 48, 24),
  new T.ShaderMaterial({
    side: T.BackSide,
    uniforms: { top: { value: new T.Color() }, low: { value: new T.Color() } },
    vertexShader:
      "varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec3 v;uniform vec3 top,low;void main(){vec3 n=normalize(v);float d=distance(n,normalize(vec3(-.32,.23,-1.)));gl_FragColor=vec4(mix(low,top,smoothstep(-.05,.56,n.y))+vec3(1.,.62,.21)*(.04/max(.01,d)+2.*(1.-smoothstep(.072,.075,d))),1.);
#include <colorspace_fragment>
}`,
  }),
  0,
  0,
  0,
  1,
);
let hero,
  bone,
  hand,
  spine,
  upper,
  elbow,
  mixer,
  clips = {},
  action,
  weapon = group(scene),
  hook,
  grip,
  fingers = [],
  restQ,
  bindAxis,
  bindNormal,
  bindLong;
const pos = (o) => o.getWorldPosition(V()),
  rot = (o) => o.getWorldQuaternion(Q()),
  orient = (o, q) => o.quaternion.copy(rot(o.parent).invert().multiply(q)),
  aim = (o, b, target) =>
    orient(
      o,
      Q()
        .setFromUnitVectors(
          pos(b).sub(pos(o)).normalize(),
          target.clone().sub(pos(o)).normalize(),
        )
        .multiply(rot(o)),
    );
function basis(y, z) {
  let x = y.clone().cross(z).normalize();
  return Q().setFromRotationMatrix(
    new T.Matrix4().makeBasis(x, y, x.clone().cross(y)),
  );
}
function sword() {
  obj(weapon, rod, 0x402228, 0, 0, 0, 0.016, 0.32, 0.016);
  for (let i = -5; i <= 5; i++)
    obj(weapon, rod, gold, 0, i * 0.025, 0, 0.017, 0.005, 0.017);
  obj(weapon, orb, gold, 0, -0.175, 0, 0.045, 0.07, 0.045);
  obj(weapon, orb, lit(0x75fcff), 0, -0.18, 0.028, 0.023);
  for (let s of [-1, 1]) {
    line(weapon, V(), V(0.18 * s, 0.043, 0), 0.026, gold, spire).position.y +=
      0.142;
    obj(weapon, orb, gold, 0.056 * s, 0.17, 0, 0.04, 0.085, 0.036).rotation.z =
      -s * 0.6;
  }
  obj(weapon, orb, gold, 0, 0.152, 0, 0.072, 0.096, 0.046);
  obj(weapon, orb, lit(0x49ebff), 0, 0.155, 0, 0.035, 0.055, 0.056);
  obj(weapon, cube, 0xe2f4ff, 0, 0.64, 0, 0.084, 0.91, 0.023);
  obj(
    weapon,
    new T.ConeGeometry(0.044, 0.205, 4),
    0xeafaff,
    0,
    1.19,
    0,
    1,
    1,
    0.3,
  );
  obj(weapon, cube, lit(0x70efff), 0, 0.635, 0, 0.014, 0.86, 0.026);
}
function animate(name, speed = 1, restart = false) {
  let next = clips[name];
  if (action === next && !restart) return;
  if (action && action !== next) action.fadeOut(0.13);
  action = next;
  action
    .reset()
    .setEffectiveTimeScale(speed)
    .setEffectiveWeight(1)
    .fadeIn(0.12)
    .play();
}
function setup(g) {
  hero = g.scene;
  root.add(hero);
  hero.traverse((o) => {
    if (o.isSkinnedMesh) {
      o.frustumCulled = false;
      o.material.metalness = 0;
      o.material.roughness = 0.74;
    }
  });
  bone = (n) => hero.getObjectByName("mixamorig" + n);
  hand = bone("RightHand");
  spine = bone("Spine2");
  upper = bone("RightArm");
  elbow = bone("RightForeArm");
  let digit = (n) => bone("RightHand" + n),
    axis = pos(digit("Index1"))
      .sub(pos(digit("Pinky1")))
      .normalize(),
    long = pos(digit("Middle1")).sub(pos(hand)).normalize(),
    normal = axis.clone().cross(long).normalize();
  restQ = rot(hand);
  bindAxis = axis;
  bindNormal = normal;
  bindLong = long;
  grip = group(hand);
  grip.position.copy(
    hand.worldToLocal(
      pos(digit("Middle1"))
        .addScaledVector(normal, 0.029)
        .addScaledVector(long, -0.012)
        .addScaledVector(axis, -0.012),
    ),
  );
  orient(grip, basis(axis, normal));
  for (let name of ["Middle", "Ring", "Pinky", "Index", "Thumb"])
    for (let i = 1; i <= 3; i++) {
      let o = digit(name + i),
        q = o.quaternion.clone(),
        ax = name === "Thumb" ? V(0.1, 1, 0.12).normalize() : axis.clone(),
        angle = (
          name === "Thumb"
            ? [0.16, 0.32, 0.64]
            : [
                name === "Pinky" ? 0.04 : name === "Index" ? 0.31 : 0.72,
                1.08,
                1.05,
              ]
        )[i - 1];
      fingers.push({
        o,
        q,
        closed: q
          .clone()
          .multiply(
            Q().setFromAxisAngle(ax.applyQuaternion(rot(o).invert()), angle),
          ),
      });
    }
  let thumbs = fingers.slice(-3);
  for (let i = 0; i < 2; i++) {
    let a = thumbs[i].o;
    aim(
      a,
      thumbs[i + 1].o,
      pos(a).add(
        V(-0.031, -0.006, i ? 0.008 : 0.016).applyQuaternion(rot(grip)),
      ),
    );
    thumbs[i].closed = a.quaternion.clone();
  }
  for (let f of thumbs) f.o.quaternion.copy(f.q);
  hook = group(spine);
  hook.position.copy(spine.worldToLocal(V(-0.25, 1.65, -0.217)));
  orient(hook, basis(V(0.6, -0.8, 0), V(0, 0, -1)));
  for (let i = 0; i < 3; i++)
    obj(hook, rod, gold, 0, 0.28 + i * 0.285, 0, 0.057, 0.032, 0.057);
  obj(hook, cube, 0x412934, 0, 0.61, 0.026, 0.104, 0.85, 0.024);
  sword();
  mixer = new T.AnimationMixer(hero);
  for (let a of g.animations) {
    for (let t of a.tracks)
      if (t.name.endsWith("Hips.position"))
        for (let i = 0; i < t.values.length; i += 3) {
          t.values[i] = clamp(t.values[i], -0.12, 0.12);
          t.values[i + 2] = clamp(t.values[i + 2], -0.13, 0.13);
        }
    clips[a.name] = mixer.clipAction(a);
  }
  animate("Alert");
  mixer.update(0.2);
}
function pose(dt) {
  mixer.update(dt);
  let relax =
    phase === "title" || phase === "trail" || phase === "exit"
      ? clips.Alert.getEffectiveWeight() * (action === clips.Alert ? 1 : 0)
      : 0;
  if (relax > 0) {
    for (let [from, to, v] of [
      [upper, elbow, V(-0.22, -1, -0.05)],
      [elbow, hand, V(-0.14, -1, 0.23)],
      [hand, bone("RightHandMiddle1"), V(-0.1, -1, 0.24)],
    ]) {
      let q = from.quaternion.clone();
      aim(from, to, pos(from).add(v.applyQuaternion(rot(root))));
      from.quaternion.slerp(q, 1 - relax);
    }
  }
  let reaching = phase === "draw" || phase === "sheath",
    progress = reaching
      ? clamp(phase === "draw" ? timer / 1.1 : 1 - timer / 1.1, 0, 1)
      : armed
        ? 1
        : 0;
  let close = T.MathUtils.smoothstep(progress, 0.31, 0.45);
  for (let f of fingers) f.o.quaternion.copy(f.q).slerp(f.closed, close);
  if (progress > 0) {
    let axis = pos(grip).sub(pos(hand)).normalize(),
      n = V(0, 0, 1).applyQuaternion(rot(root)),
      dir = n.clone().multiplyScalar(0.85).addScaledVector(Y, 0.55);
    if (strike > 0 || ultimate > 0) {
      dir = axis
        .clone()
        .multiplyScalar(0.95)
        .addScaledVector(n, 0.66)
        .addScaledVector(Y, 0.2 + sin(swing * 6.28) * 0.4);
    } else dir.addScaledVector(V(-1, 0, 0).applyQuaternion(rot(root)), 0.48);
    dir.normalize();
    let correction = Q().setFromUnitVectors(
      Y.clone().applyQuaternion(rot(grip)),
      dir,
    );
    orient(hand, correction.multiply(rot(hand)));
    if (reaching) {
      let k =
          T.MathUtils.smoothstep(progress, 0, 0.34) *
          (1 - T.MathUtils.smoothstep(progress, 0.48, 0.89)),
        lift = sin(pi * clamp((progress - 0.43) / 0.5, 0, 1));
      let goalQ = rot(hook).multiply(grip.quaternion.clone().invert()),
        wrist = pos(hook)
          .sub(
            grip.position
              .clone()
              .applyQuaternion(goalQ)
              .multiply(hand.getWorldScale(V())),
          )
          .addScaledVector(
            V(-0.48, 0.28, -0.08).applyQuaternion(rot(root)),
            lift,
          );
      let hq = rot(hand).slerp(goalQ, k),
        a = pos(upper),
        l1 = a.distanceTo(pos(elbow)),
        l2 = pos(hand).distanceTo(pos(elbow)),
        end = pos(hand).lerp(wrist, k),
        v = end.sub(a),
        d = clamp(v.length(), 0.04, l1 + l2 - 0.001);
      v.normalize();
      let pole = pos(elbow)
        .sub(a)
        .lerp(V(-0.3, 0.25, 0.18).applyQuaternion(rot(root)), k);
      pole.addScaledVector(v, -pole.dot(v)).normalize();
      let b = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
      aim(
        upper,
        elbow,
        a
          .clone()
          .addScaledVector(v, b)
          .addScaledVector(pole, Math.sqrt(max(0, l1 * l1 - b * b))),
      );
      aim(elbow, hand, a.addScaledVector(v, d));
      orient(hand, hq);
    }
  }
  // Turn the wrist as the blade leaves the open back mount.
  if (progress > 0.46) {
    let direction = Y.clone().applyQuaternion(rot(grip)),
      local = rot(root).invert(),
      side = V(-1, 0, 0).applyQuaternion(rot(root));
    let release =
      T.MathUtils.smoothstep(progress, 0.46, 0.64) *
      (1 - T.MathUtils.smoothstep(progress, 0.66, 0.96));
    let safe = direction.clone().lerp(side, release).normalize();
    let base = pos(grip).sub(P).applyQuaternion(local);
    safe.applyQuaternion(local);
    // Keep the edge clear of the torso and floor throughout an attack.
    let t = clamp(
      -(base.x * safe.x + base.z * safe.z) /
        (safe.x ** 2 + safe.z ** 2 + 0.0001),
      0.06,
      1.28,
    );
    let clearance = Math.hypot(base.x + t * safe.x, base.z + t * safe.z);
    if (clearance < 0.26 && base.y + t * safe.y < 1.91) {
      let n = V(base.x, 0, base.z).normalize();
      safe.addScaledVector(n, (0.26 - clearance) * 5.5).normalize();
    }
    let limit = clamp((base.y - 0.11) / 1.31, 0.03, 0.98);
    if (safe.y < -limit) {
      safe.y = 0;
      if (safe.lengthSq() < 0.0001) safe.x = -1;
      safe.setLength(Math.sqrt(1 - limit * limit));
      safe.y = -limit;
    }
    safe.applyQuaternion(rot(root));
    orient(hand, Q().setFromUnitVectors(direction, safe).multiply(rot(hand)));
  }
  let socket = progress >= 0.425 ? grip : hook;
  weapon.position.copy(pos(socket));
  weapon.quaternion.copy(rot(socket));
}
const regions = [
  ["Amberwood", 0x385265, 0xffba7a, 0x55522e, 0xcd5820, 0xf79925],
  ["Jade Hollow", 0x194f60, 0xffeaba, 0x344936, 0x166055, 0x6c9634],
  ["Frostwatch", 0x284372, 0xddedff, 0xa0bace, 0x385576, 0xd1ecff],
  ["Violet Reach", 0x301748, 0xff8d88, 0x382947, 0x583674, 0xdd5096],
  ["Ember Keep", 0x260e25, 0xff6339, 0x38212a, 0x441329, 0xd63918],
];
const LAST = 1024,
  saveKey = "last-rescue-1",
  read = () => {
    try {
      return JSON.parse(localStorage.getItem(saveKey));
    } catch {}
  },
  save = () => {
    try {
      localStorage.setItem(saveKey, JSON.stringify({ level, hp, charge }));
    } catch {}
  };
let level = 1,
  hp = 100,
  charge = 0,
  stage = 0,
  seed,
  dist,
  prison,
  bars,
  princess,
  flames = [],
  tokens = [];
const rnd = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
  P = root.position,
  center = V(),
  path = (t) => sin(pi * clamp((t - 6) / 28, 0, 1)) * (4 + (level % 4));
function dispose(g) {
  g.traverse((o) => {
    if (o.geometry?.userData.wing) o.geometry.dispose();
    if (o.isInstancedMesh) o.dispose();
    if (o.isSprite) o.material.dispose();
  });
  g.clear();
}
function batch(g) {
  g.updateMatrixWorld(true);
  let groups = new Map();
  for (let o of g.children.slice())
    if (o.isMesh) {
      let id = o.geometry.uuid + o.material.uuid;
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push(o);
    }
  for (let list of groups.values())
    if (list.length > 1) {
      let o = new T.InstancedMesh(
        list[0].geometry,
        list[0].material,
        list.length,
      );
      list.forEach((m, i) => {
        o.setMatrixAt(i, m.matrix);
        g.remove(m);
      });
      g.add(o);
    }
}
const stone = 0x443849,
  trim = 0x967257;
const forkEnd = 34,
  bridgeStart = 59,
  bridgeEnd = 79;
function bend(t) {
  const u = clamp((t - forkEnd) / (bridgeStart - forkEnd), 0, 1),
    v = clamp((t - bridgeEnd) / (dist - 12 - bridgeEnd), 0, 1);
  const side = level % 2 ? 1 : -1;
  return (
    side *
    ((6 + (level % 5)) *
      (T.MathUtils.smoothstep(u, 0, 1) - T.MathUtils.smoothstep(v, 0, 1)) +
      2.2 * sin(2 * pi * u) * sin(pi * u) -
      3 * sin(2 * pi * v) * sin(pi * v))
  );
}
const onBridge = (t) => t >= bridgeStart && t <= bridgeEnd;
// The bridge deck and footsteps use the same catenary approximation.
const sag = (t) => -1.26 * sin(pi * clamp((t - 58.5) / 20, 0, 1));
const water = new T.ShaderMaterial({
  uniforms: { time: { value: 0 } },
  vertexShader: `
 varying vec3 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `
 varying vec3 p;uniform float time;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*4375.5453);}
 float n(vec2 p){vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);}
 void main(){vec2 uv=p.xz;uv.x+=time*2.2;
 float r=n(uv*vec2(.4,3.)+n(uv*.8)*.82)+.38*n(uv*vec2(1.,7.)-time*.37);
 vec3 c=mix(vec3(.012,.082,.138),vec3(.017,.44,.48),smoothstep(.13,1.27,r));
 c+=vec3(.62,.86,1.)*smoothstep(1.02,1.23,r);
 c+=vec3(1.,.65,.29)*pow(max(0.,dot(normalize(cameraPosition-p),normalize(vec3(.3,.55,.75)))),12.)*r*.37;
 gl_FragColor=vec4(mix(c,vec3(.32,.29,.36),smoothstep(18.,55.,distance(cameraPosition,p))),1.);
 #include <colorspace_fragment>
 }`,
});
let falls = [],
  river = true;
const foam = lit(0xd3ffff),
  mist = lit(0x84ddeb),
  lava = lit(0xfe4a0c);
function riverside(put, bx) {
  put(cube, water, 0, -5.35, -68, 144, 0.3, 78);
  for (let s of [-1, 1]) {
    for (let k = 0; k < 33; k++) {
      let x = bx + s * (3 + rnd() * 22),
        z = -57 - (k % 2 ? 23 : 0) + (rnd() - 0.5) * 4;
      put(orb, 0x342734, x, -5.5, z, 1 + rnd(), rnd() * 2, 1 + rnd());
      put(orb, mist, x, -5.18, z, 1.8, 0.04, 0.73);
    }
  }
  let xx = bx - 13;
  for (let i = 0; i < 8; i++) {
    let h = 4 + sin(i * 0.36) * 1.65;
    put(orb, 0x463443, xx - 3, -3.2, -66 - i * 1.6, 4, 8 + h, 3.2);
    put(orb, 0x355649, xx - 3, 4 + h, -66 - i * 1.6, 3.6, 1.33, 3.2);
  }
  for (let i = 0; i < 22; i++) {
    let z = -68.8 - (6.3 * i) / 22,
      x = xx + 0.2 * sin(i * 0.54);
    put(rod, i % 3 ? mist : foam, x, 0.18, z, 0.39, 10.9, 0.45);
    put(orb, foam, x + 0.36, -4.99, z, 1 + rnd(), 0.38, 0.7);
    falls.push(put(orb, foam, x + 0.49, 3, z, 0.095, 0.83, 0.1));
  }
  for (let j = 0; j < 48; j++) {
    let x = bx + 3 + rnd() * 13,
      z = -62 - rnd() * 12;
    falls.push(put(orb, mist, x, -5.15, z, 0.47 + rnd(), 0.036, 0.06));
  }
}
function settlement(put) {
  const oak = 0x44252a,
    plaster = stage === 2 ? 0xd2e5e7 : 0xe2b172,
    roof = [0x963e29, 0x1e4950, 0x395584, 0x4c2c59, 0x48142b][stage],
    flag = stage === 2 ? 0x1a4190 : 0xa21d2a;
  function home(s, t, j) {
    let x = s * (path(t) + 5.8),
      z = -t,
      H = 3.4 + (j % 2) * 1.55,
      front = x - s * 2.02;
    put(cube, plaster, x, H / 2, z, 4, H, 5);
    for (let h of [0.18, H - 1.51, H])
      put(cube, oak, x, h, z, 4.17, 0.16, 5.16);
    for (let q of [-1, 1]) {
      put(cube, oak, front, H / 2, z + q * 2.42, 0.21, H, 0.18);
      put(cube, roof, x, H + 0.73, z + q * 1.44, 4.9, 0.22, 3.55).rotation.x =
        q * 0.52;
      put(cube, oak, x, H + 0.34, z + q * 2.25, 4.24, 0.45, 0.45);
      let pane = z + q * 1.49;
      put(cube, oak, front, 1.31, pane, 0.16, 1.4, 0.93);
      put(cube, sun, front - s * 0.1, 1.31, pane, 0.04, 1.06, 0.66);
      put(cube, oak, front - s * 0.14, 1.31, pane, 0.05, 1.19, 0.083);
      put(cube, oak, front - s * 0.14, 1.31, pane, 0.05, 0.09, 0.78);
      put(
        cube,
        oak,
        front - s * 0.15,
        H + 0.65,
        z + q * 1.32,
        0.21,
        0.17,
        3.14,
      ).rotation.x = q * 0.54;
      put(cube, oak, x, H / 2, z + q * 2.51, 0.14, H, 0.14);
      for (let k of [-1, 1])
        put(cube, sun, x + k * 0.87, 1.31, z + q * 2.52, 0.59, 1.1, 0.06);
    }
    for (let k = 0; k < 8; k++)
      put(cube, plaster, x, H + k * 0.19, z, 4, 0.21, 5 - 0.6 * k);
    put(cube, oak, front, H + 0.7, z, 0.13, 1.46, 0.16);
    put(cube, stone, x + s * 0.9, H + 1.6, z + 1, 0.65, 1.96, 0.62);
    put(cube, oak, front, 0.97, z, 0.27, 1.98, 1.14);
    put(cube, roof, front - s * 0.5, 2.24, z, 1.29, 0.16, 1.98).rotation.z =
      s * 0.26;
    put(orb, sun, front - s * 0.92, 1.83, z - 0.65, 0.124, 0.23, 0.13);
    glow(world, front - s * 0.99, 1.83, z - 0.65, 1.52, 0xff9531);
    if (H > 4) {
      put(cube, oak, front - s * 0.42, 2.85, z, 1.03, 0.19, 4.8);
      for (let k = -2; k <= 2; k++) {
        put(rod, oak, front - s * 0.87, 3.19, z + k, 0.05, 0.72, 0.05);
        put(cube, sun, front, 3.91, z + k * 0.84, 0.09, 0.86, 0.42);
      }
      put(cube, oak, front - s * 0.87, 3.52, z, 0.093, 0.09, 4.55);
    }
    for (let i = 0; i < 3; i++) {
      let xx = front - s * (0.56 + rnd() * 0.6),
        zz = z + 2 + i * 0.5;
      put(rod, oak, xx, 0.34, zz, 0.32, 0.66, 0.32);
      for (let h of [0.1, 0.55]) put(rod, trim, xx, h, zz, 0.34, 0.05, 0.34);
    }
  }
  function tower(x, z, h) {
    put(rod, stone, x, h / 2, z, 1.83, h, 1.83);
    for (let y of [0.42, h * 0.62, h - 0.28])
      put(rod, trim, x, y, z, 2.09, 0.31, 2.09);
    for (let j = 0; j < 10; j++) {
      let a = (j * pi) / 5;
      put(
        cube,
        stone,
        x + 1.8 * sin(a),
        h + 0.28,
        z + 1.8 * cos(a),
        0.52,
        0.88,
        0.49,
      ).rotation.y = a;
      for (let y of [h - 1.56, h - 3.5])
        put(
          cube,
          sun,
          x + 1.8 * sin(a),
          y,
          z + 1.8 * cos(a),
          0.22,
          1.01,
          0.12,
        ).rotation.y = a;
    }
    put(spire, roof, x, h + 2.3, z, 1.98, 4.66, 1.98);
    put(rod, gold, x, h + 5, z, 0.047, 2, 0.047);
    put(cube, flag, x + 0.8, h + 5.4, z, 1.63, 0.77, 0.079);
    put(orb, sun, x, h + 6.03, z, 0.13);
  }
  for (let i = 0; i < 36; i++) {
    const a = (i * pi) / 18;
    put(
      cube,
      trim,
      sin(a) * 2.48,
      -0.013,
      -20 + cos(a) * 2.48,
      0.37,
      0.05,
      0.19,
    ).rotation.y = a;
  }
  for (let i = 0; i < 8; i++) {
    const a = i * pi * 0.25;
    put(
      orb,
      0xb18857,
      sin(a) * 1.11,
      0.004,
      -20 + cos(a) * 1.11,
      0.24,
      0.012,
      0.98,
    ).rotation.y = a;
  }
  for (let j = 0; j < 34; j++) {
    for (let i = -1; i <= 1; i++) {
      if (Math.abs(j - 20) < 3) continue;
      put(
        cube,
        (i + j) % 2 ? 0x94745b : 0x9b7e68,
        i * 0.79,
        -0.02,
        -j,
        0.76,
        0.052,
        0.943,
      );
    }
  }
  for (let s of [-1, 1]) {
    for (let j = 0; j < 4; j++) home(s, 4.5 + 8 * j, j + (s > 0 ? 1 : 0));
    tower(5.2 * s, -32, 6.2);
    tower(s * 4.9, -dist - 10, 10);
    tower(s * 12, -dist - 11, 14);
    put(cube, stone, s * 10, 3.1, -dist - 10, 16, 6.2, 1.57);
    for (let k = 3; k < 18; k++) {
      put(cube, trim, s * k, 6.53, -dist - 10, 0.6, 0.94, 1.6);
      if (k % 3 === 0) {
        put(cube, flag, s * k, 4.29, -dist - 9.14, 1.57, 3.88, 0.1);
        put(cube, gold, s * k, 4.7, -dist - 9, 0.71, 0.71, 0.1).rotation.z =
          0.785;
      }
    }
    for (let z of [0, 4, -4]) {
      let x = 12 * s;
      put(cube, stone, x, 2.7, z - dist, 1.1, 5.4, 4);
      put(rod, trim, x - s * 0.68, 2.76, z - dist, 0.43, 5.5, 0.43);
      put(cube, gold, x - s * 0.68, 5.14, z - dist, 1.15, 0.19, 1.15);
    }
  }
  put(cube, stone, 0, 5.65, -32, 8, 0.96, 1.66);
  put(cube, trim, 0, 6.21, -32, 8.6, 0.17, 1.88);
  for (let i = -3; i <= 3; i++) put(cube, trim, i, 6.56, -32, 0.5, 0.66, 1.45);
  for (let z of [-31.14, -32.86])
    put(cube, gold, 0, 5.64, z, 0.79, 0.79, 0.13).rotation.z = 0.785;
}

function gorge(put, grass) {
  const basalt = 0x251923,
    iron = 0x551f21,
    clay = 0x8e3424,
    rope = 0xaa7845,
    wood = 0x693620;
  put(cube, grass, 0, -6.03, -11, 38, 12, 47);
  put(cube, grass, 0, -6.03, -dist - 10, 41, 12, 43);
  if (river) riverside(put, bend(bridgeStart));
  else put(cube, lava, 0, -13, -65, 130, 0.6, 108);
  if (!river)
    for (let i = 0; i < 140; i++) {
      let z = -34 - rnd() * (dist - 42),
        x = (rnd() - 0.5) * 87;
      put(
        orb,
        i % 4 === 0 ? fire : basalt,
        x,
        -12.9,
        z,
        1 + rnd() * 6,
        rnd() * 2.5,
        1 + rnd() * 4,
      );
    }
  for (let s of [-1, 1])
    for (let i = 0; i < 52; i++) {
      let t = 30 + rnd() * (dist - 33),
        x = bend(t) + s * (12 + rnd() * 19),
        h = rnd() * 24;
      if (river && t > 57 && t < 81) continue;
      put(
        orb,
        i % 3 ? basalt : iron,
        x,
        -10,
        -t,
        3 + rnd() * 4,
        h,
        3 + rnd() * 4,
      );
      if (i % 4 === 0) put(spire, iron, x, -4, -t, 2.6, 17, 3);
    }
  for (let j = 34; j < dist - 10; j++) {
    let x = bend(j),
      s = level % 2 ? 1 : -1;
    if (j >= bridgeStart && j < bridgeEnd) continue;
    let r = j < bridgeStart ? -s : s;
    put(cube, basalt, x, -6.6, -j, 6.25, 12.8, 1.48);
    put(cube, iron, x, -0.34, -j, 5.84, 0.6, 1.34);
    for (let k = 0; k < 3; k++) {
      let t = j - 0.5 + k / 3;
      put(
        cube,
        [clay, 0x762824, 0x802b22][j % 3],
        bend(t),
        -0.092,
        -t,
        5.27,
        0.18,
        0.42,
      );
    }
    let h = 3 + sin(j * 0.35) * 1.6 + rnd() * 2.5;
    put(
      orb,
      j % 4 ? basalt : iron,
      x + r * (5.2 + rnd()),
      -0.65,
      -j,
      2.65,
      h,
      2.3,
    );
    put(orb, iron, x - 2.6 * r, -2.45, -j, 0.8 + rnd(), 2.49, 1.3);
    for (let k = 0; k < 15; k++) {
      let dx = rnd() * 4.9 - 2.45;
      put(
        orb,
        k % 3 ? basalt : iron,
        x + dx,
        0.002,
        -j + rnd() - 0.5,
        0.035 + rnd() * 0.19,
        abs(dx) > 1.95 ? 0.16 : 0.017,
        0.06 + rnd() * 0.22,
      );
    }
    if (j % 5 === 0) {
      let xx = x - 2.35 * r;
      put(rod, basalt, xx, 0.43, -j, 0.112, 0.96, 0.112);
      put(orb, sun, xx, 1, -j, 0.129, 0.244, 0.129);
      glow(world, xx, 1, -j, 1.38, 0xff4a0a);
    }
  }
  let bx = bend(bridgeStart);
  put(cube, wood, bx, -0.14, -78.5, 4.14, 0.26, 0.96);
  for (let i = 0; i < 60; i++) {
    let z = -bridgeStart + 0.35 - i / 3;
    put(
      cube,
      [wood, 0x8e5633, 0x754126, 0x90502a][i % 4],
      bx,
      sag(-z) - 0.09,
      z,
      4.15 + rnd() * 0.2,
      0.17,
      0.334,
    ).rotation.x = (sag(-z + 0.08) - sag(-z - 0.08)) / 0.16;
    for (let s of [-1, 1])
      put(rod, basalt, bx + s * 1.55, sag(-z) + 0.001, z, 0.044, 0.023, 0.044);
  }
  for (let s of [-1, 1]) {
    let x = bx + s * 1.89;
    const cable = (t) =>
      1.12 + sag(t) + 1.66 * (1 + cos(((t - 58.5) * pi) / 10)) * 0.5;
    for (let i = 0; i <= 20; i++) {
      let z = -58.5 - i,
        h = sag(-z),
        high = cable(-z);
      if (i % 2 === 0) {
        put(rod, wood, x, h + 0.29, z, 0.104, 1.5, 0.104);
        put(rod, rope, x, h + 0.96, z, 0.12, 0.09, 0.12);
      }
      if (i === 0 || i === 20) {
        put(rod, wood, x, 1.25, z, 0.15, 3.43, 0.15);
        put(orb, sun, x, 3.19, z, 0.17, 0.32, 0.17);
        glow(world, x, 3.19, z, 2.2, 0xff8022);
      } else line(world, V(x, h - 0.18, z), V(x, high, z), 0.026, rope);
      if (i < 20) {
        line(world, V(x, high, z), V(x, cable(1 - z), z - 1), 0.075, 0x43242a);
        for (let h1 of [-0.22, 0.54, 0.96])
          line(
            world,
            V(x, h + h1, z),
            V(x, sag(1 - z) + h1, z - 1),
            h1 < 0 ? 0.097 : 0.047,
            h1 < 0 ? wood : rope,
          );
      }
    }
  }
}
function landscape(menu = false) {
  dispose(world);
  dispose(actors);
  foes = [];
  tokens = [];
  flames = [];
  falls = [];
  river = level !== LAST && level % 4 !== 0;
  seed = level * 7841;
  stage = level === LAST ? 4 : Math.floor((level - 1) / 3) % 5;
  dist = menu ? 25 : 111 + (level % 7) * 3;
  center.set(0, 0, -dist);
  let [name, top, low, grass, tree, leaf] = regions[stage];
  $("region").textContent = name.toUpperCase();
  sky.material.uniforms.top.value.set(top);
  sky.material.uniforms.low.value.set(low);
  scene.fog = new T.FogExp2(low, 0.027);
  const put = (...a) => obj(world, ...a);
  if (menu) put(cube, grass, 0, -0.28, -30, 180, 0.49, 180);
  else {
    gorge(put, grass);
    settlement(put);
  }
  function treeAt(x, z, h) {
    put(rod, 0x39222a, x, h * 0.34, z, h * 0.043, h * 0.74, h * 0.043);
    for (let j = 0; j < 5; j++) {
      let dx = (rnd() - 0.5) * h * 0.48,
        dz = (rnd() - 0.5) * h * 0.45;
      if (stage === 2 || stage === 1) {
        put(
          spire,
          j > 2 ? leaf : tree,
          x,
          h * (0.47 + j * 0.115),
          z,
          h * (0.29 - j * 0.04),
          h * 0.46,
          h * (0.29 - j * 0.04),
        );
        continue;
      }
      line(
        world,
        V(x, h * 0.35, z),
        V(x + dx, h * 0.75, z + dz),
        0.084,
        0x39222a,
      );
      put(
        orb,
        j === 4 ? leaf : tree,
        x + dx,
        h * (0.69 + j * 0.048),
        z + dz,
        h * 0.25,
        h * 0.224,
        h * 0.258,
      ).rotation.y = rnd() * 3;
    }
  }
  for (let j = 0; j < 95; j++) {
    let x = (rnd() - 0.5) * 135,
      z = (rnd() - 0.73) * 125;
    if (abs(x) < 20 && z > -dist - 16) continue;
    put(orb, stone, x, -3, z, 5 + rnd() * 7, rnd() * 21 + 7, 9).rotation.z =
      rnd() - 0.5;
  }
  for (let s of [-1, 1]) {
    for (let j = 0; j < 58; j++) {
      let z = 9 - rnd() * (dist + 31),
        x = s * (10 + rnd() * 19);
      if (!menu && z < -31 && z > -dist + 9) continue;
      if (!menu && z > -34 && abs(x) < 16) continue;
      treeAt(x, z, 3 + rnd() * 10);
      put(orb, grass, x, 0.12, z, 3, 1 + rnd() * 2, 3);
    }
    for (let j = 0; j < 16; j++) {
      let x = s * (j ? rnd() * 19 : 1.4),
        h = j ? 5 + rnd() * 11 : 19,
        z = -dist - 24 - rnd() * 9;
      put(rod, stone, x, h * 0.5, z, 1.7, h, 1.7);
      put(rod, trim, x, h, z, 1.95, 0.7, 1.95);
      put(spire, dark, x, h + 2.6, z, 1.95, 5, 1.95);
      for (let i = 0; i < 3; i++)
        put(cube, sun, x, h - 1 - i * 1.3, z + 1.7, 0.28, 0.68, 0.12);
    }
    for (let j = 0; j < 18; j++) {
      let z = -dist + sin(j * 0.38) * 9,
        x = cos(j * 0.38) * 9;
      if (abs(x) < 3 || s < 0) continue;
      let h = 1 + rnd() * 5;
      put(cube, stone, x, h / 2, z, 1, h, 1);
      put(cube, trim, x, h, z, 1.24, 0.27, 1.24);
      put(spire, gold, x, h + 0.68, z, 0.55, 1.2, 0.55);
    }
    for (let j = -4; j < dist + 11; j++) {
      if (!menu && j >= 34 && j < dist - 11) continue;
      let x = s * path(j);
      put(
        cube,
        stage === 2 ? 0x888998 : 0x98715a,
        x,
        -0.088,
        -j,
        3.9,
        0.18,
        1.64,
      ).rotation.y = -s * (path(j + 0.5) - path(j - 0.5));
      for (let k = 0; k < 9; k++) {
        let f = rnd(),
          dx = x + s * (1.7 + f * 6.8),
          z = -j + rnd();
        put(
          orb,
          rnd() < 0.5 ? trim : stone,
          x + s * rnd() * 1.89,
          0.003,
          z,
          0.16 * rnd(),
          0.018,
          0.11,
        );
        if (Math.hypot(dx, z + dist) < 8) continue;
        put(orb, grass, dx, -0.08, z, 0.41, 0.16 + rnd() * 0.3, 0.4);
        for (let l = 0; l < 4; l++)
          put(
            spire,
            l === 3 ? leaf : grass,
            dx + rnd() * 0.4,
            0.14,
            z + rnd() * 0.5,
            0.067,
            0.19 + rnd() * 0.45,
            0.055,
          ).rotation.z = rnd() - 0.5;
      }
    }
    for (let j of [3, dist - 9, dist + 8]) {
      let x = s * 2.36;
      put(rod, dark, x, 1, -j, 0.13, 2, 0.13);
      put(rod, gold, x, 1.85, -j, 0.22, 0.22, 0.22);
      put(orb, sun, x, 2.27, -j, 0.163, 0.39, 0.16);
      glow(world, x, 2.26, -j, 2.4, 0xff7622);
      put(cube, 0x871f26, x + s * 0.48, 1.2, -j, 0.76, 1.1, 0.04);
      put(
        cube,
        gold,
        x + s * 0.48,
        1.22,
        -j + 0.025,
        0.23,
        0.23,
        0.03,
      ).rotation.z = 0.785;
    }
    if (!menu) {
      let x = s * path(20),
        z = -20,
        o = group(actors, x, 1, z),
        color = s === -1 ? 0x67ffa8 : 0xffc743;
      obj(o, orb, lit(color), 0, 0, 0, 0.25, 0.54, 0.25);
      glow(o, 0, 0, 0, 2, color);
      tokens.push(o);
    }
  }
  put(
    rod,
    stage === 2 ? 0x8994a7 : 0x866250,
    0,
    -0.051,
    -dist,
    8.6,
    0.139,
    8.6,
  );
  for (let j = 0; j < 96; j++) {
    let a = (j * pi) / 48;
    put(
      cube,
      trim,
      7.4 * sin(a),
      0.024,
      -dist + 7.4 * cos(a),
      0.42,
      0.01,
      0.13,
    ).rotation.y = a;
  }
  for (let s of [-1, 1]) {
    put(cube, stone, s * 2, 2.7, -dist - 9, 1, 5.4, 1);
    put(cube, gold, s * 2, 4.6, -dist - 9, 1.15, 0.24, 1.15);
  }
  put(cube, stone, 0, 5.4, -dist - 9, 5.6, 0.7, 1.32);
  put(cube, gold, 0, 5.4, -dist - 8.3, 0.68, 0.68, 0.15).rotation.z = 0.785;
  if (menu) {
    put(rod, stone, 0, -0.12, 0, 3.7, 0.27, 3.7);
    for (let s of [-1, 1]) {
      put(rod, stone, s * 3, 3, -1, 0.48, 6, 0.48);
      put(rod, gold, s * 3, 1.1, -1, 0.52, 0.22, 0.52);
    }
  }
  batch(world);
  if (level === LAST && !menu) jail();
}
function jail() {
  prison = group(actors, 0, 0, -dist - 8);
  bars = group(prison);
  for (let i = -5; i <= 5; i++)
    obj(bars, rod, dark, i * 0.295, 1.9, 0.6, 0.043, 3.8, 0.043);
  princess = group(prison);
  obj(princess, spire, 0x53bddd, 0, 0.63, 0, 0.49, 1.29, 0.49);
  obj(princess, round, 0xf2bc91, 0, 1.42, 0, 0.224, 0.275, 0.21);
  obj(princess, round, 0x351e28, 0, 1.48, -0.09, 0.257, 0.33, 0.237);
  obj(princess, rod, gold, 0, 1.708, 0, 0.18, 0.11, 0.18);
  for (let s of [-1, 1]) {
    obj(princess, round, dark, 0.08 * s, 1.44, 0.194, 0.024);
    line(
      princess,
      V(0.15 * s, 1.17, 0),
      V(0.26 * s, 0.81, 0.14),
      0.073,
      0xffeace,
    );
  }
  glow(princess, 0, 1, -0.48, 4, 0x6cffff);
}
let phase = "title",
  armed = false,
  timer = 0,
  ultimate = 0,
  strike = 0,
  swing = 0,
  foes = [],
  clock = 0,
  shake = 0,
  fx = [],
  combo = 0,
  hitTime = 0,
  attackLen = 1,
  evade = 0,
  cool = 0,
  step = 0,
  inv = 0,
  notice = 0,
  yaw = 0,
  pitch = 0.37,
  zoom = 5,
  held = false,
  paused = false,
  autoTick = 0,
  weak = 0,
  wave = 0;
const arcGeo = new T.RingGeometry(0.91, 1, 56, 1, 0, 4),
  circle = new T.RingGeometry(0.96, 1, 64),
  warning = new T.MeshBasicMaterial({
    color: 0xff2419,
    transparent: true,
    opacity: 0.56,
    side: T.DoubleSide,
    depthWrite: false,
  }),
  ice = lit(0x8bfaff);
function spawn(kind, x, z, i = 0) {
  let dragon = kind === "Ashwing",
    boss = kind === "Red King",
    g = group(actors, x, 0, z),
    body = group(g),
    limbs = [],
    wings = [],
    size = boss ? 4.7 : dragon ? 1.55 : 1,
    armor = boss ? 0x411322 : 0x33263b,
    red = 0x991f21;
  body.scale.setScalar(size);
  shadow(g, 3 * size);
  if (dragon) {
    obj(body, round, red, 0, 1, 0, 0.54, 0.48, 1.05);
    for (let j = 0; j < 11; j++) {
      let r = 0.36 - j * 0.026;
      obj(
        body,
        orb,
        armor,
        0.36 * sin(j * 0.55),
        1 - j * 0.04,
        -0.75 - j * 0.22,
        r,
        r,
        0.45,
      );
      obj(
        body,
        spire,
        red,
        0.36 * sin(j * 0.55),
        1.28 - j * 0.054,
        -0.75 - j * 0.22,
        0.1,
        0.32,
        0.11,
      );
    }
    line(body, V(0, 1, 0.42), V(0, 1.63, 1.32), 0.31, red);
    obj(body, orb, red, 0, 1.64, 1.38, 0.41, 0.34, 0.49);
    obj(body, orb, armor, 0, 1.54, 1.82, 0.32, 0.22, 0.4);
    obj(body, cube, fire, 0, 1.47, 1.96, 0.47, 0.039, 0.35);
    glow(body, 0, 1.47, 2.18, 0.92, 0xff3311);
    for (let s of [-1, 1]) {
      let w = group(body, s * 0.32, 1.24, 0);
      wings.push(w);
      w.scale.x = s;
      let pts = [
        V(0, 0, 0.45),
        V(1.12, 0.66, 0.34),
        V(2.62, 0.45, -0.55),
        V(2, -0.12, -0.76),
        V(1.82, 0.05, -1.25),
        V(1.2, -0.22, -1.16),
        V(0.85, -0.18, -1.62),
        V(0, 0, -0.66),
      ];
      for (let k = 2; k < pts.length; k++) {
        let geo = new T.BufferGeometry().setFromPoints([
          pts[0],
          pts[k - 1],
          pts[k],
        ]);
        geo.userData.wing = true;
        geo.computeVertexNormals();
        let o = obj(w, geo, 0xb0222c, 0, 0, 0, 1);
        o.material.side = T.DoubleSide;
        line(w, pts[1], pts[k], 0.036, armor);
      }
      line(w, pts[0], pts[1], 0.08, armor);
      obj(body, orb, sun, s * 0.255, 1.72, 1.69, 0.08, 0.054, 0.09);
      line(
        body,
        V(s * 0.23, 1.8, 1.28),
        V(s * 0.42, 2.17, 0.81),
        0.105,
        gold,
        spire,
      );
      for (let j of [-1, 1])
        line(
          body,
          V(s * 0.32, 0.94, j * 0.46),
          V(s * 0.51, 0.35, j * 0.6),
          0.14,
          armor,
        );
      for (let j = 0; j < 4; j++)
        obj(
          body,
          spire,
          0xffdda2,
          s * 0.215,
          1.43,
          1.8 + j * 0.09,
          0.036,
          0.16,
          0.036,
        ).rotation.z = pi;
    }
  } else {
    obj(body, round, armor, 0, 1.16, 0, 0.391, 0.475, 0.246);
    obj(body, spire, red, 0, 0.94, -0.2, 0.455, 1.49, 0.19).rotation.x = 0.23;
    obj(body, rod, trim, 0, 0.89, 0, 0.298, 0.11, 0.248);
    obj(body, orb, boss ? ice : fire, 0, 1.27, 0.24, 0.093, 0.166, 0.057);
    obj(body, round, dark, 0, 1.67, 0, 0.234, 0.27, 0.225);
    obj(body, spire, armor, 0, 1.875, 0, 0.258, 0.29, 0.26);
    for (let s of [-1, 1]) {
      obj(
        body,
        cube,
        fire,
        0.092 * s,
        1.68,
        0.205,
        0.16,
        0.04,
        0.055,
      ).rotation.z = s * 0.23;
      line(
        body,
        V(s * 0.136, 1.78, 0),
        V(s * 0.34, boss ? 2.28 : 2.054, -0.09),
        0.105,
        boss ? gold : red,
        spire,
      );
      let l = group(body, s * 0.156, 0.865, 0);
      limbs.push(l);
      obj(l, rod, dark, 0, -0.395, 0, 0.112, 0.78, 0.124);
      obj(l, cube, armor, 0, -0.75, 0.054, 0.246, 0.204, 0.345);
      let arm = group(body, s * 0.401, 1.385, 0);
      limbs.push(arm);
      obj(arm, orb, red, 0, 0, 0, 0.238, 0.237, 0.251);
      obj(arm, rod, armor, 0, -0.28, 0, 0.116, 0.623, 0.112);
      obj(arm, orb, dark, 0, -0.574, 0.03, 0.136);
      if (s === 1 && !boss) {
        obj(arm, rod, red, 0, -0.42, 0.19, 0.435, 0.11, 0.435).rotation.x =
          pi / 2;
        obj(arm, orb, gold, 0, -0.42, 0.27, 0.135);
      } else {
        obj(arm, cube, 0x918592, 0, -0.56, 0.61, 0.1, 0.048, 1.22);
        obj(arm, cube, gold, 0, -0.56, 0.22, 0.34, 0.094, 0.075);
        obj(arm, cube, fire, 0, -0.56, 0.72, 0.04, 0.055, 1);
      }
    }
    if (boss) {
      for (let j = 0; j < 40; j++) {
        let a = j * 2.4,
          o = obj(
            body,
            spire,
            j % 3 ? fire : sun,
            0.55 * sin(a),
            0.47 + rnd() * 1.45,
            -0.34 + 0.18 * cos(a),
            0.12,
            0.7,
            0.12,
          );
        flames.push(o);
      }
      for (let i = 0; i < 32; i++) {
        let a = i * 2.4,
          o = glow(
            body,
            0.61 * sin(a),
            0.25 + rnd() * 1.85,
            -0.23 + 0.29 * cos(a),
            0.38,
            i % 3 ? 0xff3908 : 0xff9815,
          );
        flames.push(o);
      }
      glow(body, 0, 1.3, -0.55, 4, 0xff2100);
      glow(body, 0, 1.27, 0.35, 0.6, 0x45deff);
    }
  }
  let maxHP = boss
      ? 550
      : dragon
        ? 196 * (1 + min(0.78, (level - 1) / 640))
        : 102 + Math.floor(min(62, (level - 1) * 0.11)),
    radius = boss ? 5.8 : dragon ? 4 : 2.02;
  let ring = obj(actors, circle, warning, x, 0.065, z, radius);
  ring.rotation.x = -pi / 2;
  ring.visible = false;
  let e = {
    kind,
    g,
    body,
    limbs,
    wings,
    boss,
    dragon,
    ring,
    radius,
    hp: maxHP,
    maxHP,
    wait: 0.9 + i * 0.54,
    wind: 0,
    age: i,
    flash: 0,
  };
  foes.push(e);
  return e;
}
function effect(p, type, color, r = 1, d = 0.4) {
  let geo =
      type === "arc"
        ? arcGeo
        : type === "wave"
          ? circle
          : type === "spark"
            ? spire
            : rod,
    m = new T.MeshBasicMaterial({
      color,
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
    o = obj(scene, geo, m, ...p.toArray(), 1),
    v = V();
  if (type === "spark") {
    v.set(rand() - 0.5, rand() * 0.85, rand() - 0.5).multiplyScalar(7);
    o.quaternion.setFromUnitVectors(Y, v.clone().normalize());
  }
  if (type === "arc") o.rotation.set(-pi / 2, rand() - 0.5, rand() * 6);
  if (type === "wave") o.rotation.x = -pi / 2;
  fx.push({ o, v, type, r, d, t: 0 });
}
function burst(p, c, n = 12) {
  for (let i = 0; i < n; i++) effect(p, "spark", c, 1, 0.23 + rand() * 0.45);
}
const dust = new T.BufferGeometry(),
  dustPos = new T.BufferAttribute(
    new Float32Array(1200).map(() => rand()),
    3,
  );
dust.setAttribute("position", dustPos);
let motes = new T.Points(
  dust,
  new T.PointsMaterial({
    color: 0xffdf81,
    map: soft,
    transparent: true,
    blending: T.AdditiveBlending,
    size: 0.14,
    depthWrite: false,
  }),
);
scene.add(motes);
for (let i = 0; i < 400; i++)
  dustPos.setXYZ(i, rand() * 24 - 12, rand() * 8, rand() * 52 - 39);
function effects(dt) {
  motes.position.z = P.z;
  motes.position.y = 0.6 * sin(clock);
  motes.position.x = sin(clock * 0.4);
  for (let f of flames) f.scale.y = 0.35 + abs(sin(clock * 6 + f.id)) * 0.92;
  for (let i = fx.length - 1; i >= 0; i--) {
    let { o, v, type, r, d } = fx[i],
      t = (fx[i].t += dt) / d;
    if (t >= 1) {
      scene.remove(o);
      o.material.dispose();
      fx.splice(i, 1);
      continue;
    }
    o.material.opacity = 1 - t;
    if (type === "spark") {
      o.position.addScaledVector(v, dt);
      v.y -= dt * 9;
      o.scale.set(0.036, 0.32 * (1 - t), 0.034);
    } else if (type === "beam") o.scale.set(0.22 * (1 - t), 16, 0.22 * (1 - t));
    else {
      o.scale.setScalar(r * (0.35 + 0.65 * t));
      if (type === "arc") o.rotation.z += dt * 9;
    }
  }
}
const keys = {},
  joy = V(),
  dash = V();
function clearKeys() {
  held = false;
  for (let k in keys) keys[k] = false;
  joy.set(0, 0, 0);
  $("stick").firstChild.style.transform = "";
}
function message(s, d = 2) {
  $("hint").textContent = s;
  notice = d;
}
function setPhase(p) {
  phase = p;
  timer = 0;
}
function enter() {
  clearKeys();
  landscape();
  P.set(0, 0, 0);
  root.rotation.y = pi;
  armed = false;
  strike = ultimate = evade = cool = weak = inv = combo = wave = 0;

  pitch = 0.37;
  yaw = 0;
  zoom = 5;
  paused = false;
  $("end").hidden = $("title").hidden = true;
  $("hud").hidden = false;
  setPhase("trail");
  animate("Running");
  save();
  const count =
    5 +
    (level % 4 === 0 || level % 4 === 3 ? 1 : 0) +
    (level >= 80 ? 1 : 0) +
    (level >= 450 ? 1 : 0);
  const front = Math.ceil(count / 2);
  for (let i = 0; i < count; i++) {
    let rear = i >= front,
      row = rear ? count - front : front;
    const e = spawn(
      "Crimson Guard",
      ((rear ? i - front : i) - (row - 1) / 2) * 1.92,
      -dist + (rear ? -2.4 : 1.45),
      i,
    );
    e.hold = rear ? 1.35 : 0;
    e.bar = group(e.g, 0, 2.34, 0);
    obj(e.bar, cube, dark, 0, 0, 0, 1.05, 0.084, 0.01);
    e.health = obj(e.bar, cube, fire, 0, 0, 0.01, 1, 0.055, 0.015);
    e.bar.visible = false;
  }
  message(
    level === 1
      ? "Green restores health. Gold charges your ultimate."
      : level === LAST
        ? "When the king strikes, watch the heart."
        : "Choose a trail · Green heals / Gold empowers",
    4,
  );
}
function finish(win) {
  clearKeys();
  setPhase(win ? "won" : "lost");
  $("hud").hidden = true;
  $("end").hidden = false;
  $("result").textContent = win ? "Together at last" : "Fallen in battle";
  let boss = wave === 2;
  if (!win) {
    if (boss) level = max(1, level - 9);
    hp = 100;
    charge = 0;
    save();
  } else {
    try {
      localStorage.removeItem(saveKey);
    } catch {}
  }
  $("reason").textContent = win
    ? "The prison is open. Your sister is safe, and the Red King has fallen."
    : boss
      ? "The Red King drove you back nine sites. Watch for a flash of blue as his blow misses."
      : "Dodge just before the red circle closes. Hold Attack to chain strikes.";
  $("retry").textContent = win ? "PLAY AGAIN" : "RETRY · " + level;
}
function pause() {
  if (["title", "won", "lost"].includes(phase)) return;
  paused = !paused;
  clearKeys();
  $("end").hidden = !paused;
  if (paused) {
    $("result").textContent = "Paused";
    $("reason").textContent =
      "Site " +
      level +
      " / " +
      LAST +
      " · Progress saves at each trail entrance.";
    $("retry").textContent = "RESUME";
  }
}
$("retry").onclick = () => {
  if (paused) return pause();
  if (phase === "won") {
    level = 1;
    hp = 100;
    charge = 0;
  }
  enter();
};
$("start").onclick = () => {
  audioInit();
  let s = read();
  if (s) {
    level = s.level;
    hp = s.hp;
    charge = s.charge;
  }
  enter();
};
function input() {
  let x =
      (keys.KeyD || keys.ArrowRight ? 1 : 0) -
      (keys.KeyA || keys.ArrowLeft ? 1 : 0) +
      joy.x,
    z =
      (keys.KeyS || keys.ArrowDown ? 1 : 0) -
      (keys.KeyW || keys.ArrowUp ? 1 : 0) +
      joy.z;
  return V(x, 0, z).clampLength(0, 1).applyAxisAngle(Y, yaw);
}
function dodge() {
  if (paused || phase !== "fight" || cool > 0 || ultimate > 0) return;
  dash.copy(input());
  if (!dash.lengthSq()) dash.copy(V(1, 0, 0).applyAxisAngle(Y, yaw));
  dash.normalize();
  evade = 0.48;
  cool = 1.05;
  strike = 0;
  play(3, 0.85, 0.44, 0.46, 1.3);
}
function unleash() {
  if (phase !== "fight" || paused || ultimate > 0) return;
  if (charge < 100) return message("Land more hits to charge the ultimate.", 1);
  charge = strike = autoTick = 0;
  ultimate = 4.5;
  animate("Skill_03", 1.09, true);
  play(1, 1, 2.18, 0.55, 0.83);
  message("CELESTIAL TEMPEST", 1.6);
}
onkeydown = (e) => {
  keys[e.code] = true;
  if (e.repeat) return;
  if (e.code === "KeyK") unleash();
  if (e.code === "Space") {
    e.preventDefault();
    dodge();
  }
  if (e.code === "KeyP" || e.code === "Escape") pause();
  if (e.code === "KeyJ") attack();
};
onkeyup = (e) => (keys[e.code] = false);
onblur = () => {
  clearKeys();
  if (!paused && phase === "fight") pause();
};
for (let [id, fn] of [
  [
    "attack",
    () => {
      held = true;
      attack();
    },
  ],
  ["ult", unleash],
  ["dodge", dodge],
]) {
  let el = $(id);
  el.onpointerdown = (e) => {
    el.setPointerCapture(e.pointerId);
    fn();
  };
  if (id === "attack") el.onlostpointercapture = () => (held = false);
}
let stick = $("stick");
stick.onpointerdown = (e) => {
  stick.setPointerCapture(e.pointerId);
  stick.onpointermove(e);
};
stick.onpointermove = (e) => {
  if (!stick.hasPointerCapture(e.pointerId)) return;
  let r = stick.getBoundingClientRect();
  joy
    .set((e.clientX - r.left - 52) / 38, 0, (e.clientY - r.top - 52) / 38)
    .clampLength(0, 1);
  stick.firstChild.style.transform =
    "translate(" + joy.x * 33 + "px," + joy.z * 33 + "px)";
};
stick.onlostpointercapture = () => {
  joy.set(0, 0, 0);
  stick.firstChild.style.transform = "";
};
canvas.onpointerdown = (e) => canvas.setPointerCapture(e.pointerId);
canvas.onpointermove = (e) => {
  if (canvas.hasPointerCapture(e.pointerId)) {
    cameraLock = 3;
    yaw -= e.movementX * 0.007;
    pitch = clamp(pitch + e.movementY * 0.006, 0.03, 1.1);
  }
};
canvas.onwheel = (e) => (zoom = clamp(zoom + e.deltaY * 0.004, 2, 9));
const near = () =>
    foes
      .slice()
      .sort(
        (a, b) => P.distanceTo(a.g.position) - P.distanceTo(b.g.position),
      )[0],
  face = (e) => {
    if (e)
      root.rotation.y = Math.atan2(e.g.position.x - P.x, e.g.position.z - P.z);
  };
let marks = [],
  cameraLock = 0;
function attack() {
  if (
    paused ||
    phase !== "fight" ||
    strike > 0 ||
    ultimate > 0 ||
    evade > 0 ||
    !foes.length
  )
    return;
  let chain = ++combo % 2 === 0;
  strike = attackLen = chain ? 1.57 : 1.02;
  marks = chain ? [0.2, 0.46, 0.75] : [0.36, 0.68];
  swing = 0;
  animate(
    chain ? "Triple_Combo_Attack" : "Attack",
    (chain ? 4.333 : 2.8) / attackLen,
    true,
  );
  face(near());
  play(1, 0.8, [0.0, 1.12, 2.21, 3.26][combo % 4], 0.54, 0.92 + rand() * 0.15);
}
function impact(special) {
  let at = P.clone().add(V(0, 1, 0)),
    c = special ? 0x64fdff : 0xffb742;
  effect(at, "arc", c, special ? 4.7 : 2.48, 0.35);
  effect(at, "arc", 0xfffaca, special ? 3 : 1.96, 0.23);
  if (special) {
    for (let i = 0; i < 5; i++) {
      let a = clock * 4 + i * 1.257;
      effect(
        P.clone().add(V(3.2 * sin(a), 1, 3.2 * cos(a))),
        "beam",
        i % 2 ? 0x68baff : 0xffdf72,
        1,
        0.39,
      );
    }
  }
  if (special)
    effect(P.clone().addScaledVector(Y, 0.12), "wave", 0x65fcff, 8, 0.66);
  let hit = false;
  let remaining = special ? Infinity : 3;
  const forward = V(0, 0, 1).applyQuaternion(rot(root));
  for (let e of foes
    .slice()
    .sort(
      (a, b) =>
        P.distanceToSquared(a.g.position) - P.distanceToSquared(b.g.position),
    )) {
    if (!remaining) break;
    let p = e.g.position,
      reach = e.boss ? 4.35 : e.dragon ? 3.6 : 2.75;
    if (
      !special &&
      (P.distanceTo(p) > reach ||
        p.clone().sub(P).normalize().dot(forward) < -0.12)
    )
      continue;
    remaining--;
    let damage = e.boss
      ? weak > 0
        ? special
          ? 24
          : 16
        : 1
      : special
        ? 21
        : 22;
    e.hp -= damage;
    if (e.bar) {
      let ratio = max(0, e.hp / e.maxHP);
      e.health.scale.x = ratio;
      e.health.position.x = (ratio - 1) / 2;
      e.bar.visible = true;
    }
    e.flash = 0.13;
    hit = true;
    let where = p
      .clone()
      .addScaledVector(Y, e.boss ? 5.87 : e.dragon ? 1.8 : 1.1);
    if (special) effect(where, "beam", c, 1, 0.36);
    burst(where, c, special ? 20 : 8);
    if (e.hp <= 0) {
      if (e.boss) flames = [];
      burst(where, 0xff3518, 26);
      e.ring.visible = false;
      actors.remove(e.g, e.ring);
      dispose(e.g);
      foes.splice(foes.indexOf(e), 1);
    }
  }
  if (hit) {
    if (!special) charge = min(100, charge + 11);
    shake = special ? 0.115 : 0.055;
    play(2, 0.68, 0.34, 0.81, special ? 0.7 : 1 + rand() * 0.3);
  }
}
function dragonFire(e, dt, d) {
  let { body, g, ring } = e;
  if (!e.jet) {
    e.jet = group(g);
    e.jet.visible = false;
    for (let i = 0; i < 34; i++) {
      let o = group(e.jet);
      glow(o, 0, 0, 0, 4.7, i % 3 ? 0xff4610 : 0xffcb42);
      if (i % 2 === 0)
        obj(o, spire, i % 4 ? fire : sun, 0, 0, 0, 0.48, 1.7, 0.4).rotation.z =
          0.25 * sin(i);
    }
    e.breath = 0;
  }
  if (e.wind > 0) {
    e.wind = max(0, e.wind - dt);
    ring.scale.setScalar(0.86 + e.wind * 1.45);
    if (!e.wind) {
      ring.visible = false;
      e.breath = 1.5;
      e.jet.visible = true;
      e.hasBurned = false;
      play(4, 0.97, 0, 0, 0.96 + rand() * 0.06);
    }
  } else if (e.breath > 0) {
    e.breath = max(0, e.breath - dt);
    let mouth = g.worldToLocal(body.localToWorld(V(0, 1.47, 2.14))),
      elapsed = 1.5 - e.breath;
    let u = clamp(elapsed / 0.32, 0, 1),
      end = g.worldToLocal(e.aim.clone());
    e.jet.children.forEach((o, i) => {
      let k = (i / 34 + elapsed * 1.68) % 1,
        a = i * 2.4 + clock * 11,
        w = (0.056 + k * 0.49) * sin(i * 4);
      o.position.copy(mouth).lerp(end, k * u);
      o.position.x += w * cos(a);
      o.position.z += w * sin(a);
      o.scale.setScalar(
        (0.14 + k * 0.34) * min(1, e.breath * 5) * (0.92 + 0.2 * sin(a)),
      );
    });
    if (elapsed > 0.3 && !e.hasBurned && P.distanceTo(e.aim) < 1.38) {
      e.hasBurned = true;
      if (evade <= 0 && inv <= 0 && ultimate <= 0) {
        hp = max(0, hp - 21);
        shake = 0.18;
        inv = 0.6;
        burst(P.clone().addScaledVector(Y, 1), 0xff6523, 18);
        if (hp <= 0) return finish(false);
      }
    }
    if (e.breath === 0) {
      e.jet.visible = false;
      e.wait = 1.15;
    }
  } else if (e.wait <= 0 && d < 6.8) {
    e.wind = e.delay = 1.05;
    e.aim = P.clone();
    e.aim.y = 0.06;
    ring.position.copy(e.aim);
    ring.scale.setScalar(2.4);
    ring.visible = true;
  }
}

function enemyTick(e, dt) {
  let { g, body, limbs, wings, boss, dragon, ring } = e,
    d = P.distanceTo(g.position),
    stop = boss ? 3.38 : dragon ? 3.52 : 1.48;
  if (e.bar) {
    e.bar.quaternion.copy(rot(g).invert().multiply(cam.quaternion));
    e.hold -= dt;
    if (e.hold > 0) {
      g.lookAt(P.x, 0, P.z);
      return;
    }
  }
  e.age += dt;
  e.flash -= dt;
  e.wait -= dt;
  if (!dragon || (!e.breath && !e.wind)) g.lookAt(P.x, 0, P.z);
  let moving = d > stop && !e.wind && !e.breath;
  if (moving)
    g.position.addScaledVector(
      P.clone().sub(g.position).normalize(),
      min(d - stop, dt * (boss ? 1.5 : dragon ? 2.85 : 2.15)),
    );
  if (!e.breath && !e.wind && d < stop * 0.62)
    g.position.addScaledVector(g.position.clone().sub(P).normalize(), dt * 2);
  if (!boss && !dragon)
    for (let other of foes)
      if (other !== e) {
        let v = g.position.clone().sub(other.g.position);
        if (v.length() < 1.02)
          g.position.addScaledVector(v.normalize(), dt * 1.35);
      }
  body.position.y = dragon
    ? 0.47 + 0.27 * sin(e.age * 3)
    : 0.04 * abs(sin(e.age * 7));
  wings.forEach(
    (w, i) => (w.rotation.z = (i ? 1 : -1) * 0 + sin(e.age * 5) * 0.55),
  );
  limbs.forEach(
    (l, i) =>
      (l.rotation.x =
        i % 2
          ? e.wind
            ? 2.66
            : e.wait > 1.55
              ? 1.46
              : 0.46
          : moving
            ? 0.54 * sin(e.age * 9 + (i * pi) / 2)
            : 0),
  );
  if (boss) {
    if (weak > 0) {
      effect(
        g.position.clone().addScaledVector(Y, 5.87),
        "spark",
        0x67fcff,
        1,
        0.46,
      );
    } else if (rand() < 0.7)
      effect(
        g.position.clone().add(V(rand() * 5 - 2.5, rand() * 7, 1)),
        "spark",
        0xff4312,
        1,
        0.57,
      );
  }
  body.rotation.x = e.flash > 0 ? -0.16 : e.wind ? -0.12 : 0;
  if (dragon) return dragonFire(e, dt, d);
  if (e.wind > 0) {
    e.wind = max(0, e.wind - dt);
    ring.scale.setScalar(e.radius * (0.45 + (0.55 * e.wind) / e.delay));
    if (e.wind === 0) {
      ring.visible = false;
      e.wait = boss ? 2.6 : 1.18 + rand();
      effect(
        g.position.clone().addScaledVector(Y, 0.24),
        "wave",
        0xff3312,
        e.radius,
        0.38,
      );
      if (d < e.radius) {
        if (boss && evade > 0) {
          weak = 4.8;
          charge = 100;
          message("The blue heart is exposed!", 2);
          burst(g.position.clone().addScaledVector(Y, 5.8), 0x44ffff, 32);
        } else if (evade <= 0 && inv <= 0 && ultimate <= 0) {
          hp = max(0, hp - (boss ? 46 : 8 + Math.floor(level / 300)));
          inv = 0.52;
          shake = 0.2;
          play(2, 0.95, 0.36, 0.7, 0.58);
          burst(P.clone().addScaledVector(Y, 1), 0xff4511);
          if (!hp) return finish(false);
        }
      }
    }
  } else if (
    e.wait <= 0 &&
    d < stop + 0.65 &&
    (boss || foes.filter((other) => other.wind > 0).length < 2)
  ) {
    e.wind = e.delay = boss ? 1.23 : 0.74;
    ring.position.copy(g.position);
    ring.position.y = 0.08;
    ring.scale.setScalar(e.radius);
    ring.visible = true;
  }
}
function nextWave() {
  if (wave === 0) {
    wave = 1;
    spawn("Ashwing", 0, -dist - 5);
    message("ASHWING  ·  Evade the fire breath", 2);
  } else if (wave === 1 && level === LAST) {
    wave = 2;
    hp = 100;
    spawn("Red King", 0, -dist - 5);
    message("THE RED KING  ·  His armor burns unbroken", 3);
  } else {
    setPhase("sheath");
    animate("Alert");
    strike = ultimate = 0;
    play(2, 0.47, 0.4, 0.66, 0.82);
    hp = min(100, hp + 28);
    message(
      level === LAST
        ? "The prison is unlocked."
        : "Trail cleared · Pass through the arch",
      3,
    );
  }
}
function update(dt) {
  if (paused || phase === "won" || phase === "lost") return;
  timer += dt;
  clock += dt;
  water.uniforms.time.value = clock;
  for (let drop of falls) {
    if (drop.scale.y > 0.1) {
      drop.position.y -= dt * 9;
      if (drop.position.y < -5) drop.position.y += 10.35;
    } else {
      drop.position.x -= dt * 2.2;
      if (drop.position.x < bend(59) - 10) drop.position.x += 28;
    }
  }
  cameraLock -= dt;
  if (phase === "fight" && cameraLock <= 0 && foes.length) {
    let v = near().g.position.clone().sub(P),
      a = Math.atan2(-v.x, -v.z) - yaw;
    yaw += Math.atan2(sin(a), cos(a)) * dt * 2.7;
  } else if (phase === "sheath" || (phase === "exit" && timer < 0.6)) {
    yaw += Math.atan2(-sin(yaw), cos(yaw)) * dt * 5;
  }
  notice -= dt;
  if (notice <= 0) $("hint").textContent = "";
  let dir = input(),
    moving = dir.lengthSq() > 0.01;
  if (phase === "trail" || phase === "exit") {
    if (moving) {
      let old = P.clone();
      P.addScaledVector(dir, dt * 5.8);
      root.rotation.y = Math.atan2(dir.x, dir.z);
      if (phase === "trail") {
        P.z = clamp(P.z, -dist - 2, 1);
        let t = -P.z;
        if (t < forkEnd) {
          let w = 2.25 + path(t);
          P.x = clamp(P.x, -w, w);
          for (let token of tokens) {
            if (
              token.visible &&
              Math.hypot(P.x - token.position.x, P.z - token.position.z) < 1.68
            ) {
              token.visible = false;
              if (token === tokens[0]) {
                hp = min(100, hp + 40);
                message("Vitality restored", 1.3);
              } else {
                charge = min(100, charge + 38);
                message("Ultimate +38%", 1.3);
              }
            }
          }
        } else {
          let w = 1.42 + 0.52 * clamp((abs(t - 69) - 10) / 3, 0, 1);
          P.x = bend(t) + clamp(P.x - bend(-old.z), -w, w);
        }
        if (t >= dist - 6) {
          setPhase("draw");
          animate("Alert");
          play(2, 0.64, 0.34, 0.74, 1.37);
          face(near());
        }
      } else {
        P.x = clamp(P.x, -7, 7);
        P.z = clamp(P.z, -dist - 10, -dist + 7);
        if (P.z < -dist - 5) P.x = clamp(P.x, -1.28, 1.28);
        if (
          P.z <= -dist - (level === LAST ? 6.5 : 9.2) &&
          (level !== LAST || timer > 0.84)
        ) {
          if (level === LAST) return finish(true);
          level++;
          enter();
          return;
        }
      }
      P.y = phase === "trail" ? sag(-P.z) : 0;
      let v = P.clone().sub(old);
      if (v.lengthSq() < 0.000001) moving = false;
      if (v.lengthSq() && phase !== "draw")
        root.rotation.y = Math.atan2(v.x, v.z);
    }
    tokens.forEach((t) => (t.rotation.y += dt * 2));
    if (phase === "exit" && level === LAST)
      bars.position.y = min(4, timer * 4.8);
  }
  if (phase === "draw" || phase === "sheath") {
    moving = false;
    if (timer >= 1.1) {
      armed = phase === "draw";
      setPhase(armed ? "fight" : "exit");
    }
  }
  if (phase === "fight") {
    inv -= dt;
    evade -= dt;
    cool -= dt;
    weak -= dt;
    if (held || keys.KeyJ) attack();
    let target = near();
    if (evade > 0) {
      P.addScaledVector(dash, dt * 5);
      moving = true;
    } else if (ultimate > 0) {
      ultimate = max(0, ultimate - dt);
      autoTick -= dt;
      swing = 1 - ultimate / 4.5;
      if (target) face(target);
      if (autoTick <= 0) {
        autoTick = 0.32;
        impact(true);
      }
    } else if (strike > 0) {
      strike = max(0, strike - dt);
      swing = 1 - strike / attackLen;
      if (target) {
        face(target);
        let v = target.g.position.clone().sub(P);
        if (v.length() > (target.boss ? 3.4 : target.dragon ? 3.38 : 1.52))
          P.addScaledVector(v.normalize(), dt * 4.8);
      }
      if (swing >= marks[0]) {
        marks.shift();
        impact(false);
      }
    } else if (moving) {
      P.addScaledVector(dir, dt * 5.2);
      root.rotation.y = Math.atan2(dir.x, dir.z);
    }
    let off = P.clone().sub(center);
    if (off.length() > 7.6) P.copy(center).add(off.setLength(7.6));
    if (!foes.length) {
      if (!ultimate) nextWave();
    } else
      for (let e of foes) {
        enemyTick(e, dt);
        if (phase === "lost") return;
      }
  }
  if (!strike && !ultimate && phase !== "title") {
    animate(moving ? "Running" : "Alert");
    if (moving && (step -= dt) <= 0) {
      step = 0.31;
      play(3, 0.65, 0.49, 0.305, 0.94 + rand() * 0.12);
    }
  }
  pose(dt);
  effects(dt);
  shake = max(0, shake - dt * 0.48);
}
function ui() {
  let e = near();
  $("life").style.width = hp + "%";
  $("hp").textContent = Math.ceil(hp);
  $("charge").style.width = charge + "%";
  $("zone").textContent = "SITE " + level + " / " + LAST;
  $("ult").className = charge >= 100 ? "ready" : "";
  $("ult").innerHTML =
    "ULTIMATE<br>" +
    (ultimate
      ? ultimate.toFixed(1)
      : charge >= 100
        ? "READY"
        : Math.floor(charge) + "%");
  $("dodge").textContent = cool > 0 ? cool.toFixed(1) : "DODGE";
  $("goal").textContent =
    phase === "trail"
      ? -P.z < 34
        ? "Explore the royal village"
        : onBridge(-P.z)
          ? river
            ? "Cross the Silver River"
            : "Cross the Cinder Span"
          : -P.z > dist - 17
            ? "Enter the royal court"
            : "Follow the obsidian cliffs"
      : phase === "exit" || phase === "sheath"
        ? level === LAST
          ? "Reach your sister"
          : "Cross the arch"
        : phase === "draw"
          ? "Draw steel"
          : e
            ? e.kind +
              (wave === 0 ? " × " + foes.length : weak > 0 ? " · EXPOSED" : "")
            : "Victory";
  $("enemy").innerHTML =
    phase === "fight" && e
      ? '<b><i style="width:' +
        (100 * e.hp) / e.maxHP +
        '%"></i></b>' +
        (foes.some((a) => a.wind > 0 && a.wind < 0.43) ? "DODGE NOW" : "")
      : "";
}
function view() {
  let menu = phase === "title",
    boss = wave === 2 && phase === "fight",
    a = yaw + (ultimate ? 0.53 * sin(4.5 - ultimate) : 0),
    r = boss
      ? max(zoom, 16)
      : wave === 1 && phase === "fight"
        ? max(zoom, 7.6)
        : zoom,
    t = P.clone().addScaledVector(
      Y,
      boss ? 4.9 : wave === 1 && phase === "fight" ? 1.68 : 1.14,
    );
  let pan =
    phase === "trail"
      ? T.MathUtils.smoothstep(-P.z, 54, 66) *
        (1 - T.MathUtils.smoothstep(-P.z, 71, 80))
      : 0;
  if (cameraLock <= 0) {
    a += pan * 0.65;
    r += pan * 1.85;
  }
  const opening =
    phase === "trail" ? 1 - T.MathUtils.smoothstep(-P.z, 25, 36) : 0;
  const palace =
    phase === "trail"
      ? T.MathUtils.smoothstep(-P.z, dist - 25, dist - 16) *
        (1 - T.MathUtils.smoothstep(-P.z, dist - 11, dist - 6))
      : 0;
  const sweep = max(opening, palace);
  let elevation = pitch;
  if (cameraLock <= 0) {
    r += opening * 1.32 + palace * 2.8;
    t.y += opening * 0.56 + palace * 1.12;
    elevation = max(0.032, pitch - 0.315 * sweep);
  }

  cam.fov = ultimate ? 51 + 4 * sin(ultimate * 3) : 47;
  cam.updateProjectionMatrix();
  if (menu) {
    let portrait = cam.aspect < 1;
    cam.position.set(0.25, 1.03, portrait ? 4.2 : 2.76);
    cam.lookAt(portrait ? V(0, 0.34, 0) : V(-0.53 * cam.aspect, 0.98, 0));
  } else {
    cam.position
      .copy(t)
      .addScaledVector(
        V(sin(a) * cos(elevation), sin(elevation), cos(a) * cos(elevation)),
        r,
      );
    cam.position.y += shake * (rand() - 0.5);
    cam.lookAt(t);
  }
  sky.position.copy(cam.position);
  renderer.render(scene, cam);
}
new GLTFLoader().parse(bytes(0), "", (g) => {
  setup(g);
  landscape(true);
  root.rotation.y = 0.14;
  pose(0.01);
  view();
  $("start").disabled = false;
  $("start").textContent = read() ? "CONTINUE · " + read().level : "START";
  let last = performance.now();
  function loop(now) {
    let dt = min(0.16, (now - last) * 0.001);
    last = now;
    while (dt > 0) {
      let f = min(dt, 1 / 40);
      update(f);
      dt -= f;
    }
    if (phase !== "title") ui();
    view();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
});
