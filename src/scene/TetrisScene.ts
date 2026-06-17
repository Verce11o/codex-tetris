import * as THREE from "three";
import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  GameState,
  PieceType,
  RenderBlock,
  getBlocks,
  getNextPieceBlocks
} from "../game/tetris";

const PIECE_COLORS: Record<PieceType, number> = {
  I: 0x5de2e7,
  J: 0x4267f5,
  L: 0xf6a43a,
  O: 0xf6df45,
  S: 0x5bd85a,
  T: 0xbd63f0,
  Z: 0xf05265
};

export class TetrisScene {
  private readonly container: HTMLElement;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly cameraTarget = new THREE.Vector3(1.2, 9.8, 0);
  private readonly renderer: THREE.WebGLRenderer;
  private readonly blockGroup = new THREE.Group();
  private readonly nextGroup = new THREE.Group();
  private readonly blockGeometry = new THREE.BoxGeometry(0.92, 0.92, 0.92);
  private readonly smallBlockGeometry = new THREE.BoxGeometry(0.72, 0.72, 0.72);
  private readonly materials = new Map<string, THREE.MeshStandardMaterial>();
  private readonly resizeObserver: ResizeObserver;
  private animationFrame = 0;
  private disposed = false;
  private readonly startedAt = performance.now();
  private cameraRadius = 36;

  constructor(container: HTMLElement) {
    this.container = container;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x171515);
    this.scene.fog = new THREE.Fog(0x171515, 38, 76);
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 120);
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
      preserveDrawingBuffer: true
    });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setClearColor(0x171515, 1);
    this.renderer.domElement.className = "game-canvas";
    this.container.appendChild(this.renderer.domElement);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.container);
    this.buildStaticScene();
    this.resize();
    this.animate();
  }

  update(state: GameState): void {
    this.clearGroup(this.blockGroup);
    this.clearGroup(this.nextGroup);

    for (const block of getBlocks(state, true)) {
      this.blockGroup.add(this.createBlock(block));
    }

    const nextType = state.queue[0] ?? null;
    const previewBlocks = getNextPieceBlocks(nextType);

    for (const block of previewBlocks) {
      const mesh = this.createPreviewBlock(block);
      this.nextGroup.add(mesh);
    }
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.animationFrame);
    this.resizeObserver.disconnect();
    this.clearGroup(this.blockGroup);
    this.clearGroup(this.nextGroup);
    this.blockGeometry.dispose();
    this.smallBlockGeometry.dispose();

    for (const material of this.materials.values()) {
      material.dispose();
    }

    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private buildStaticScene(): void {
    const ambient = new THREE.HemisphereLight(0xf6efe3, 0x22202a, 2.2);
    this.scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xffffff, 3.2);
    keyLight.position.set(-8, 18, 12);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 60;
    this.scene.add(keyLight);

    const rimLight = new THREE.PointLight(0x81f7ff, 35, 28);
    rimLight.position.set(8, 13, 7);
    this.scene.add(rimLight);

    const warmLight = new THREE.PointLight(0xffc16a, 18, 22);
    warmLight.position.set(-9, 4, -2);
    this.scene.add(warmLight);

    this.buildGlassPanels();
    this.buildGrid();
    this.buildColumnFrame();
    this.buildPreviewFrame();
    this.scene.add(this.blockGroup);
    this.scene.add(this.nextGroup);
  }

  private buildGlassPanels(): void {
    const panelMaterial = new THREE.MeshStandardMaterial({
      color: 0x2a2221,
      roughness: 0.68,
      metalness: 0.06,
      transparent: true,
      opacity: 0.12,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const panelGeometry = new THREE.PlaneGeometry(10.9, 20.9);

    for (const z of [-0.64, 0.64]) {
      const panel = new THREE.Mesh(panelGeometry, panelMaterial);
      panel.position.set(0, 9.5, z);
      panel.receiveShadow = true;
      this.scene.add(panel);
    }
  }

  private buildGrid(): void {
    const gridMaterial = new THREE.MeshStandardMaterial({
      color: 0x4c4640,
      roughness: 0.78,
      metalness: 0.05,
      transparent: true,
      opacity: 0.78
    });
    const verticalGeometry = new THREE.BoxGeometry(0.035, BOARD_HEIGHT, 0.08);
    const horizontalGeometry = new THREE.BoxGeometry(BOARD_WIDTH, 0.035, 0.08);

    for (const z of [-0.72, 0.72]) {
      for (let x = 0; x <= BOARD_WIDTH; x += 1) {
        const line = new THREE.Mesh(verticalGeometry, gridMaterial);
        line.position.set(x - BOARD_WIDTH / 2, 9.5, z);
        line.receiveShadow = true;
        this.scene.add(line);
      }

      for (let y = 0; y <= BOARD_HEIGHT; y += 1) {
        const line = new THREE.Mesh(horizontalGeometry, gridMaterial);
        line.position.set(0, y, z);
        line.receiveShadow = true;
        this.scene.add(line);
      }
    }
  }

  private buildColumnFrame(): void {
    const stone = new THREE.MeshStandardMaterial({
      color: 0xd9d0bd,
      roughness: 0.74,
      metalness: 0.04
    });
    const shadowStone = new THREE.MeshStandardMaterial({
      color: 0xa99e8e,
      roughness: 0.82,
      metalness: 0.02
    });
    const gold = new THREE.MeshStandardMaterial({
      color: 0xc99a45,
      roughness: 0.34,
      metalness: 0.45
    });

    const columnPositions = [
      [-6.25, 0.92],
      [6.25, 0.92],
      [-6.25, -0.92],
      [6.25, -0.92]
    ];

    for (const [x, z] of columnPositions) {
      this.scene.add(this.createColumn(x, z, stone, shadowStone));
    }

    const topBeam = new THREE.Mesh(new THREE.BoxGeometry(13.7, 0.72, 1.95), stone);
    topBeam.position.set(0, 20.62, 0);
    topBeam.castShadow = true;
    topBeam.receiveShadow = true;
    this.scene.add(topBeam);

    const bottomBeam = new THREE.Mesh(new THREE.BoxGeometry(13.9, 0.78, 2.05), shadowStone);
    bottomBeam.position.set(0, -0.72, 0);
    bottomBeam.castShadow = true;
    bottomBeam.receiveShadow = true;
    this.scene.add(bottomBeam);

    const frieze = new THREE.Mesh(new THREE.BoxGeometry(12.4, 0.24, 2.12), gold);
    frieze.position.set(0, 20.1, 0);
    frieze.castShadow = true;
    this.scene.add(frieze);
  }

  private buildPreviewFrame(): void {
    const stone = new THREE.MeshStandardMaterial({
      color: 0xcfc5b0,
      roughness: 0.78,
      metalness: 0.03
    });
    const frame = new THREE.Group();
    const top = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.28, 0.72), stone);
    const bottom = top.clone();
    const left = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.8, 0.72), stone);
    const right = left.clone();
    top.position.set(8.6, 17.2, 0);
    bottom.position.set(8.6, 13.2, 0);
    left.position.set(6.05, 15.2, 0);
    right.position.set(11.15, 15.2, 0);
    frame.add(top, bottom, left, right);
    this.scene.add(frame);
    this.nextGroup.position.set(7.45, 16.15, 0.1);
  }

  private createColumn(
    x: number,
    z: number,
    stone: THREE.MeshStandardMaterial,
    shadowStone: THREE.MeshStandardMaterial
  ): THREE.Group {
    const group = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 19.7, 32), stone);
    shaft.position.set(x, 9.65, z);
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    group.add(shaft);

    const fluteGeometry = new THREE.CylinderGeometry(0.035, 0.04, 19.86, 8);

    for (let i = 0; i < 12; i += 1) {
      const angle = (i / 12) * Math.PI * 2;
      const flute = new THREE.Mesh(fluteGeometry, shadowStone);
      flute.position.set(x + Math.cos(angle) * 0.36, 9.65, z + Math.sin(angle) * 0.36);
      flute.castShadow = true;
      group.add(flute);
    }

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.78, 0.46, 32), shadowStone);
    base.position.set(x, -0.08, z);
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    const capital = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.62, 0.52, 32), stone);
    capital.position.set(x, 19.56, z);
    capital.castShadow = true;
    capital.receiveShadow = true;
    group.add(capital);

    const slabTop = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.32, 1.18), stone);
    slabTop.position.set(x, 19.98, z);
    slabTop.castShadow = true;
    slabTop.receiveShadow = true;
    group.add(slabTop);

    const slabBottom = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.28, 1.06), shadowStone);
    slabBottom.position.set(x, -0.42, z);
    slabBottom.castShadow = true;
    slabBottom.receiveShadow = true;
    group.add(slabBottom);

    return group;
  }

  private createBlock(block: RenderBlock): THREE.Object3D {
    const mesh = new THREE.Mesh(this.blockGeometry, this.getPieceMaterial(block.type, block.active, block.ghost));
    const [x, y, z] = this.toWorldPosition(block.x, block.y, block.ghost ? -0.04 : block.active ? 0.08 : 0);
    mesh.position.set(x, y, z);
    mesh.castShadow = !block.ghost;
    mesh.receiveShadow = true;

    return mesh;
  }

  private createPreviewBlock(block: RenderBlock): THREE.Object3D {
    const mesh = new THREE.Mesh(this.smallBlockGeometry, this.getPieceMaterial(block.type, false, false));
    mesh.position.set(block.x * 0.78, -block.y * 0.78, 0);
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    return mesh;
  }

  private getPieceMaterial(type: PieceType, active: boolean, ghost: boolean): THREE.MeshStandardMaterial {
    const key = `${type}:${active ? "active" : "locked"}:${ghost ? "ghost" : "solid"}`;
    const cached = this.materials.get(key);

    if (cached !== undefined) {
      return cached;
    }

    const color = new THREE.Color(PIECE_COLORS[type]);

    if (active) {
      color.lerp(new THREE.Color(0xffffff), 0.16);
    }

    const material = new THREE.MeshStandardMaterial({
      color,
      emissive: new THREE.Color(PIECE_COLORS[type]).multiplyScalar(active ? 0.22 : 0.08),
      roughness: ghost ? 0.92 : 0.38,
      metalness: ghost ? 0.02 : 0.18,
      transparent: ghost,
      opacity: ghost ? 0.24 : 1
    });
    this.materials.set(key, material);

    return material;
  }

  private toWorldPosition(x: number, y: number, z: number): [number, number, number] {
    return [x - BOARD_WIDTH / 2 + 0.5, BOARD_HEIGHT - 1 - y + 0.5, z];
  }

  private resize(): void {
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    const aspect = width / height;
    this.cameraRadius = aspect < 0.75 ? 48 : aspect < 1.1 ? 42 : 36;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height, false);
  }

  private animate(): void {
    if (this.disposed) {
      return;
    }

    const elapsed = performance.now() - this.startedAt;
    const angle = (elapsed / 12_000) * Math.PI * 2;
    this.camera.position.set(
      this.cameraTarget.x + Math.sin(angle) * this.cameraRadius,
      12.6,
      this.cameraTarget.z + Math.cos(angle) * this.cameraRadius
    );
    this.camera.lookAt(this.cameraTarget);
    this.renderer.render(this.scene, this.camera);
    this.animationFrame = requestAnimationFrame(() => this.animate());
  }

  private clearGroup(group: THREE.Group): void {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
    }
  }
}
