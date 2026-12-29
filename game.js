import * as THREE from "three";

// ====== 1. الإعداد الأساسي والمُصيّر (Renderer) مع Soft Shadows ======
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(
  60,
  window.innerWidth / window.innerHeight,
  0.1,
  300
);
camera.position.set(0, 5.5, 10.5);
camera.lookAt(0, 1, -8);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap; // ظلال ناعمة Soft Shadows
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
document.body.appendChild(renderer.domElement);

// ====== 2. سماء وإضاءة محيطية (HDRI-style Sky & Environment) ======
function createHDRISky() {
  const skyCanvas = document.createElement("canvas");
  skyCanvas.width = 1024;
  skyCanvas.height = 512;
  const ctx = skyCanvas.getContext("2d");

  // تدرج لوني للسماء وقت الغروب
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, "#0b2447");
  grad.addColorStop(0.35, "#2f6690");
  grad.addColorStop(0.62, "#f4a261");
  grad.addColorStop(0.75, "#e76f51");
  grad.addColorStop(1.0, "#264653");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  // توهج الشمس
  const sunGrad = ctx.createRadialGradient(720, 290, 5, 720, 290, 140);
  sunGrad.addColorStop(0, "rgba(255, 250, 220, 1)");
  sunGrad.addColorStop(0.2, "rgba(255, 210, 140, 0.7)");
  sunGrad.addColorStop(1, "rgba(255, 160, 100, 0)");
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 0, 1024, 512);

  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.mapping = THREE.EquirectangularReflectionMapping;
  skyTex.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envMap = pmrem.fromEquirectangular(skyTex).texture;

  scene.background = skyTex;
  scene.environment = envMap; // انعكاسات واقعية على السيارة
  scene.fog = new THREE.FogExp2("#d4926c", 0.0085);
}
createHDRISky();

// إضاءة الشمس الرئيسية لإنتاج الظلال الناعمة
const hemiLight = new THREE.HemisphereLight("#ffe8d6", "#1e293b", 0.8);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight("#fff1d6", 2.2);
sunLight.position.set(18, 28, 12);
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = 2048;
sunLight.shadow.mapSize.height = 2048;
sunLight.shadow.camera.near = 1;
sunLight.shadow.camera.far = 100;
const d = 28;
sunLight.shadow.camera.left = -d;
sunLight.shadow.camera.right = d;
sunLight.shadow.camera.top = d;
sunLight.shadow.camera.bottom = -d;
sunLight.shadow.radius = 4; // تنعيم إضافي للظل
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);

// ====== 3. توليد خامات الأسفلت (Texture + Normal Map + Roughness Map) ======
function createAsphaltMaps() {
  const size = 512;

  // Color Texture
  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext("2d");

  // Normal Map Canvas
  const normCanvas = document.createElement("canvas");
  normCanvas.width = size;
  normCanvas.height = size;
  const nCtx = normCanvas.getContext("2d");

  // Roughness Map Canvas
  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext("2d");

  cCtx.fillStyle = "#2b2f36";
  cCtx.fillRect(0, 0, size, size);

  nCtx.fillStyle = "rgb(128,128,255)";
  nCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = "rgb(200,200,200)";
  rCtx.fillRect(0, 0, size, size);

  // حبيبات الأسفلت
  for (let i = 0; i < 18000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const shade = 30 + Math.floor(Math.random() * 45);
    cCtx.fillStyle = `rgb(${shade},${shade},${shade + 4})`;
    cCtx.fillRect(x, y, 2, 2);

    const nx = 110 + Math.floor(Math.random() * 36);
    const ny = 110 + Math.floor(Math.random() * 36);
    nCtx.fillStyle = `rgb(${nx},${ny},245)`;
    nCtx.fillRect(x, y, 2, 2);

    const r = 140 + Math.floor(Math.random() * 100);
    rCtx.fillStyle = `rgb(${r},${r},${r})`;
    rCtx.fillRect(x, y, 3, 3);
  }

  // خطوط الطريق البيضاء الجانبية
  cCtx.fillStyle = "#e2e8f0";
  cCtx.fillRect(16, 0, 10, size);
  cCtx.fillRect(size - 26, 0, 10, size);

  // الخط المتقطع في المنتصف
  cCtx.fillStyle = "#facc15";
  for (let y = 0; y < size; y += 128) {
    cCtx.fillRect(size / 2 - 5, y + 16, 10, 64);
    rCtx.fillStyle = "rgb(100,100,100)"; // الطلاء أقل خشونة من الأسفلت
    rCtx.fillRect(size / 2 - 5, y + 16, 10, 64);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  const normalMap = new THREE.CanvasTexture(normCanvas);
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);

  [map, normalMap, roughnessMap].forEach((t) => {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1, 14);
  });
  map.colorSpace = THREE.SRGBColorSpace;

  return { map, normalMap, roughnessMap };
}

const roadMaps = createAsphaltMaps();
const roadGeo = new THREE.PlaneGeometry(14, 240);
const roadMat = new THREE.MeshStandardMaterial({
  map: roadMaps.map,
  normalMap: roadMaps.normalMap,
  normalScale: new THREE.Vector2(1.2, 1.2),
  roughnessMap: roadMaps.roughnessMap,
  roughness: 0.9,
  metalness: 0.1
});
const road = new THREE.Mesh(roadGeo, roadMat);
road.rotation.x = -Math.PI / 2;
road.position.z = -90;
road.receiveShadow = true;
scene.add(road);

// أرض جانبية (صحراء/تراب)
const groundGeo = new THREE.PlaneGeometry(220, 240);
const groundMat = new THREE.MeshStandardMaterial({
  color: "#9a7b5c",
  roughness: 1.0,
  metalness: 0.0
});
const ground = new THREE.Mesh(groundGeo, groundMat);
ground.rotation.x = -Math.PI / 2;
ground.position.set(0, -0.05, -90);
ground.receiveShadow = true;
scene.add(ground);

// ====== 4. بناء سيارة اللاعب بخامات معدنية لامعة (PBR) ======
function createCar(bodyColor) {
  const car = new THREE.Group();

  const paintMat = new THREE.MeshStandardMaterial({
    color: bodyColor,
    metalness: 0.78,
    roughness: 0.22 // طلاء لامع يعكس سماء HDRI
  });

  const glassMat = new THREE.MeshStandardMaterial({
    color: "#0f172a",
    metalness: 0.9,
    roughness: 0.08
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: "#111827",
    roughness: 0.95,
    metalness: 0.05
  });

  // الهيكل السفلي
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.7, 4.4), paintMat);
  body.position.y = 0.75;
  body.castShadow = true;
  body.receiveShadow = true;
  car.add(body);

  // الكابينة
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.65, 2.2), glassMat);
  cabin.position.set(0, 1.38, -0.2);
  cabin.castShadow = true;
  car.add(cabin);

  // المصابيح الأمامية والخلفية
  const headlightMat = new THREE.MeshStandardMaterial({
    color: "#fff7ed",
    emissive: "#fde047",
    emissiveIntensity: 2
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: "#ef4444",
    emissive: "#dc2626",
    emissiveIntensity: 2
  });

  [-0.7, 0.7].forEach((x) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.1), headlightMat);
    hl.position.set(x, 0.78, -2.21);
    car.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.2, 0.1), tailMat);
    tl.position.set(x, 0.78, 2.21);
    car.add(tl);
  });

  // العجلات
  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.35, 20);
  const wheelPositions = [
    [-1.08, 0.42, -1.35],
    [1.08, 0.42, -1.35],
    [-1.08, 0.42, 1.35],
    [1.08, 0.42, 1.35]
  ];
  wheelPositions.forEach(([x, y, z]) => {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(x, y, z);
    w.castShadow = true;
    car.add(w);
  });

  return car;
}

const playerCar = createCar("#e11d48");
playerCar.position.set(0, 0, 2);
scene.add(playerCar);

// ====== 5. سيارات الخصوم ومنطق اللعبة ======
const enemies = [];
const enemyColors = ["#2563eb", "#16a34a", "#f59e0b", "#7c3aed", "#e2e8f0"];
const lanes = [-4.2, 0, 4.2];

let score = 0;
let speed = 0.7;
let isGameOver = false;
const keys = { left: false, right: false, up: false, down: false };

const scoreEl = document.getElementById("score");
const speedEl = document.getElementById("speed");
const gameOverEl = document.getElementById("gameOver");
const finalScoreEl = document.getElementById("finalScore");
const restartBtn = document.getElementById("restartBtn");

function spawnEnemy() {
  const color = enemyColors[Math.floor(Math.random() * enemyColors.length)];
  const enemy = createCar(color);
  const laneX = lanes[Math.floor(Math.random() * lanes.length)];
  enemy.position.set(laneX, 0, -140 - Math.random() * 40);
  scene.add(enemy);
  enemies.push(enemy);
}

for (let i = 0; i < 4; i++) {
  spawnEnemy();
  enemies[i].position.z = -35 - i * 38;
}

// التحكم بالكيبورد
window.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft" || e.key === "a") keys.left = true;
  if (e.key === "ArrowRight" || e.key === "d") keys.right = true;
  if (e.key === "ArrowUp" || e.key === "w") keys.up = true;
  if (e.key === "ArrowDown" || e.key === "s") keys.down = true;
});

window.addEventListener("keyup", (e) => {
  if (e.key === "ArrowLeft" || e.key === "a") keys.left = false;
  if (e.key === "ArrowRight" || e.key === "d") keys.right = false;
  if (e.key === "ArrowUp" || e.key === "w") keys.up = false;
  if (e.key === "ArrowDown" || e.key === "s") keys.down = false;
});

// التحكم باللمس للهاتف
const leftBtn = document.getElementById("leftBtn");
const rightBtn = document.getElementById("rightBtn");
leftBtn.addEventListener("pointerdown", () => (keys.left = true));
leftBtn.addEventListener("pointerup", () => (keys.left = false));
leftBtn.addEventListener("pointerleave", () => (keys.left = false));
rightBtn.addEventListener("pointerdown", () => (keys.right = true));
rightBtn.addEventListener("pointerup", () => (keys.right = false));
rightBtn.addEventListener("pointerleave", () => (keys.right = false));

function resetGame() {
  isGameOver = false;
  score = 0;
  speed = 0.7;
  playerCar.position.x = 0;
  playerCar.rotation.z = 0;
  gameOverEl.classList.add("hidden");
  enemies.forEach((e, i) => {
    e.position.x = lanes[Math.floor(Math.random() * lanes.length)];
    e.position.z = -35 - i * 38;
  });
}
restartBtn.addEventListener("click", resetGame);

// حلقة التحديث والرسم
function animate() {
  requestAnimationFrame(animate);

  if (!isGameOver) {
    // تعديل السرعة
    if (keys.up) speed = Math.min(speed + 0.015, 1.8);
    else if (keys.down) speed = Math.max(speed - 0.02, 0.45);
    else speed = Math.min(speed + 0.0004, 1.35);

    // حركة الطريق
    roadMaps.map.offset.y += speed * 0.06;
    roadMaps.normalMap.offset.y += speed * 0.06;
    roadMaps.roughnessMap.offset.y += speed * 0.06;

    // حركة السيارة يمين ويسار مع ميلان خفيف
    const steerSpeed = 0.16;
    if (keys.left && playerCar.position.x > -5.1) {
      playerCar.position.x -= steerSpeed;
      playerCar.rotation.y = THREE.MathUtils.lerp(playerCar.rotation.y, 0.12, 0.15);
    } else if (keys.right && playerCar.position.x < 5.1) {
      playerCar.position.x += steerSpeed;
      playerCar.rotation.y = THREE.MathUtils.lerp(playerCar.rotation.y, -0.12, 0.15);
    } else {
      playerCar.rotation.y = THREE.MathUtils.lerp(playerCar.rotation.y, 0, 0.15);
    }

    // تحديث سيارات الخصوم وفحص التصادم
    enemies.forEach((enemy) => {
      enemy.position.z += speed * 0.9;

      const dx = Math.abs(playerCar.position.x - enemy.position.x);
      const dz = Math.abs(playerCar.position.z - enemy.position.z);
      if (dx < 1.9 && dz < 4.0) {
        isGameOver = true;
        finalScoreEl.textContent = Math.floor(score);
        gameOverEl.classList.remove("hidden");
      }

      if (enemy.position.z > 16) {
        enemy.position.z = -130 - Math.random() * 40;
        enemy.position.x = lanes[Math.floor(Math.random() * lanes.length)];
        score += 10;
      }
    });

    score += speed * 0.05;
    scoreEl.textContent = Math.floor(score);
    speedEl.textContent = Math.round(speed * 140);
  }

  renderer.render(scene, camera);
}

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

animate();
