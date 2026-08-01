import * as THREE from 'three';

const COLS = 20, ROWS = 15;
const T = { GRASS:0,STAGE:1,CROWD:2,VENDOR:3,WALL:4,TENT:5,WATER:6,PATH:7,PORTA:8 };

export interface GameState {
  playerPos: { x: number; y: number };
  lastDir: string;
  guards: Array<{ id: number; x: number; y: number; dir: string }>;
  wooks: Array<{ id: number; x: number; y: number }>;
  dealers: Array<{ id: number; x: number; y: number }>;
  avatar: { id: string } | null;
}

const AVATAR_COLORS: Record<string, number> = {
  dreads:   0xcc6600,
  hippie:   0xdd7799,
  raver:    0x0055cc,
  deadhead: 0x333344,
  cowboy:   0x664411,
};

export class GameWorld {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private container: HTMLElement;
  private rafId = 0;
  private tileMeshes: THREE.Object3D[] = [];
  private playerMesh: THREE.Group;
  private playerBodyMat: THREE.MeshStandardMaterial;
  private guardMeshes = new Map<number, THREE.Group>();
  private wookMeshes = new Map<number, THREE.Group>();
  private dealerMeshes = new Map<number, THREE.Group>();
  private stageLight: THREE.PointLight;
  private stageLightB: THREE.PointLight;
  private cameraLookAt = new THREE.Vector3(0, 0, 0);
  private cameraDesired = new THREE.Vector3(0, 14, 10);
  private t = 0;
  private resizeObs: ResizeObserver;
  private initialized = false;
  private stageAuraMesh: THREE.Mesh | null = null;

  constructor(container: HTMLElement) {
    this.container = container;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x07090c);
    this.scene.fog = new THREE.FogExp2(0x07090c, 0.035);

    const W = container.clientWidth || 720;
    const H = container.clientHeight || 540;

    this.camera = new THREE.PerspectiveCamera(52, W / H, 0.1, 80);
    this.camera.position.set(0, 14, 10);
    this.camera.lookAt(0, 0, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(W, H);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.25;
    container.appendChild(this.renderer.domElement);

    // Lights
    const ambient = new THREE.AmbientLight(0x2a3a55, 1.2);
    this.scene.add(ambient);

    const sun = new THREE.DirectionalLight(0xfff5e0, 2.0);
    sun.position.set(10, 20, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 60;
    sun.shadow.camera.left = -18;
    sun.shadow.camera.right = 18;
    sun.shadow.camera.top = 14;
    sun.shadow.camera.bottom = -14;
    sun.shadow.bias = -0.0008;
    this.scene.add(sun);

    // Fill light from opposite
    const fill = new THREE.DirectionalLight(0x334488, 0.4);
    fill.position.set(-6, 8, -4);
    this.scene.add(fill);

    // Stage lights (two warm point lights)
    this.stageLight = new THREE.PointLight(0xff8822, 4, 14);
    this.scene.add(this.stageLight);
    this.stageLightB = new THREE.PointLight(0xaa44ff, 2.5, 10);
    this.scene.add(this.stageLightB);

    // Base ground
    const groundGeo = new THREE.PlaneGeometry(COLS + 2, ROWS + 2);
    const groundMat = new THREE.MeshLambertMaterial({ color: 0x0a0c0a });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.01;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Player
    const { group, bodyMat } = this.makeCharacter(0xcc6600, false, false);
    this.playerMesh = group;
    this.playerBodyMat = bodyMat;
    // Glowing ring under player so they're always easy to spot
    const ringGeo = new THREE.RingGeometry(0.38, 0.52, 28);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x00ff88, side: THREE.DoubleSide, transparent: true, opacity: 0.8, depthWrite: false });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    this.playerMesh.add(ring);
    this.scene.add(this.playerMesh);

    // Resize
    this.resizeObs = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w && h) {
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(w, h);
      }
    });
    this.resizeObs.observe(container);

    this.animate();
  }

  // ─────────────────────────────────────────────
  //  Character factories
  // ─────────────────────────────────────────────

  private makeEmojiSprite(emoji: string): THREE.Sprite {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.font = `${Math.floor(size * 0.68)}px serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emoji, size / 2, size / 2);
    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(0.75, 0.75, 0.75);
    sprite.position.y = 1.6;
    return sprite;
  }

  private makeVisionCone(): THREE.Mesh {
    const halfAngle = Math.PI / 3;
    const range = 3.5;
    const steps = 12;
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    for (let i = 0; i <= steps; i++) {
      const a = -halfAngle + (2 * halfAngle * i / steps);
      shape.lineTo(Math.sin(a) * range, Math.cos(a) * range);
    }
    shape.closePath();
    const geo = new THREE.ShapeGeometry(shape);
    const mat = new THREE.MeshBasicMaterial({ color: 0xff2222, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.04;
    return mesh;
  }

  private makeCharacter(
    bodyColor: number,
    isGuard: boolean,
    isDealer: boolean
  ): { group: THREE.Group; bodyMat: THREE.MeshStandardMaterial } {
    const group = new THREE.Group();

    // Drop shadow
    const shadowGeo = new THREE.CircleGeometry(0.32, 16);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false,
    });
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    group.add(shadow);

    // Body
    const bodyGeo = new THREE.BoxGeometry(0.34, 0.48, 0.22);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: bodyColor, roughness: 0.65, metalness: 0.0,
    });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 0.56;
    body.castShadow = true;
    group.add(body);

    // Vest stripe for guards
    if (isGuard) {
      const vestGeo = new THREE.BoxGeometry(0.36, 0.2, 0.24);
      const vestMat = new THREE.MeshStandardMaterial({ color: 0xf0b400, roughness: 0.8 });
      const vest = new THREE.Mesh(vestGeo, vestMat);
      vest.position.y = 0.56;
      vest.position.z = 0.01;
      group.add(vest);
    }

    // Head
    const headColor = isDealer ? 0x1a002a : 0xf0c070;
    const headGeo = new THREE.BoxGeometry(0.26, 0.26, 0.26);
    const headMat = new THREE.MeshStandardMaterial({
      color: headColor, roughness: 0.75,
      emissive: isDealer ? new THREE.Color(0x9933ff) : new THREE.Color(0x000000),
      emissiveIntensity: isDealer ? 0.6 : 0,
    });
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.y = 0.93;
    head.castShadow = true;
    group.add(head);

    // Hair/hat
    const hairColor = isGuard ? 0x1a1a4e : isDealer ? 0x2a004a : 0x553300;
    const hairGeo = new THREE.BoxGeometry(0.30, 0.12, 0.28);
    const hairMat = new THREE.MeshLambertMaterial({ color: hairColor });
    const hair = new THREE.Mesh(hairGeo, hairMat);
    hair.position.y = 1.09;
    group.add(hair);

    // Legs
    const legMat = new THREE.MeshLambertMaterial({ color: isGuard ? 0x222233 : 0x1a1a2e });
    for (const side of [-1, 1]) {
      const legGeo = new THREE.BoxGeometry(0.12, 0.28, 0.14);
      const leg = new THREE.Mesh(legGeo, legMat);
      leg.position.set(side * 0.1, 0.26, 0);
      leg.castShadow = true;
      group.add(leg);
    }

    // Feet
    const footMat = new THREE.MeshLambertMaterial({ color: 0x111111 });
    for (const side of [-1, 1]) {
      const footGeo = new THREE.BoxGeometry(0.14, 0.08, 0.18);
      const foot = new THREE.Mesh(footGeo, footMat);
      foot.position.set(side * 0.1, 0.1, 0.02);
      group.add(foot);
    }

    if (isGuard) {
      group.add(this.makeEmojiSprite('👮'));
      group.add(this.makeVisionCone());
    } else if (isDealer) {
      group.add(this.makeEmojiSprite('🤫'));
    }

    return { group, bodyMat };
  }

  private makeWook(): THREE.Group {
    const group = new THREE.Group();

    const shadowGeo = new THREE.CircleGeometry(0.28, 16);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false,
    });
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    group.add(shadow);

    // Body
    const bodyGeo = new THREE.BoxGeometry(0.32, 0.44, 0.20);
    const bodyMat = new THREE.MeshLambertMaterial({ color: 0x664400 });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 0.54;
    body.castShadow = true;
    group.add(body);

    // Head
    const headGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);
    const headMat = new THREE.MeshLambertMaterial({ color: 0xb8c880 });
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.y = 0.90;
    head.castShadow = true;
    group.add(head);

    // Dreads (4 small cylinders on top)
    const dreadMat = new THREE.MeshLambertMaterial({ color: 0x3a2000 });
    const dreadOffsets = [[-0.07, 0.16], [0, 0.18], [0.07, 0.16], [-0.04, 0.19]];
    for (const [dx, dz] of dreadOffsets) {
      const dGeo = new THREE.CylinderGeometry(0.025, 0.015, 0.22, 6);
      const d = new THREE.Mesh(dGeo, dreadMat);
      d.position.set(dx, 1.12, dz);
      d.rotation.z = dx * 0.3;
      group.add(d);
    }

    // Legs
    const legMat = new THREE.MeshLambertMaterial({ color: 0x3d2900 });
    for (const side of [-1, 1]) {
      const legGeo = new THREE.BoxGeometry(0.11, 0.26, 0.12);
      const leg = new THREE.Mesh(legGeo, legMat);
      leg.position.set(side * 0.09, 0.25, 0);
      leg.castShadow = true;
      group.add(leg);
    }

    group.add(this.makeEmojiSprite('🧟'));
    return group;
  }

  // ─────────────────────────────────────────────
  //  Map building
  // ─────────────────────────────────────────────

  buildMap(map: number[][]): void {
    for (const obj of this.tileMeshes) {
      this.scene.remove(obj);
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
      }
    }
    this.tileMeshes = [];

    const hc = (COLS - 1) / 2;
    const hr = (ROWS - 1) / 2;
    const wx = (col: number) => col - hc;
    const wz = (row: number) => row - hr;

    // Track stage center and bounds for lights + aura
    let stageSumX = 0, stageSumZ = 0, stageN = 0;
    let stageMinX = Infinity, stageMaxX = -Infinity;
    let stageMinZ = Infinity, stageMaxZ = -Infinity;

    // Tile colors for ground planes
    const GROUND_COLORS: Partial<Record<number, number>> = {
      [T.GRASS]: 0x2e7018,
      [T.CROWD]: 0x3a8020,
      [T.PATH]:  0x242424,
    };

    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        const tile = map[row][col];
        const x = wx(col), z = wz(row);
        let obj: THREE.Object3D | null = null;

        if (tile === T.STAGE) {
          stageSumX += x; stageSumZ += z; stageN++;
          stageMinX = Math.min(stageMinX, x); stageMaxX = Math.max(stageMaxX, x);
          stageMinZ = Math.min(stageMinZ, z); stageMaxZ = Math.max(stageMaxZ, z);
          const g = this.makeStage(x, z);
          obj = g;
        } else if (tile === T.WALL) {
          obj = this.makeWall(x, z);
        } else if (tile === T.VENDOR) {
          obj = this.makeVendor(x, z);
        } else if (tile === T.TENT) {
          obj = this.makeTent(x, z);
        } else if (tile === T.WATER) {
          obj = this.makeWater(x, z);
        } else if (tile === T.PORTA) {
          obj = this.makePorta(x, z);
        } else {
          // Ground plane
          const color = GROUND_COLORS[tile] ?? 0x2e7018;
          const geo = new THREE.PlaneGeometry(0.97, 0.97);
          const mat = new THREE.MeshLambertMaterial({ color });
          const mesh = new THREE.Mesh(geo, mat);
          mesh.rotation.x = -Math.PI / 2;
          mesh.position.set(x, 0.005, z);
          mesh.receiveShadow = true;
          obj = mesh;
        }

        if (obj) {
          this.scene.add(obj);
          this.tileMeshes.push(obj);
        }
      }
    }

    // Position stage lights
    if (stageN > 0) {
      const cx = stageSumX / stageN;
      const cz = stageSumZ / stageN;
      this.stageLight.position.set(cx - 2, 4, cz);
      this.stageLightB.position.set(cx + 2, 3.5, cz);

      // Stage zone aura — pulsing glow on the ground so players know the vibe zone
      const auraW = (stageMaxX - stageMinX) + 4;
      const auraD = (stageMaxZ - stageMinZ) + 5;
      const auraGeo = new THREE.PlaneGeometry(auraW, auraD);
      const auraMat = new THREE.MeshBasicMaterial({ color: 0xff6600, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false });
      this.stageAuraMesh = new THREE.Mesh(auraGeo, auraMat);
      this.stageAuraMesh.rotation.x = -Math.PI / 2;
      this.stageAuraMesh.position.set(cx, 0.05, cz + 1);
      this.scene.add(this.stageAuraMesh);
      this.tileMeshes.push(this.stageAuraMesh);

      // Stage backdrop
      const backdropGeo = new THREE.BoxGeometry(8, 3, 0.3);
      const backdropMat = new THREE.MeshLambertMaterial({ color: 0x0a0014 });
      const backdrop = new THREE.Mesh(backdropGeo, backdropMat);
      backdrop.position.set(cx, 1.5, cz - 1.5);
      backdrop.castShadow = true;
      backdrop.receiveShadow = true;
      this.scene.add(backdrop);
      this.tileMeshes.push(backdrop);

      // LED strip along backdrop top
      const ledGeo = new THREE.BoxGeometry(8.2, 0.15, 0.15);
      const ledMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: new THREE.Color(0xffeedd),
        emissiveIntensity: 2.0,
      });
      const led = new THREE.Mesh(ledGeo, ledMat);
      led.position.set(cx, 3.1, cz - 1.4);
      this.scene.add(led);
      this.tileMeshes.push(led);

      // Speaker stacks (left/right)
      for (const side of [-4.2, 4.2]) {
        const spkGeo = new THREE.BoxGeometry(0.55, 1.8, 0.55);
        const spkMat = new THREE.MeshLambertMaterial({ color: 0x0a0a0a });
        const spk = new THREE.Mesh(spkGeo, spkMat);
        spk.position.set(cx + side, 0.9, cz - 1.2);
        spk.castShadow = true;
        this.scene.add(spk);
        this.tileMeshes.push(spk);
      }

      // Performer silhouette on stage
      const perfGeo = new THREE.BoxGeometry(0.22, 0.8, 0.18);
      const perfMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
      const perf = new THREE.Mesh(perfGeo, perfMat);
      perf.position.set(cx, 0.7, cz);
      this.scene.add(perf);
      this.tileMeshes.push(perf);
    }
  }

  private makeWall(x: number, z: number): THREE.Object3D {
    const group = new THREE.Group();
    const geo = new THREE.BoxGeometry(1.0, 1.6, 1.0);
    const mat = new THREE.MeshLambertMaterial({ color: 0x161616 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, 0.8, 0);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    group.position.set(x, 0, z);
    return group;
  }

  private makeStage(x: number, z: number): THREE.Object3D {
    const group = new THREE.Group();
    const geo = new THREE.BoxGeometry(1.0, 0.28, 1.0);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x7a5014, roughness: 0.6,
      emissive: new THREE.Color(0x2a1000), emissiveIntensity: 0.25,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, 0.14, 0);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    // Plank lines
    const plankMat = new THREE.MeshLambertMaterial({ color: 0x3a2808 });
    for (let p = -0.38; p <= 0.38; p += 0.19) {
      const pg = new THREE.BoxGeometry(1.01, 0.02, 0.04);
      const plank = new THREE.Mesh(pg, plankMat);
      plank.position.set(0, 0.29, p);
      group.add(plank);
    }

    group.position.set(x, 0, z);
    return group;
  }

  private makeVendor(x: number, z: number): THREE.Object3D {
    const group = new THREE.Group();
    const bodyGeo = new THREE.BoxGeometry(0.82, 0.55, 0.82);
    const bodyMat = new THREE.MeshLambertMaterial({ color: 0x6a1818 });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.set(0, 0.28, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const awningGeo = new THREE.BoxGeometry(1.05, 0.06, 0.44);
    const awningMat = new THREE.MeshLambertMaterial({ color: 0xcc2020 });
    const awning = new THREE.Mesh(awningGeo, awningMat);
    awning.position.set(0, 0.58, -0.22);
    group.add(awning);

    // Counter top
    const counterGeo = new THREE.BoxGeometry(0.84, 0.04, 0.2);
    const counterMat = new THREE.MeshLambertMaterial({ color: 0x3a1a00 });
    const counter = new THREE.Mesh(counterGeo, counterMat);
    counter.position.set(0, 0.57, 0.3);
    group.add(counter);

    group.position.set(x, 0, z);
    return group;
  }

  private makeTent(x: number, z: number): THREE.Object3D {
    const group = new THREE.Group();
    const coneGeo = new THREE.ConeGeometry(0.52, 0.85, 8);
    const coneMat = new THREE.MeshLambertMaterial({ color: 0x1a1a5e });
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.set(0, 0.78, 0);
    cone.castShadow = true;
    group.add(cone);

    const baseGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.22, 8);
    const baseMat = new THREE.MeshLambertMaterial({ color: 0x10103a });
    const base = new THREE.Mesh(baseGeo, baseMat);
    base.position.set(0, 0.25, 0);
    base.castShadow = true;
    group.add(base);

    group.position.set(x, 0, z);
    return group;
  }

  private makeWater(x: number, z: number): THREE.Object3D {
    const group = new THREE.Group();
    const geo = new THREE.PlaneGeometry(0.88, 0.88);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x1a60aa, roughness: 0.1, metalness: 0.3,
      emissive: new THREE.Color(0x0a2a66), emissiveIntensity: 0.5,
      transparent: true, opacity: 0.85,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(0, 0.03, 0);
    group.add(mesh);

    // Jug/dispenser
    const jugGeo = new THREE.CylinderGeometry(0.18, 0.14, 0.5, 8);
    const jugMat = new THREE.MeshStandardMaterial({ color: 0x88ccff, transparent: true, opacity: 0.7 });
    const jug = new THREE.Mesh(jugGeo, jugMat);
    jug.position.set(0, 0.26, 0);
    group.add(jug);

    group.position.set(x, 0, z);
    return group;
  }

  private makePorta(x: number, z: number): THREE.Object3D {
    const group = new THREE.Group();
    const geo = new THREE.BoxGeometry(0.68, 1.35, 0.68);
    const mat = new THREE.MeshLambertMaterial({ color: 0x1a3a6a });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, 0.68, 0);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    const doorGeo = new THREE.BoxGeometry(0.30, 0.72, 0.06);
    const doorMat = new THREE.MeshLambertMaterial({ color: 0x0a1e44 });
    const door = new THREE.Mesh(doorGeo, doorMat);
    door.position.set(0, 0.62, 0.38);
    group.add(door);

    // Crescent moon sign
    const moonGeo = new THREE.PlaneGeometry(0.12, 0.14);
    const moonMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const moon = new THREE.Mesh(moonGeo, moonMat);
    moon.position.set(0, 1.1, 0.37);
    group.add(moon);

    group.position.set(x, 0, z);
    return group;
  }

  // ─────────────────────────────────────────────
  //  State updates from React
  // ─────────────────────────────────────────────

  update(state: GameState): void {
    const hc = (COLS - 1) / 2;
    const hr = (ROWS - 1) / 2;
    const wx = (col: number) => col - hc;
    const wz = (row: number) => row - hr;

    // Player color from avatar
    const avatarColor = AVATAR_COLORS[state.avatar?.id ?? 'dreads'] ?? 0xcc6600;
    this.playerBodyMat.color.setHex(avatarColor);

    const tx = wx(state.playerPos.x);
    const tz = wz(state.playerPos.y);

    // Snap camera and player to starting position on first update — prevents startup drift
    if (!this.initialized) {
      this.initialized = true;
      this.playerMesh.position.set(tx, 0, tz);
      this.cameraLookAt.set(tx, 0, tz + 1);
      this.cameraDesired.set(tx, 14, tz + 11);
      this.camera.position.copy(this.cameraDesired);
    }

    // Player position (lerp for smooth movement)
    this.playerMesh.position.x += (tx - this.playerMesh.position.x) * 0.4;
    this.playerMesh.position.z += (tz - this.playerMesh.position.z) * 0.4;

    // Rotate player to face direction
    const dirAngles: Record<string, number> = {
      up: Math.PI, down: 0, left: -Math.PI / 2, right: Math.PI / 2,
    };
    if (dirAngles[state.lastDir] !== undefined) {
      this.playerMesh.rotation.y = dirAngles[state.lastDir];
    }

    // Camera target follows player smoothly
    this.cameraLookAt.x += (tx - this.cameraLookAt.x) * 0.06;
    this.cameraLookAt.z += (tz + 1 - this.cameraLookAt.z) * 0.06;
    this.cameraDesired.set(this.cameraLookAt.x, 14, this.cameraLookAt.z + 10);

    // Guards
    const guardIds = new Set(state.guards.map(g => g.id));
    this.guardMeshes.forEach((mesh, id) => {
      if (!guardIds.has(id)) { this.scene.remove(mesh); this.guardMeshes.delete(id); }
    });
    state.guards.forEach(g => {
      if (!this.guardMeshes.has(g.id)) {
        const { group } = this.makeCharacter(0xcc7a00, true, false);
        this.scene.add(group);
        this.guardMeshes.set(g.id, group);
      }
      const mesh = this.guardMeshes.get(g.id)!;
      mesh.position.x += (wx(g.x) - mesh.position.x) * 0.3;
      mesh.position.z += (wz(g.y) - mesh.position.z) * 0.3;
      const da: Record<string, number> = { right: Math.PI/2, left: -Math.PI/2, up: Math.PI, down: 0 };
      if (da[g.dir] !== undefined) mesh.rotation.y = da[g.dir];
    });

    // Wooks
    const wookIds = new Set(state.wooks.map(w => w.id));
    this.wookMeshes.forEach((mesh, id) => {
      if (!wookIds.has(id)) { this.scene.remove(mesh); this.wookMeshes.delete(id); }
    });
    state.wooks.forEach(w => {
      if (!this.wookMeshes.has(w.id)) {
        const wm = this.makeWook();
        this.scene.add(wm);
        this.wookMeshes.set(w.id, wm);
      }
      const mesh = this.wookMeshes.get(w.id)!;
      mesh.position.x += (wx(w.x) - mesh.position.x) * 0.35;
      mesh.position.z += (wz(w.y) - mesh.position.z) * 0.35;
    });

    // Dealers
    const dealerIds = new Set(state.dealers.map(d => d.id));
    this.dealerMeshes.forEach((mesh, id) => {
      if (!dealerIds.has(id)) { this.scene.remove(mesh); this.dealerMeshes.delete(id); }
    });
    state.dealers.forEach(d => {
      if (!this.dealerMeshes.has(d.id)) {
        const { group } = this.makeCharacter(0x1a002a, false, true);
        this.scene.add(group);
        this.dealerMeshes.set(d.id, group);
      }
      const mesh = this.dealerMeshes.get(d.id)!;
      mesh.position.x += (wx(d.x) - mesh.position.x) * 0.35;
      mesh.position.z += (wz(d.y) - mesh.position.z) * 0.35;
    });
  }

  // ─────────────────────────────────────────────
  //  Render loop
  // ─────────────────────────────────────────────

  private animate(): void {
    this.rafId = requestAnimationFrame(() => this.animate());
    this.t += 0.016;

    // Stage lights pulse
    const p = Math.sin(this.t * 1.8) * 0.7;
    this.stageLight.intensity = 3.5 + p;
    this.stageLightB.intensity = 2.0 + Math.sin(this.t * 2.3 + 1) * 0.6;

    // Wook bob
    this.wookMeshes.forEach(mesh => {
      mesh.position.y = Math.sin(this.t * 2.5 + mesh.id * 0.7) * 0.04;
    });

    // Stage aura pulse
    if (this.stageAuraMesh) {
      (this.stageAuraMesh.material as THREE.MeshBasicMaterial).opacity = 0.10 + Math.sin(this.t * 2.2) * 0.06;
    }

    // Player idle bob
    this.playerMesh.position.y = Math.abs(Math.sin(this.t * 3.5)) * 0.035;

    // Smooth camera
    this.camera.position.lerp(this.cameraDesired, 0.05);
    this.camera.lookAt(this.cameraLookAt.x, 0, this.cameraLookAt.z);

    this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    cancelAnimationFrame(this.rafId);
    this.resizeObs.disconnect();
    for (const obj of this.tileMeshes) this.scene.remove(obj);
    this.tileMeshes = [];
    this.scene.remove(this.playerMesh);
    this.guardMeshes.forEach(m => this.scene.remove(m));
    this.wookMeshes.forEach(m => this.scene.remove(m));
    this.dealerMeshes.forEach(m => this.scene.remove(m));
    this.guardMeshes.clear();
    this.wookMeshes.clear();
    this.dealerMeshes.clear();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
