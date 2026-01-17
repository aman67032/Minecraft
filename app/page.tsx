"use client";

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

export default function Home() {
  const mountRef = useRef<HTMLDivElement>(null);
  const [selectedBlock, setSelectedBlock] = useState<'grass' | 'dirt' | 'stone'>('grass');

  // Ref to access current selected block inside event listeners
  const selectedBlockRef = useRef(selectedBlock);
  useEffect(() => { selectedBlockRef.current = selectedBlock; }, [selectedBlock]);

  useEffect(() => {
    if (!mountRef.current) return;

    // --- SCENE SETUP ---
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87CEEB); // Sky blue
    scene.fog = new THREE.Fog(0x87CEEB, 20, 60);

    const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    // Start slightly above ground
    camera.position.set(10, 20, 10);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap; // Softer shadows
    mountRef.current.appendChild(renderer.domElement);

    // --- CONTROLS (Pointer Lock) ---
    const controls = new PointerLockControls(camera, document.body);

    // Click to lock
    const onClick = () => {
      controls.lock();
    };
    document.addEventListener('click', onClick);

    // --- LIGHTING ---
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight.position.set(50, 100, 50);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    dirLight.shadow.camera.near = 0.1;
    dirLight.shadow.camera.far = 200;
    dirLight.shadow.bias = -0.0005;
    scene.add(dirLight);

    // --- TEXTURES ---
    const loader = new THREE.TextureLoader();
    const textureLoad = (path: string) => {
      const t = loader.load(path);
      t.magFilter = THREE.NearestFilter; // Pixel art look
      t.minFilter = THREE.NearestFilter;
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };

    const textures = {
      grassTop: textureLoad('/textures/grass_top.png'),
      grassSide: textureLoad('/textures/grass_side.png'),
      dirt: textureLoad('/textures/dirt.png'),
      stone: textureLoad('/textures/stone.png'),
      logSide: textureLoad('/textures/log_side.png'),
      logTop: textureLoad('/textures/log_top.png'),
      leaves: textureLoad('/textures/leaves.png'),
    };

    // --- MATERIALS ---
    const materials = {
      grass: [
        new THREE.MeshLambertMaterial({ map: textures.grassSide }), // right
        new THREE.MeshLambertMaterial({ map: textures.grassSide }), // left
        new THREE.MeshLambertMaterial({ map: textures.grassTop }),  // top
        new THREE.MeshLambertMaterial({ map: textures.dirt }),      // bottom
        new THREE.MeshLambertMaterial({ map: textures.grassSide }), // front
        new THREE.MeshLambertMaterial({ map: textures.grassSide }), // back
      ],
      dirt: new THREE.MeshLambertMaterial({ map: textures.dirt }),
      stone: new THREE.MeshLambertMaterial({ map: textures.stone }),
      log: [
        new THREE.MeshLambertMaterial({ map: textures.logSide }), // right
        new THREE.MeshLambertMaterial({ map: textures.logSide }), // left
        new THREE.MeshLambertMaterial({ map: textures.logTop }),  // top
        new THREE.MeshLambertMaterial({ map: textures.logTop }),  // bottom
        new THREE.MeshLambertMaterial({ map: textures.logSide }), // front
        new THREE.MeshLambertMaterial({ map: textures.logSide }), // back
      ],
      leaves: new THREE.MeshLambertMaterial({ map: textures.leaves, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide }),
      highlight: new THREE.MeshBasicMaterial({ color: 0xffffff, opacity: 0.3, transparent: true, depthTest: false })
    };

    const geometry = new THREE.BoxGeometry(1, 1, 1);

    // --- WORLD GENERATION ---
    const objects: THREE.Mesh[] = [];
    const groundSize = 50;

    for (let x = -groundSize / 2; x < groundSize / 2; x++) {
      for (let z = -groundSize / 2; z < groundSize / 2; z++) {
        // Ground
        const cube = new THREE.Mesh(geometry, materials.grass);
        cube.position.set(x, 0, z);
        cube.castShadow = true;
        cube.receiveShadow = true;
        cube.userData = { isBlock: true };
        scene.add(cube);
        objects.push(cube);

        // Bedrock
        const bedrock = new THREE.Mesh(geometry, materials.stone);
        bedrock.position.set(x, -1, z);
        bedrock.receiveShadow = true;
        bedrock.userData = { isBlock: true };
        scene.add(bedrock);
        objects.push(bedrock);
      }
    }

    // --- TREE GENERATION ---
    const generateTree = (x: number, z: number) => {
      const height = Math.floor(Math.random() * 2) + 4; // 4-5 blocks tall

      // Logs
      for (let y = 1; y <= height; y++) {
        const log = new THREE.Mesh(geometry, materials.log);
        log.position.set(x, y, z);
        log.castShadow = true;
        log.receiveShadow = true;
        log.userData = { isBlock: true };
        scene.add(log);
        objects.push(log);
      }

      // Leaves
      const leavesStart = height - 2;
      const leavesEnd = height + 1;

      for (let y = leavesStart; y <= leavesEnd; y++) {
        const radius = (y === leavesEnd) ? 1 : 2; // Taper top
        for (let lx = x - radius; lx <= x + radius; lx++) {
          for (let lz = z - radius; lz <= z + radius; lz++) {
            // Skip corners for "round" look (optional)
            if (Math.abs(lx - x) === radius && Math.abs(lz - z) === radius && y !== leavesEnd) continue;

            // Don't replace log
            if (lx === x && lz === z && y < height) continue;

            const leaf = new THREE.Mesh(geometry, materials.leaves);
            leaf.position.set(lx, y, lz);
            leaf.castShadow = true;
            leaf.receiveShadow = true;
            leaf.userData = { isBlock: true };
            scene.add(leaf);
            objects.push(leaf);
          }
        }
      }
    };

    // Plant some trees
    const treeCount = 40;
    for (let i = 0; i < treeCount; i++) {
      const x = Math.floor(Math.random() * (groundSize - 4)) - (groundSize / 2 - 2);
      const z = Math.floor(Math.random() * (groundSize - 4)) - (groundSize / 2 - 2);
      generateTree(x, z);
    }

    // Rollover helper
    const rolloverMesh = new THREE.Mesh(new THREE.BoxGeometry(1.01, 1.01, 1.01), materials.highlight);
    scene.add(rolloverMesh);

    // --- PHYSICS VARIABLES ---
    const velocity = new THREE.Vector3();
    const direction = new THREE.Vector3();
    const moveState = { forward: false, backward: false, left: false, right: false, jump: false };
    let canJump = false;
    const GRAVITY = 30.0; // m/s^2
    const JUMP_FORCE = 12.0;
    const SPEED = 10.0;

    // Player collision box (approximate)
    const playerBox = new THREE.Box3();
    const playerSize = new THREE.Vector3(0.5, 1.8, 0.5); // Slightly thinner player for forgiving placement

    // --- EVENT LISTENERS ---
    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      switch (e.key.toLowerCase()) {
        case 'w': moveState.forward = true; break;
        case 'a': moveState.left = true; break;
        case 's': moveState.backward = true; break;
        case 'd': moveState.right = true; break;
        case ' ':
          if (canJump) {
            velocity.y += JUMP_FORCE;
            canJump = false;
          }
          break;
        case '1': setSelectedBlock('grass'); break;
        case '2': setSelectedBlock('dirt'); break;
        case '3': setSelectedBlock('stone'); break;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      switch (e.key.toLowerCase()) {
        case 'w': moveState.forward = false; break;
        case 'a': moveState.left = false; break;
        case 's': moveState.backward = false; break;
        case 'd': moveState.right = false; break;
      }
    };

    const raycaster = new THREE.Raycaster();
    const center = new THREE.Vector2(0, 0); // Raycast from center of screen

    const onMouseDown = (e: MouseEvent) => {
      if (!controls.isLocked) return;

      raycaster.setFromCamera(center, camera);
      raycaster.far = 6; // Reach distance
      const intersects = raycaster.intersectObjects(objects, false);

      if (intersects.length > 0) {
        const intersect = intersects[0];

        if (e.button === 0) { // Left Click -> Remove (Minecraft Style)
          if (intersect.object.userData.isBlock) {
            scene.remove(intersect.object);
            objects.splice(objects.indexOf(intersect.object as THREE.Mesh), 1);
          }
        } else if (e.button === 2) { // Right Click -> Place (Minecraft Style)
          const s = selectedBlockRef.current;
          let mat;
          if (s === 'grass') mat = materials.grass;
          else if (s === 'dirt') mat = materials.dirt;
          else mat = materials.stone;

          const voxel = new THREE.Mesh(geometry, mat);
          if (intersect.face) {
            voxel.position.copy(intersect.object.position).add(intersect.face.normal);

            // Simple collision check to prevent placing block inside player
            const voxelBox = new THREE.Box3().setFromObject(voxel);
            // Update player box
            playerBox.setFromCenterAndSize(camera.position.clone().sub(new THREE.Vector3(0, 1.6, 0).divideScalar(2)), playerSize); // approx centered
            // Actually, camera is at eye level (approx 1.6m height)
            // Player Position (feet) = camera.position.y - 1.6
            const feetPos = camera.position.clone();
            feetPos.y -= 1.6;
            playerBox.setFromCenterAndSize(feetPos.add(new THREE.Vector3(0, 0.9, 0)), playerSize);

            if (!voxelBox.intersectsBox(playerBox)) {
              voxel.castShadow = true;
              voxel.receiveShadow = true;
              voxel.userData = { isBlock: true };
              scene.add(voxel);
              objects.push(voxel);
            }
          }
        }
      }
    };

    // --- ANIMATION LOOP ---
    const clock = new THREE.Clock();

    const animate = () => {
      requestAnimationFrame(animate);

      const delta = Math.min(clock.getDelta(), 0.1);

      if (controls.isLocked) {
        // Physics
        velocity.x -= velocity.x * 10.0 * delta;
        velocity.z -= velocity.z * 10.0 * delta;
        velocity.y -= GRAVITY * delta; // Gravity

        direction.z = Number(moveState.forward) - Number(moveState.backward);
        direction.x = Number(moveState.right) - Number(moveState.left);
        direction.normalize(); // consistent speed in all directions

        if (moveState.forward || moveState.backward) velocity.z -= direction.z * SPEED * 8.0 * delta; // higher accel
        if (moveState.left || moveState.right) velocity.x -= direction.x * SPEED * 8.0 * delta;

        controls.moveRight(-velocity.x * delta);
        controls.moveForward(-velocity.z * delta);

        camera.position.y += velocity.y * delta; // Apply gravity

        // Collision Detection (Naive - floor only for now plus walls ideally)
        // For a prototype, simply preventing falling through ground < 0
        // Better: Raycast down / Box collision

        // Safety net
        if (camera.position.y < -10) {
          velocity.y = 0;
          camera.position.set(10, 20, 10);
        }

        // Raycast down for ground collision
        const rayDown = new THREE.Raycaster(camera.position, new THREE.Vector3(0, -1, 0), 0, 1.8);
        const intersectsDown = rayDown.intersectObjects(objects);

        if (intersectsDown.length > 0) {
          const dist = intersectsDown[0].distance;
          // 1.6 eye height. 
          if (velocity.y < 0 && dist < 1.65) {
            velocity.y = Math.max(0, velocity.y);
            camera.position.y = intersectsDown[0].point.y + 1.6;
            canJump = true;
          }
        }
      }

      // Update highlight
      raycaster.setFromCamera(center, camera);
      raycaster.far = 6;
      const intersects = raycaster.intersectObjects(objects, false);
      if (intersects.length > 0 && controls.isLocked) {
        const intersect = intersects[0];
        if (intersect.face) {
          rolloverMesh.visible = true;
          rolloverMesh.position.copy(intersect.object.position).add(intersect.face.normal);
        }
      } else {
        rolloverMesh.visible = false;
      }

      renderer.render(scene, camera);
    };

    animate();

    const mount = mountRef.current;

    // cleanup
    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousedown', onMouseDown);

    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('click', onClick);
      if (mount) mount.removeChild(renderer.domElement);
      renderer.dispose();
      controls.dispose();
    };
  }, []);

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden' }}>
      <div id="ui-overlay">
        <h3>Minecraft-Advance</h3>
        <p><strong>Click to Play</strong> (ESC to Exit)</p>
        <p><strong>WASD</strong> Move | <strong>SPACE</strong> Jump</p>
        <p><strong>L-Click</strong> Break | <strong>R-Click</strong> Place</p>
      </div>

      {/* Crosshair */}
      <div style={{
        position: 'absolute', top: '50%', left: '50%', width: '20px', height: '20px',
        transform: 'translate(-50%, -50%)', pointerEvents: 'none', zIndex: 20
      }}>
        <svg width="20" height="20" viewBox="0 0 20 20">
          <line x1="10" y1="0" x2="10" y2="20" stroke="white" strokeWidth="2" style={{ mixBlendMode: 'difference' }} />
          <line x1="0" y1="10" x2="20" y2="10" stroke="white" strokeWidth="2" style={{ mixBlendMode: 'difference' }} />
        </svg>
      </div>

      {/* Hotbar */}
      <div style={{
        position: 'absolute', bottom: '10px', left: '50%', transform: 'translateX(-50%)',
        display: 'flex', gap: '5px', background: 'rgba(0,0,0,0.5)', padding: '5px', borderRadius: '5px', pointerEvents: 'none'
      }}>
        {['grass', 'dirt', 'stone'].map((block, i) => (
          <div key={block} style={{
            width: '40px', height: '40px', border: selectedBlock === block ? '3px solid white' : '1px solid gray',
            background: block === 'grass' ? '#4caf50' : block === 'dirt' ? '#795548' : '#9e9e9e',
            display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 'bold'
          }}>
            {i + 1}
          </div>
        ))}
      </div>

      <div ref={mountRef} />
    </div>
  );
}
