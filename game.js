import * as THREE from "three";

// ====== 1. المشهد والمصيّر مع Soft Shadows ======
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(
  60,
  window.innerWidth / window.innerHeight,
  0.1,
  900
);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
document.body.appendChild(renderer.domElement);

// ====== 2. سماء وإضاءة محيطية (HDRI-style Sky) ======
function setupSkyAndLighting() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");

  const skyGrad = ctx.createLinearGradient(0, 0, 0, 512);
  skyGrad.addColorStop(0.0, "#0f294a");
  skyGrad.addColorStop(0.38, "#3b7ea1");
  skyGrad.addColorStop(0.68, "#f3a261");
  skyGrad.addColorStop(0.82, "#e07a5f");
  skyGrad.addColorStop(1.0, "#3d405b");
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, 1024, 512);

  const sun = ctx.createRadialGradient(740, 285, 8, 740, 285, 150);
  sun.addColorStop(0, "rgba(255, 252, 230, 1)");
  sun.addColorStop(0.25, "rgba(255, 215, 150, 0.65)");
  sun.addColorStop(1, "rgba(255, 170, 110, 0)");
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, 1024, 512);

  const skyTex = new THREE.CanvasTexture(canvas);
  skyTex.mapping = THREE.EquirectangularReflectionMapping;
  skyTex.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.background = skyTex;
  scene.environment = pmrem.fromEquirectangular(skyTex).texture;
  scene.fog = new THREE.FogExp2("#d69b76", 0.0022);

  scene.add(new THREE.HemisphereLight("#ffedd5", "#1e293b", 0.85));

  const dirLight = new THREE.DirectionalLight("#fff3dc", 2.2);
  dirLight.position.set(45, 70, 30);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 2048;
  dirLight.shadow.mapSize.height = 2048;
  dirLight.shadow.camera.near = 1;
  dirLight.shadow.camera.far = 220;
  const bound = 70;
  dirLight.shadow.camera.left = -bound;
  dirLight.shadow.camera.right = bound;
  dirLight.shadow.camera.top = bound;
  dirLight.shadow.camera.bottom = -bound;
  dirLight.shadow.radius = 4;
  dirLight.shadow.bias = -0.0005;
  scene.add(dirLight);

  return dirLight;
}
const sunLight = setupSkyAndLighting();

// ====== 3. خامات الأسفلت PBR (Texture + Normal + Roughness) ======
function createRoadTextures(repeatX = 1, repeatY = 60) {
  const size = 512;
  const colorC = document.createElement("canvas");
  const normC = document.createElement("canvas");
  const roughC = document.createElement("canvas");
  colorC.width = normC.width = roughC.width = size;
  colorC.height = normC.height = roughC.height = size;

  const cCtx = colorC.getContext("2d");
  const nCtx = normC.getContext("2d");
  const rCtx = roughC.getContext("2d");

  cCtx.fillStyle = "#272b33";
  cCtx.fillRect(0, 0, size, size);
  nCtx.fillStyle = "rgb(128,128,255)";
  nCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = "rgb(205,205,205)";
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 16000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const g = 28 + Math.floor(Math.random() * 44);
    cCtx.fillStyle = `rgb(${g},${g},${g + 4})`;
    cCtx.fillRect(x, y, 2, 2);

    const nx = 110 + Math.floor(Math.random() * 36);
    const ny = 110 + Math.floor(Math.random() * 36);
    nCtx.fillStyle = `rgb(${nx},${ny},245)`;
    nCtx.fillRect(x, y, 2, 2);

    const r = 145 + Math.floor(Math.random() * 95);
    rCtx.fillStyle = `rgb(${r},${r},${r})`;
    rCtx.fillRect(x, y, 3, 3);
  }

  cCtx.fillStyle = "#f1f5f9";
  cCtx.fillRect(14, 0, 10, size);
  cCtx.fillRect(size - 24, 0, 10, size);

  cCtx.fillStyle = "#facc15";
  rCtx.fillStyle = "rgb(95,95,95)";
  for (let y = 0; y < size; y += 128) {
    cCtx.fillRect(size / 2 - 4, y + 18, 8, 60);
    rCtx.fillRect(size / 2 - 4, y + 18, 8, 60);
  }

  const map = new THREE.CanvasTexture(colorC);
  const normalMap = new THREE.CanvasTexture(normC);
  const roughnessMap = new THREE.CanvasTexture(roughC);
  [map, normalMap, roughnessMap].forEach((t) => {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeatX, repeatY);
  });
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, normalMap, roughnessMap };
}

// ====== 4. خريطة مفتوحة كبيرة (1200×1200) مع شبكة شوارع ومبانٍ وتلال ======
const MAP_SIZE = 1200;
const HALF_MAP = MAP_SIZE / 2;

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(MAP_SIZE, MAP_SIZE),
  new THREE.MeshStandardMaterial({
    color: "#9f7d5b",
    roughness: 0.96,
    metalness: 0.02
  })
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.05;
ground.receiveShadow = true;
scene.add(ground);

const roadTex = createRoadTextures(1, 55);
const roadMat = new THREE.MeshStandardMaterial({
  map: roadTex.map,
  normalMap: roadTex.normalMap,
  normalScale: new THREE.Vector2(1.2, 1.2),
  roughnessMap: roadTex.roughnessMap,
  roughness: 0.9,
  metalness: 0.1
});

// شبكة طرق طويلة ومتقاطعة
const roadOffsets = [-320, -160, 0, 160, 320];
roadOffsets.forEach((pos) => {
  // طريق طولي
  const roadZ = new THREE.Mesh(new THREE.PlaneGeometry(18, MAP_SIZE - 80), roadMat);
  roadZ.rotation.x = -Math.PI / 2;
  roadZ.position.set(pos, 0, 0);
  roadZ.receiveShadow = true;
  scene.add(roadZ);

  // طريق عرضي
  const roadX = new THREE.Mesh(new THREE.PlaneGeometry(18, MAP_SIZE - 80), roadMat);
  roadX.rotation.x = -Math.PI / 2;
  roadX.rotation.z = Math.PI / 2;
  roadX.position.set(0, 0.01, pos);
  roadX.receiveShadow = true;
  scene.add(roadX);
});

// مبانٍ في منطقة المدينة وصخور وتلال في الأطراف
const buildingMats = [
  new THREE.MeshStandardMaterial({ color: "#475569", roughness: 0.65, metalness: 0.2 }),
  new THREE.MeshStandardMaterial({ color: "#334155", roughness: 0.55, metalness: 0.3 }),
  new THREE.MeshStandardMaterial({ color: "#64748b", roughness: 0.7, metalness: 0.15 })
];
const rockMat = new THREE.MeshStandardMaterial({ color: "#7c583b", roughness: 0.94 });

function isOnRoad(x, z) {
  return roadOffsets.some((o) => Math.abs(x - o) < 22 || Math.abs(z - o) < 22);
}

for (let i = 0; i < 160; i++) {
  const x = (Math.random() - 0.5) * (MAP_SIZE - 120);
  const z = (Math.random() - 0.5) * (MAP_SIZE - 120);
  if (isOnRoad(x, z) || Math.hypot(x, z) < 35) continue;

  const isCity = Math.hypot(x, z) < 340;
  if (isCity) {
    const w = 10 + Math.random() * 14;
    const h = 12 + Math.random() * 34;
    const d = 10 + Math.random() * 14;
    const b = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      buildingMats[i % buildingMats.length]
    );
    b.position.set(x, h / 2, z);
    b.castShadow = true;
    b.receiveShadow = true;
    scene.add(b);
  } else {
    const r = 6 + Math.random() * 12;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), rockMat);
    rock.position.set(x, r * 0.4, z);
    rock.castShadow = true;
    rock.receiveShadow = true;
    scene.add(rock);
  }
}

// ====== 5. بناء السيارة بخامات PBR عاكسة ======
function buildSportsCar(colorHex) {
  const car = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    metalness: 0.82,
    roughness: 0.2
  });
  const cabinMat = new THREE.MeshStandardMaterial({
    color: "#0f172a",
    metalness: 0.9,
    roughness: 0.08
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: "#111827", roughness: 0.92 });
  const rimMat = new THREE.MeshStandardMaterial({ color: "#e2e8f0", metalness: 0.9, roughness: 0.25 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.68, 4.5), bodyMat);
  chassis.position.y = 0.72;
  chassis.castShadow = true;
  car.add(chassis);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.62, 2.1), cabinMat);
  roof.position.set(0, 1.32, -0.15);
  roof.castShadow = true;
  car.add(roof);

  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.12, 0.45), bodyMat);
  spoiler.position.set(0, 1.15, 2.05);
  spoiler.castShadow = true;
  car.add(spoiler);

  const hlMat = new THREE.MeshStandardMaterial({ color: "#fef9c3", emissive: "#facc15", emissiveIntensity: 2.2 });
  const tlMat = new THREE.MeshStandardMaterial({ color: "#fecdd3", emissive: "#ef4444", emissiveIntensity: 2.2 });

  [-0.75, 0.75].forEach((x) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.12), hlMat);
    hl.position.set(x, 0.75, -2.26);
    car.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.18, 0.12), tlMat);
    tl.position.set(x, 0.75, 2.26);
    car.add(tl);
  });

  const wheels = [];
  const tireGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.36, 20);
  const rimGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.38, 12);

  [
    [-1.12, 0.42, -1.35],
    [1.12, 0.42, -1.35],
    [-1.12, 0.42, 1.35],
    [1.12, 0.42, 1.35]
  ].forEach(([x, y, z]) => {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.rotation.z = Math.PI / 2;
    wg.add(tire, rim);
    wg.position.set(x, y, z);
    car.add(wg);
    wheels.push(wg);
  });

  return { car, wheels };
}

const player = buildSportsCar("#f43f5e");
player.car.position.set(0, 0, 0);
scene.add(player.car);

// ====== 6. الدركسيون + دواسة البنزين + دواسة الفرامل ======
let carSpeed = 0;
let heading = 0;
let steerAngle = 0; // -1 (يسار) إلى +1 (يمين)
let totalDistance = 0;

const keys = { up: false, down: false, left: false, right: false };
const pedalState = { gas: false, brake: false };

const wheelEl = document.getElementById("steeringWheel");
const wheelContainer = document.getElementById("steeringContainer");
const gasBtn = document.getElementById("gasPedal");
const brakeBtn = document.getElementById("brakePedal");
const speedEl = document.getElementById("speed");
const distanceEl = document.getElementById("distance");

// التحكم بالدركسيون عبر اللمس أو الماوس
let isDraggingWheel = false;
let wheelSteer = 0;

function updateWheelFromPointer(clientX) {
  const rect = wheelContainer.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const dx = clientX - centerX;
  wheelSteer = THREE.MathUtils.clamp(dx / (rect.width * 0.45), -1, 1);
}

wheelContainer.addEventListener("pointerdown", (e) => {
  isDraggingWheel = true;
  wheelContainer.setPointerCapture(e.pointerId);
  updateWheelFromPointer(e.clientX);
});
wheelContainer.addEventListener("pointermove", (e) => {
  if (!isDraggingWheel) return;
  updateWheelFromPointer(e.clientX);
});
wheelContainer.addEventListener("pointerup", () => {
  isDraggingWheel = false;
  wheelSteer = 0;
});
wheelContainer.addEventListener("pointercancel", () => {
  isDraggingWheel = false;
  wheelSteer = 0;
});

// دواسات البنزين والفرامل
gasBtn.addEventListener("pointerdown", () => {
  pedalState.gas = true;
  gasBtn.classList.add("active");
});
gasBtn.addEventListener("pointerup", () => {
  pedalState.gas = false;
  gasBtn.classList.remove("active");
});
gasBtn.addEventListener("pointerleave", () => {
  pedalState.gas = false;
  gasBtn.classList.remove("active");
});

brakeBtn.addEventListener("pointerdown", () => {
  pedalState.brake = true;
  brakeBtn.classList.add("active");
});
brakeBtn.addEventListener("pointerup", () => {
  pedalState.brake = false;
  brakeBtn.classList.remove("active");
});
brakeBtn.addEventListener("pointerleave", () => {
  pedalState.brake = false;
  brakeBtn.classList.remove("active");
});

// الكيبورد
window.addEventListener("keydown", (e) => {
  if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") keys.up = true;
  if (e.key === "ArrowDown" || e.key === "s" || e.key === "S" || e.key === " ") keys.down = true;
  if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.left = true;
  if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = true;
});
window.addEventListener("keyup", (e) => {
  if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") keys.up = false;
  if (e.key === "ArrowDown" || e.key === "s" || e.key === "S" || e.key === " ") keys.down = false;
  if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.left = false;
  if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = false;
});

// ====== 7. حلقة التحديث والقيادة الحرة ======
function animate() {
  requestAnimationFrame(animate);

  const accelerating = keys.up || pedalState.gas;
  const braking = keys.down || pedalState.brake;

  if (accelerating) {
    carSpeed = Math.min(carSpeed + 0.025, 1.9);
  } else if (braking) {
    if (carSpeed > 0.05) carSpeed -= 0.055; // فرملة قوية
    else carSpeed = Math.max(carSpeed - 0.015, -0.55); // رجوع للخلف
  } else {
    carSpeed *= 0.985; // احتكاك طبيعي
    if (Math.abs(carSpeed) < 0.005) carSpeed = 0;
  }

  // التوجيه من الكيبورد أو الدركسيون
  let targetSteer = wheelSteer;
  if (keys.left) targetSteer = -1;
  if (keys.right) targetSteer = 1;
  steerAngle = THREE.MathUtils.lerp(steerAngle, targetSteer, 0.16);

  // تدوير الدركسيون على الشاشة
  wheelEl.style.transform = `rotate(${steerAngle * 95}deg)`;

  // تحريك وتوجيه السيارة
  if (Math.abs(carSpeed) > 0.01) {
    const dir = carSpeed >= 0 ? 1 : -1;
    heading -= steerAngle * 0.032 * dir * Math.min(Math.abs(carSpeed) * 1.4, 1);
  }

  player.car.rotation.y = heading;
  const dx = -Math.sin(heading) * carSpeed;
  const dz = -Math.cos(heading) * carSpeed;

  player.car.position.x = THREE.MathUtils.clamp(player.car.position.x + dx, -HALF_MAP + 20, HALF_MAP - 20);
  player.car.position.z = THREE.MathUtils.clamp(player.car.position.z + dz, -HALF_MAP + 20, HALF_MAP - 20);

  // دوران العجلات وتوجيه الأمامية
  player.wheels.forEach((wg, i) => {
    wg.children[0].rotation.x -= carSpeed * 0.35;
    wg.children[1].rotation.x -= carSpeed * 0.35;
    if (i < 2) wg.rotation.y = -steerAngle * 0.4;
  });

  // كاميرا تتبع السيارة بسلاسة
  const camOffset = new THREE.Vector3(0, 5.5, 11.5).applyAxisAngle(
    new THREE.Vector3(0, 1, 0),
    heading
  );
  const desiredCam = player.car.position.clone().add(camOffset);
  camera.position.lerp(desiredCam, 0.12);
  camera.lookAt(
    player.car.position.x,
    player.car.position.y + 1.4,
    player.car.position.z
  );

  // إبقاء الظل الناعم متابعاً للسيارة
  sunLight.position.set(
    player.car.position.x + 40,
    70,
    player.car.position.z + 25
  );
  sunLight.target = player.car;

  totalDistance += Math.abs(carSpeed) * 0.8;
  speedEl.textContent = Math.round(Math.abs(carSpeed) * 120);
  distanceEl.textContent = Math.round(totalDistance);

  renderer.render(scene, camera);
}

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

animate();
