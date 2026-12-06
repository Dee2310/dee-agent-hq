export class Office3DScene {
  constructor(containerEl) {
    this.container = containerEl;
    this.scene = new THREE.Scene();
    this.roomMeshes = {};
    this.agentMeshes = {};
    this.neuralLinks = {}; // roomId -> { curve, tubeMat, pulses: [{ mesh, offset }] }
    this.agentLinks = {};  // agentId -> { curve, tubeMat, pulseMesh, offset }
    this.cars = [];

    this.cameraAngle = 0.78;
    this.targetCameraAngle = 0.78;
    this.cameraRadius = 30;
    this.targetCameraRadius = 30;
    this.lookAtTarget = new THREE.Vector3(0, 1.2, 0);
    this.lightingOverride = 'auto';
    this.lastFrameTime = performance.now();

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 200);
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.container.appendChild(this.renderer.domElement);

    // Atmospheric Sky & Directional Solar/Lunar Light
    this.hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x334155, 0.95);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfffbeb, 1.4);
    this.sunLight.position.set(24, 38, 22);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 95;
    const d = 24;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);

    // Warm Neural Core PointLight
    this.brainLight = new THREE.PointLight(0x38bdf8, 2.2, 22, 1.6);
    this.brainLight.position.set(0, 3.6, 0);
    this.scene.add(this.brainLight);

    this._buildEnvironment();
    this._buildSculptedBrainCore();
    this._spawnTrees();
    this._spawnTraffic();
  }

  _buildEnvironment() {
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x3f6238,
      roughness: 0.92,
      metalness: 0.0
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    const plazaMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.78,
      metalness: 0.08
    });
    const centralApron = new THREE.Mesh(new THREE.BoxGeometry(32, 0.06, 32), plazaMat);
    centralApron.position.y = 0.03;
    centralApron.receiveShadow = true;
    this.scene.add(centralApron);

    const asphaltMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.86,
      metalness: 0.1
    });

    const roadSpecs = [
      { w: 56, d: 3.4, x: 0, z: 16.5 },
      { w: 56, d: 3.4, x: 0, z: -16.5 },
      { w: 3.4, d: 56, x: 16.5, z: 0 },
      { w: 3.4, d: 56, x: -16.5, z: 0 }
    ];
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

    roadSpecs.forEach((r) => {
      const road = new THREE.Mesh(new THREE.BoxGeometry(r.w, 0.08, r.d), asphaltMat);
      road.position.set(r.x, 0.04, r.z);
      road.receiveShadow = true;
      this.scene.add(road);

      const isHorizontal = r.w > r.d;
      for (let i = -7; i <= 7; i++) {
        if (Math.abs(i * 3.6) > 14.5 && Math.abs(i * 3.6) < 18.5) continue;
        const dash = new THREE.Mesh(
          new THREE.PlaneGeometry(isHorizontal ? 1.4 : 0.12, isHorizontal ? 0.12 : 1.4),
          lineMat
        );
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(
          isHorizontal ? i * 3.6 : r.x,
          0.085,
          isHorizontal ? r.z : i * 3.6
        );
        this.scene.add(dash);
      }
    });
  }

  _createHemisphereGeometry(sideSign) {
    // High-detail sphere sculpted into organic cortical gyri/sulci folds
    const geo = new THREE.SphereGeometry(1.18, 44, 36);
    const pos = geo.attributes.position;
    const v = new THREE.Vector3();

    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);

      // Elongate front-to-back (Z), slightly flatten bottom, and flatten inner fissure wall
      v.z *= 1.32;
      v.y *= 0.86;
      if (v.y < -0.35) v.y *= 0.72;

      // Flatten medial plane facing the longitudinal fissure
      if (sideSign * v.x < 0) {
        v.x *= 0.18;
      }

      // Deterministic cortical ridge folds
      const fold =
        Math.sin(v.x * 7.5 + v.y * 5.2) * 0.055 +
        Math.cos(v.z * 6.8 - v.y * 6.4) * 0.05 +
        Math.sin((v.x + v.z) * 10.5) * 0.025;

      v.normalize().multiplyScalar(v.length() + fold);
      v.x += sideSign * 0.14;
      pos.setXYZ(i, v.x, v.y, v.z);
    }

    geo.computeVertexNormals();
    return geo;
  }

  _buildSculptedBrainCore() {
    this.brainGroup = new THREE.Group();

    // Architectural Pedestal & Neural Manifold Base
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.25,
      metalness: 0.75
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.65,
      roughness: 0.2,
      metalness: 0.8
    });

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.9, 0.28, 40), baseMat);
    plinth.position.y = 0.14;
    plinth.receiveShadow = true;
    plinth.castShadow = true;
    this.scene.add(plinth);

    const energyRing = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.05, 16, 64), chromeMat);
    energyRing.rotation.x = Math.PI / 2;
    energyRing.position.y = 0.3;
    this.scene.add(energyRing);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.72, 1.45, 24), baseMat);
    stem.position.y = 0.95;
    stem.castShadow = true;
    this.scene.add(stem);

    // Floating Sculpted Brain Assembly
    this.brainFloating = new THREE.Group();
    this.brainFloating.position.y = 3.25;

    this.brainMat = new THREE.MeshPhysicalMaterial({
      color: 0x6366f1,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.45,
      roughness: 0.22,
      metalness: 0.15,
      clearcoat: 0.9,
      clearcoatRoughness: 0.15,
      transparent: true,
      opacity: 0.92
    });

    const leftHemi = new THREE.Mesh(this._createHemisphereGeometry(-1), this.brainMat);
    const rightHemi = new THREE.Mesh(this._createHemisphereGeometry(1), this.brainMat);
    leftHemi.castShadow = true;
    rightHemi.castShadow = true;

    // Inner glowing synaptic core
    this.synapseCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.68, 24, 24),
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc })
    );

    // Orbital gyroscopic neural rings
    this.gyroRing1 = new THREE.Mesh(
      new THREE.TorusGeometry(1.88, 0.025, 12, 64),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55 })
    );
    this.gyroRing1.rotation.x = Math.PI / 3;

    this.gyroRing2 = new THREE.Mesh(
      new THREE.TorusGeometry(2.05, 0.02, 12, 64),
      new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.45 })
    );
    this.gyroRing2.rotation.y = Math.PI / 4;

    this.brainFloating.add(leftHemi, rightHemi, this.synapseCore, this.gyroRing1, this.gyroRing2);
    this.brainGroup.add(this.brainFloating);
    this.scene.add(this.brainGroup);
  }

  _buildNeuralConduit(roomId, targetVec, colorHex) {
    if (this.neuralLinks[roomId]) return;

    const startVec = new THREE.Vector3(0, 2.25, 0);
    const mid1 = new THREE.Vector3(targetVec.x * 0.28, 3.1, targetVec.z * 0.28);
    const mid2 = new THREE.Vector3(targetVec.x * 0.72, 1.35, targetVec.z * 0.72);
    const endVec = new THREE.Vector3(targetVec.x, 0.35, targetVec.z);

    const curve = new THREE.CatmullRomCurve3([startVec, mid1, mid2, endVec]);
    const tubeGeo = new THREE.TubeGeometry(curve, 36, 0.045, 8, false);
    const tubeMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      emissive: new THREE.Color(colorHex),
      emissiveIntensity: 0.15,
      roughness: 0.3,
      metalness: 0.7
    });

    const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
    this.scene.add(tubeMesh);

    // Create 3 energy pulse orbs per conduit (hidden when no agent in studio is working)
    const pulses = [];
    const pulseGeo = new THREE.SphereGeometry(0.13, 12, 12);
    for (let i = 0; i < 3; i++) {
      const pulseMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(colorHex),
        transparent: true,
        opacity: 0.0
      });
      const orb = new THREE.Mesh(pulseGeo, pulseMat);
      this.scene.add(orb);
      pulses.push({ mesh: orb, mat: pulseMat, offset: i / 3 });
    }

    this.neuralLinks[roomId] = { curve, tubeMat, pulses };
  }

  _spawnTrees() {
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 });
    const leafMats = [
      new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.8 }),
      new THREE.MeshStandardMaterial({ color: 0x40916c, roughness: 0.8 }),
      new THREE.MeshStandardMaterial({ color: 0x52b788, roughness: 0.8 })
    ];

    const treeCoords = [
      [-5.2, -5.2], [5.2, -5.2], [-5.2, 5.2], [5.2, 5.2],
      [-14.2, -14.2], [14.2, -14.2], [-14.2, 14.2], [14.2, 14.2],
      [-19.5, -10], [-19.5, 0], [-19.5, 10],
      [19.5, -10], [19.5, 0], [19.5, 10],
      [-10, -19.5], [0, -19.5], [10, -19.5],
      [-10, 19.5], [0, 19.5], [10, 19.5]
    ];

    treeCoords.forEach(([tx, tz], i) => {
      const tree = new THREE.Group();
      const scale = 0.85 + (i % 3) * 0.2;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 1.3, 10), trunkMat);
      trunk.position.y = 0.65;
      trunk.castShadow = true;

      const mat = leafMats[i % leafMats.length];
      const crown1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 1), mat);
      crown1.position.set(0, 1.75, 0);
      crown1.castShadow = true;

      const crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.72, 1), mat);
      crown2.position.set(0.35, 2.25, 0.2);
      crown2.castShadow = true;

      tree.add(trunk, crown1, crown2);
      tree.scale.setScalar(scale);
      tree.position.set(tx, 0, tz);
      this.scene.add(tree);
    });
  }

  _spawnTraffic() {
    const carColors = [0xf8fafc, 0x1e293b, 0x2563eb, 0x0f766e, 0xd97706, 0x475569];
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.8 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });

    const lanes = [
      { axis: 'x', fixed: 15.7, dir: 1, speed: 4.8, start: -24 },
      { axis: 'x', fixed: 17.3, dir: -1, speed: 4.2, start: 22 },
      { axis: 'x', fixed: -15.7, dir: 1, speed: 5.1, start: -10 },
      { axis: 'x', fixed: -17.3, dir: -1, speed: 4.5, start: 14 },
      { axis: 'z', fixed: 15.7, dir: -1, speed: 4.6, start: 20 },
      { axis: 'z', fixed: 17.3, dir: 1, speed: 4.3, start: -18 }
    ];

    lanes.forEach((lane, idx) => {
      const car = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({
        color: carColors[idx % carColors.length],
        roughness: 0.25,
        metalness: 0.45
      });

      const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.42, 2.05), bodyMat);
      chassis.position.y = 0.34;
      chassis.castShadow = true;
      car.add(chassis);

      const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.36, 1.15), glassMat);
      cabin.position.set(0, 0.68, -0.08);
      car.add(cabin);

      const wheelGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.14, 12);
      wheelGeo.rotateZ(Math.PI / 2);
      [[-0.52, 0.62], [0.52, 0.62], [-0.52, -0.62], [0.52, -0.62]].forEach(([wx, wz]) => {
        const w = new THREE.Mesh(wheelGeo, wheelMat);
        w.position.set(wx, 0.18, wz);
        car.add(w);
      });

      if (lane.axis === 'x') {
        car.rotation.y = lane.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        car.position.set(lane.start, 0.08, lane.fixed);
      } else {
        car.rotation.y = lane.dir > 0 ? 0 : Math.PI;
        car.position.set(lane.fixed, 0.08, lane.start);
      }

      this.scene.add(car);
      this.cars.push({ mesh: car, ...lane });
    });
  }

  getLocalNigeriaHourDecimal() {
    try {
      const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Africa/Lagos',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      }).formatToParts(new Date());
      const hr = parseInt(parts.find((p) => p.type === 'hour')?.value || '12', 10);
      const min = parseInt(parts.find((p) => p.type === 'minute')?.value || '0', 10);
      return hr + min / 60;
    } catch {
      const d = new Date();
      return d.getHours() + d.getMinutes() / 60;
    }
  }

  setLightingMood(mode) {
    this.lightingOverride = mode;
    this.syncRealTimeEnvironment();
  }

  syncRealTimeEnvironment() {
    const hourDec = this.getLocalNigeriaHourDecimal();
    let mode = this.lightingOverride;
    if (mode === 'auto') {
      if (hourDec >= 6.25 && hourDec < 17.25) mode = 'day';
      else if (hourDec >= 17.25 && hourDec < 19.25) mode = 'dusk';
      else mode = 'night';
    }

    // Arc the directional sun/moon across the sky based on real Africa/Lagos time
    const sunTheta = ((hourDec - 6) / 12) * Math.PI;
    const sunY = Math.max(12, Math.sin(sunTheta) * 38);
    const sunX = Math.cos(sunTheta) * 32;
    this.sunLight.position.set(sunX, sunY, 20);

    if (mode === 'day') {
      this.scene.background = new THREE.Color(0xdbeafe);
      this.scene.fog = new THREE.FogExp2(0xdbeafe, 0.0075);
      this.hemiLight.color.setHex(0xf0f9ff);
      this.hemiLight.intensity = 1.0;
      this.sunLight.color.setHex(0xfffbeb);
      this.sunLight.intensity = 1.35;
      this.brainLight.intensity = 1.8;
    } else if (mode === 'dusk') {
      this.scene.background = new THREE.Color(0xfed7aa);
      this.scene.fog = new THREE.FogExp2(0xfed7aa, 0.0085);
      this.hemiLight.color.setHex(0xffedd5);
      this.hemiLight.intensity = 0.85;
      this.sunLight.color.setHex(0xf97316);
      this.sunLight.intensity = 1.25;
      this.brainLight.intensity = 2.6;
    } else {
      this.scene.background = new THREE.Color(0x0f172a);
      this.scene.fog = new THREE.FogExp2(0x0f172a, 0.0095);
      this.hemiLight.color.setHex(0x64748b);
      this.hemiLight.intensity = 0.6;
      this.sunLight.color.setHex(0x93c5fd);
      this.sunLight.intensity = 0.75;
      this.brainLight.intensity = 3.4;
    }
  }

  createRoom(rm) {
    if (this.roomMeshes[rm.id]) return;
    const group = new THREE.Group();
    const roomW = 5.4;
    const roomD = 4.6;

    const concreteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.7 });
    const timberMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 });
    const glassWallMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.45,
      roughness: 0.08
    });
    const accentTrimMat = new THREE.MeshStandardMaterial({
      color: rm.color,
      emissive: new THREE.Color(rm.color),
      emissiveIntensity: 0.35,
      roughness: 0.3
    });

    const foundation = new THREE.Mesh(new THREE.BoxGeometry(roomW, 0.22, roomD), concreteMat);
    foundation.position.y = 0.11;
    foundation.receiveShadow = true;
    foundation.castShadow = true;
    group.add(foundation);

    const trimBand = new THREE.Mesh(new THREE.BoxGeometry(roomW + 0.05, 0.09, roomD + 0.05), accentTrimMat);
    trimBand.position.y = 0.22;
    group.add(trimBand);

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(roomW, 1.85, 0.12), glassWallMat);
    backWall.position.set(0, 1.14, -roomD / 2 + 0.08);
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.85, roomD), glassWallMat);
    sideWall.position.set(-roomW / 2 + 0.08, 1.14, 0);
    group.add(backWall, sideWall);

    const backRoof = new THREE.Mesh(new THREE.BoxGeometry(roomW + 0.3, 0.14, 1.2), timberMat);
    backRoof.position.set(0, 2.1, -roomD / 2 + 0.5);
    backRoof.castShadow = true;
    group.add(backRoof);

    const deskMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.5 });
    const monitorMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: new THREE.Color(rm.color),
      emissiveIntensity: 0.3,
      roughness: 0.2
    });

    [-1.2, 1.1].forEach((dx) => {
      const desk = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.48, 0.72), deskMat);
      desk.position.set(dx, 0.45, -1.15);
      desk.castShadow = true;
      desk.receiveShadow = true;

      const monitor = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.44, 0.05), monitorMat);
      monitor.position.set(dx, 0.94, -1.32);
      group.add(desk, monitor);
    });

    // Paved Stone Walkway + Glowing Neural Conduit from Brain Core
    const dist = Math.hypot(rm.x, rm.z);
    const walkway = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, dist),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.85 })
    );
    walkway.rotation.x = -Math.PI / 2;
    walkway.rotation.z = -Math.atan2(rm.x, rm.z);
    walkway.position.set(rm.x / 2, 0.065, rm.z / 2);
    walkway.receiveShadow = true;
    this.scene.add(walkway);

    this._buildNeuralConduit(rm.id, new THREE.Vector3(rm.x, 0.35, rm.z), rm.color);

    group.position.set(rm.x, 0, rm.z);
    this.scene.add(group);
    this.roomMeshes[rm.id] = group;
  }

  ensureAgent(ag, roomsMap) {
    if (this.agentMeshes[ag.id]) return this.agentMeshes[ag.id];
    const root = new THREE.Group();

    const jacketMat = new THREE.MeshStandardMaterial({ color: ag.color || '#2563eb', roughness: 0.55 });
    const slacksMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0x8d5524, roughness: 0.5 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });

    const leftLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.46, 12), slacksMat);
    leftLeg.position.set(-0.1, 0.23, 0);
    leftLeg.castShadow = true;

    const rightLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.46, 12), slacksMat);
    rightLeg.position.set(0.1, 0.23, 0);
    rightLeg.castShadow = true;

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.17, 0.52, 16), jacketMat);
    torso.position.y = 0.7;
    torso.castShadow = true;

    const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.44, 10), jacketMat);
    leftArm.position.set(-0.24, 0.68, 0.06);
    leftArm.rotation.x = -0.35;

    const rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.44, 10), jacketMat);
    rightArm.position.set(0.24, 0.68, 0.06);
    rightArm.rotation.x = -0.35;

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 20, 20), skinMat);
    head.position.y = 1.15;
    head.castShadow = true;

    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.198, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.52),
      hairMat
    );
    hair.position.y = 1.17;

    root.add(leftLeg, rightLeg, torso, leftArm, rightArm, head, hair);

    const rm = roomsMap[ag.room] || { x: 0, z: 0 };
    const offsetIdx = Object.keys(this.agentMeshes).length % 4;
    const slotX = ag.is_subagent ? ((ag.slot || 0) - 1) * 1.35 : (offsetIdx % 2 === 0 ? -1.15 : 1.05);
    const slotZ = ag.is_subagent ? 1.1 : -0.45;
    root.position.set(rm.x + slotX, 0.22, rm.z + slotZ);

    this.scene.add(root);
    this.agentMeshes[ag.id] = root;
    return root;
  }

  removeAgentMesh(agentId) {
    const mesh = this.agentMeshes[agentId];
    if (mesh) {
      this.scene.remove(mesh);
      delete this.agentMeshes[agentId];
    }
  }

  renderFrame(now, selectedRoom, roomsMap, agentsMap) {
    const dt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;

    // Smooth frame-rate-independent damping for camera orbit, zoom, and target
    this.cameraAngle = THREE.MathUtils.damp(this.cameraAngle, this.targetCameraAngle, 8, dt);
    this.cameraRadius = THREE.MathUtils.damp(this.cameraRadius, this.targetCameraRadius, 7, dt);

    const desiredLook = new THREE.Vector3(0, 1.4, 0);
    if (selectedRoom) {
      desiredLook.set(selectedRoom.x, 0.9, selectedRoom.z);
    }
    this.lookAtTarget.lerp(desiredLook, 1 - Math.exp(-7 * dt));

    const camH = this.cameraRadius * 0.6;
    this.camera.position.x = this.lookAtTarget.x + Math.sin(this.cameraAngle) * this.cameraRadius;
    this.camera.position.z = this.lookAtTarget.z + Math.cos(this.cameraAngle) * this.cameraRadius;
    this.camera.position.y = camH;
    this.camera.lookAt(this.lookAtTarget);

    // Count active working agents globally and per room
    const allAgents = Object.values(agentsMap);
    const activeCount = allAgents.filter((a) => a.state === 'working').length;

    // Animate Sculpted 3D Brain (gentle levitation, synaptic pulse, gyro rings)
    if (this.brainFloating) {
      const pulseSpeed = activeCount > 0 ? 0.0045 : 0.002;
      const pulseWave = Math.sin(now * pulseSpeed);
      this.brainFloating.position.y = 3.25 + Math.sin(now * 0.0018) * 0.14;
      this.brainFloating.rotation.y += dt * (activeCount > 0 ? 0.35 : 0.12);
      this.gyroRing1.rotation.z += dt * 0.45;
      this.gyroRing2.rotation.x -= dt * 0.35;

      const coreScale = 1 + pulseWave * (activeCount > 0 ? 0.14 : 0.05);
      this.synapseCore.scale.setScalar(coreScale);
      this.brainMat.emissiveIntensity = (activeCount > 0 ? 0.68 : 0.32) + pulseWave * 0.2;
    }

    // Animate Neural Wires & Pulsating Energy Packets to working studios
    for (const [roomId, link] of Object.entries(this.neuralLinks)) {
      const roomWorking = allAgents.some((a) => a.room === roomId && a.state === 'working');
      const targetIntensity = roomWorking ? 0.85 + Math.sin(now * 0.006) * 0.3 : 0.12;
      link.tubeMat.emissiveIntensity = THREE.MathUtils.damp(
        link.tubeMat.emissiveIntensity,
        targetIntensity,
        6,
        dt
      );

      link.pulses.forEach((p) => {
        if (roomWorking) {
          const t = ((now * 0.00055) + p.offset) % 1;
          const pt = link.curve.getPointAt(t);
          p.mesh.position.copy(pt);
          p.mat.opacity = Math.sin(t * Math.PI) * 0.95;
          p.mesh.scale.setScalar(0.85 + Math.sin(t * Math.PI) * 0.55);
        } else {
          p.mat.opacity = THREE.MathUtils.damp(p.mat.opacity, 0, 8, dt);
        }
      });
    }

    // Smooth delta-time traffic movement
    for (const c of this.cars) {
      if (c.axis === 'x') {
        c.mesh.position.x += c.dir * c.speed * dt;
        if (c.dir > 0 && c.mesh.position.x > 27) c.mesh.position.x = -27;
        if (c.dir < 0 && c.mesh.position.x < -27) c.mesh.position.x = 27;
      } else {
        c.mesh.position.z += c.dir * c.speed * dt;
        if (c.dir > 0 && c.mesh.position.z > 27) c.mesh.position.z = -27;
        if (c.dir < 0 && c.mesh.position.z < -27) c.mesh.position.z = 27;
      }
    }

    // Smooth damped motion for agents
    for (const [id, ag] of Object.entries(agentsMap)) {
      const mesh = this.agentMeshes[id];
      if (!mesh) continue;
      const rm = roomsMap[ag.room];
      if (rm && !ag.is_subagent) {
        const targetX = rm.x + (id.length % 2 === 0 ? -1.15 : 1.05);
        const targetZ = rm.z - 0.45;
        mesh.position.x = THREE.MathUtils.damp(mesh.position.x, targetX, 5, dt);
        mesh.position.z = THREE.MathUtils.damp(mesh.position.z, targetZ, 5, dt);
      }
      const targetY =
        ag.state === 'working'
          ? 0.22 + Math.abs(Math.sin(now * 0.006)) * 0.03
          : 0.22 + Math.sin(now * 0.0025) * 0.012;
      mesh.position.y = THREE.MathUtils.damp(mesh.position.y, targetY, 8, dt);
    }

    this.renderer.render(this.scene, this.camera);
  }

  projectLabels(roomsMap, agentsMap) {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    const roomTags = [];
    const agentPills = [];

    for (const rm of Object.values(roomsMap)) {
      const mesh = this.roomMeshes[rm.id];
      if (!mesh) continue;
      const pos = mesh.position.clone();
      pos.y += 2.4;
      pos.project(this.camera);
      if (pos.z < 1) {
        const roomAgents = Object.values(agentsMap).filter((a) => a.room === rm.id);
        roomTags.push({
          id: rm.id,
          name: rm.name,
          color: rm.color,
          agentCount: roomAgents.length,
          runningCount: roomAgents.filter((a) => a.state === 'working').length,
          x: (pos.x * 0.5 + 0.5) * w,
          y: (-(pos.y * 0.5) + 0.5) * h
        });
      }
    }

    for (const ag of Object.values(agentsMap)) {
      const mesh = this.agentMeshes[ag.id];
      if (!mesh) continue;
      const pos = mesh.position.clone();
      pos.y += 1.65;
      pos.project(this.camera);
      if (pos.z < 1) {
        agentPills.push({
          id: ag.id,
          name: ag.state === 'working' ? `${ag.name} (${ag.progress}%)` : ag.name,
          color: ag.color,
          x: (pos.x * 0.5 + 0.5) * w,
          y: (-(pos.y * 0.5) + 0.5) * h
        });
      }
    }

    return { roomTags, agentPills };
  }

  resize() {
    if (!this.container) return;
    this.camera.aspect = this.container.clientWidth / this.container.clientHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
  }
}