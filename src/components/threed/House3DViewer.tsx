import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Project, Room, FlooringType } from '../../types';
import { 
  Sun, Moon, Sunset, Layers, Eye, Compass, 
  Rotate3d, ChevronDown, ChevronUp, Navigation, ZoomIn, ZoomOut
} from 'lucide-react';

interface House3DViewerProps {
  project: Project;
}

export const House3DViewer: React.FC<House3DViewerProps> = ({ project }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const houseGroupRef = useRef<THREE.Group | null>(null);
  const floorGroupsRef = useRef<THREE.Group[]>([]);

  // UI state
  const [explodedGap, setExplodedGap] = useState<number>(0);
  const [showAllFloors, setShowAllFloors] = useState<boolean>(true);
  const [lightingPreset, setLightingPreset] = useState<'day' | 'sunset' | 'night'>('day');
  const [isDockCollapsed, setIsDockCollapsed] = useState<boolean>(false);
  const [cameraView, setCameraView] = useState<'perspective' | 'top_down' | 'isometric'>('perspective');

  // Key light references to tweak on preset change
  const dirLightRef = useRef<THREE.DirectionalLight | null>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight | null>(null);

  // Setup Three.js Scene
  useEffect(() => {
    if (!mountRef.current) return;

    // Detect software WebGL as per Three.js skill
    const isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return false;
      }
    })();

    const width = mountRef.current.clientWidth;
    const height = mountRef.current.clientHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0b1120');
    scene.fog = new THREE.FogExp2('#0b1120', 0.005);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.5, 500);
    camera.position.set(50, 45, 65);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    mountRef.current.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.05;
    controls.maxPolarAngle = Math.PI / 2 - 0.02; // prevent going below ground
    controls.minDistance = 10;
    controls.maxDistance = 250;
    controls.target.set(project.plot.width / 2, 5, project.plot.length / 2);
    controlsRef.current = controls;

    // Lighting rig
    const hemiLight = new THREE.HemisphereLight('#93c5fd', '#1e293b', 0.85);
    scene.add(hemiLight);
    hemiLightRef.current = hemiLight;

    const dirLight = new THREE.DirectionalLight('#fffbeb', 1.8);
    dirLight.position.set(45, 70, 40);
    dirLight.castShadow = !isSoftwareGl;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    dirLight.shadow.camera.near = 10;
    dirLight.shadow.camera.far = 200;
    dirLight.shadow.camera.left = -60;
    dirLight.shadow.camera.right = 60;
    dirLight.shadow.camera.top = 60;
    dirLight.shadow.camera.bottom = -60;
    dirLight.shadow.bias = -0.0005;
    scene.add(dirLight);
    dirLightRef.current = dirLight;

    // Ground Plot Base
    const groundGeom = new THREE.PlaneGeometry(350, 350);
    const groundMat = new THREE.MeshStandardMaterial({
      color: '#0f172a',
      roughness: 0.9,
      metalness: 0.1
    });
    const ground = new THREE.Mesh(groundGeom, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.05;
    ground.receiveShadow = !isSoftwareGl;
    scene.add(ground);

    // Site Grid on Ground
    const grid = new THREE.GridHelper(200, 50, '#3b82f6', '#1e293b');
    grid.position.y = 0.01;
    scene.add(grid);

    // Main House Group
    const houseGroup = new THREE.Group();
    scene.add(houseGroup);
    houseGroupRef.current = houseGroup;

    // Animation frame loop
    let frameId = 0;
    const animate = () => {
      frameId = requestAnimationFrame(animate);
      if (controlsRef.current) {
        controlsRef.current.update();
      }
      renderer.render(scene, camera);
    };
    animate();

    // Resize handler
    const handleResize = () => {
      if (!mountRef.current || !rendererRef.current || !cameraRef.current) return;
      const nw = mountRef.current.clientWidth;
      const nh = mountRef.current.clientHeight;
      cameraRef.current.aspect = nw / nh;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(nw, nh);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(frameId);
      controls.dispose();
      renderer.dispose();
      if (mountRef.current && renderer.domElement) {
        mountRef.current.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Procedural Materials Cache
  const getFlooringMaterial = (type: FlooringType) => {
    switch (type) {
      case 'hardwood':
        return new THREE.MeshStandardMaterial({ color: '#854d0e', roughness: 0.35, metalness: 0.05 });
      case 'marble':
        return new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.18, metalness: 0.1 });
      case 'ceramic_tile':
        return new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.25, metalness: 0.05 });
      case 'slate':
        return new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.75, metalness: 0.2 });
      default:
        return new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.4 });
    }
  };

  // Build Procedural 3D Furniture Composite Group
  const create3DFurnitureMesh = (type: string, w: number, h: number): THREE.Group => {
    const group = new THREE.Group();

    if (type === 'bed') {
      // 1. Bed Frame & Mattress
      const frameGeom = new THREE.BoxGeometry(w, 1.2, h);
      const frameMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.6 });
      const frame = new THREE.Mesh(frameGeom, frameMat);
      frame.position.y = 0.6;
      frame.castShadow = true;
      group.add(frame);

      // 2. Mattress
      const mattressGeom = new THREE.BoxGeometry(w * 0.95, 0.8, h * 0.95);
      const mattressMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.8 });
      const mattress = new THREE.Mesh(mattressGeom, mattressMat);
      mattress.position.y = 1.3;
      mattress.castShadow = true;
      group.add(mattress);

      // 3. Headboard
      const headGeom = new THREE.BoxGeometry(w, 2.8, 0.4);
      const headMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.5 });
      const head = new THREE.Mesh(headGeom, headMat);
      head.position.set(0, 1.4, -h / 2 + 0.2);
      head.castShadow = true;
      group.add(head);

      // 4. Pillows
      const pillowGeom = new THREE.BoxGeometry(w * 0.35, 0.35, h * 0.25);
      const pillowMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.9 });
      const p1 = new THREE.Mesh(pillowGeom, pillowMat);
      p1.position.set(-w * 0.25, 1.75, -h * 0.25);
      const p2 = p1.clone();
      p2.position.x = w * 0.25;
      group.add(p1, p2);
    } else if (type === 'sofa') {
      // Sofa Base
      const baseGeom = new THREE.BoxGeometry(w, 1.2, h);
      const sofaMat = new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.7 });
      const base = new THREE.Mesh(baseGeom, sofaMat);
      base.position.y = 0.6;
      base.castShadow = true;
      group.add(base);

      // Backrest
      const backGeom = new THREE.BoxGeometry(w, 1.8, h * 0.28);
      const back = new THREE.Mesh(backGeom, sofaMat);
      back.position.set(0, 1.4, -h / 2 + h * 0.14);
      back.castShadow = true;
      group.add(back);

      // Armrests
      const armGeom = new THREE.BoxGeometry(w * 0.15, 1.6, h);
      const leftArm = new THREE.Mesh(armGeom, sofaMat);
      leftArm.position.set(-w / 2 + w * 0.075, 1.1, 0);
      const rightArm = leftArm.clone();
      rightArm.position.x = w / 2 - w * 0.075;
      group.add(leftArm, rightArm);
    } else if (type === 'dining_table') {
      // Tabletop
      const topGeom = new THREE.BoxGeometry(w, 0.35, h);
      const tableMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.3 });
      const top = new THREE.Mesh(topGeom, tableMat);
      top.position.y = 2.4;
      top.castShadow = true;
      group.add(top);

      // 4 Legs
      const legGeom = new THREE.CylinderGeometry(0.18, 0.14, 2.3);
      const legMat = new THREE.MeshStandardMaterial({ color: '#451a03', roughness: 0.5 });
      const positions = [
        [-w * 0.42, 1.15, -h * 0.42],
        [w * 0.42, 1.15, -h * 0.42],
        [-w * 0.42, 1.15, h * 0.42],
        [w * 0.42, 1.15, h * 0.42]
      ];
      positions.forEach(([x, y, z]) => {
        const leg = new THREE.Mesh(legGeom, legMat);
        leg.position.set(x, y, z);
        leg.castShadow = true;
        group.add(leg);
      });
    } else if (type === 'kitchen_counter') {
      // Counter Base
      const cntrGeom = new THREE.BoxGeometry(w, 2.6, h);
      const cntrMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.5 });
      const base = new THREE.Mesh(cntrGeom, cntrMat);
      base.position.y = 1.3;
      base.castShadow = true;
      group.add(base);

      // Granite Top
      const topGeom = new THREE.BoxGeometry(w * 1.02, 0.25, h * 1.02);
      const topMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.15, metalness: 0.2 });
      const top = new THREE.Mesh(topGeom, topMat);
      top.position.y = 2.65;
      group.add(top);
    } else if (type === 'car') {
      // Car Body
      const bodyGeom = new THREE.BoxGeometry(w, 2.2, h);
      const bodyMat = new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.2, metalness: 0.8 });
      const body = new THREE.Mesh(bodyGeom, bodyMat);
      body.position.y = 1.4;
      body.castShadow = true;
      group.add(body);

      // Cabin Glass
      const cabinGeom = new THREE.BoxGeometry(w * 0.85, 1.6, h * 0.55);
      const glassMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.1, metalness: 0.9 });
      const cabin = new THREE.Mesh(cabinGeom, glassMat);
      cabin.position.set(0, 2.6, 0);
      cabin.castShadow = true;
      group.add(cabin);
    } else if (type === 'toilet') {
      const tankGeom = new THREE.BoxGeometry(w * 0.9, 2.2, h * 0.35);
      const porcelainMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.1 });
      const tank = new THREE.Mesh(tankGeom, porcelainMat);
      tank.position.set(0, 1.1, -h * 0.3);
      const bowlGeom = new THREE.CylinderGeometry(w * 0.4, w * 0.35, 1.3, 16);
      const bowl = new THREE.Mesh(bowlGeom, porcelainMat);
      bowl.position.set(0, 0.65, h * 0.15);
      group.add(tank, bowl);
    }

    return group;
  };

  // Re-generate full 3D house structure when project changes
  useEffect(() => {
    if (!houseGroupRef.current) return;
    const houseGroup = houseGroupRef.current;

    // Clear existing meshes
    while (houseGroup.children.length > 0) {
      const obj = houseGroup.children[0];
      houseGroup.remove(obj);
    }
    floorGroupsRef.current = [];

    const wallHeight = 9.5; // feet
    const wallThick = 0.75; // 9 inches

    // Shared Wall Materials
    const extWallMat = new THREE.MeshStandardMaterial({
      color: '#f1f5f9', // crisp white/off-white architectural stucco
      roughness: 0.7,
      metalness: 0.05
    });

    const intWallMat = new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      roughness: 0.75,
      metalness: 0.05
    });

    const windowGlassMat = new THREE.MeshPhysicalMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.45,
      roughness: 0.1,
      metalness: 0.1,
      transmission: 0.65,
      ior: 1.5
    });

    const windowFrameMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.4
    });

    // Generate each floor
    project.floors.forEach((floor, fIdx) => {
      // If single floor mode active, only render the active floor
      if (!showAllFloors && floor.floorNumber !== project.activeFloorNumber) {
        return;
      }

      const floorGroup = new THREE.Group();
      const baseElev = fIdx * (wallHeight + 1.2) + fIdx * explodedGap;
      floorGroup.position.y = baseElev;

      // 1. Plinth / Floor Slab
      const slabGeom = new THREE.BoxGeometry(project.plot.width, 0.8, project.plot.length);
      const slabMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.8 });
      const slab = new THREE.Mesh(slabGeom, slabMat);
      slab.position.set(project.plot.width / 2, 0.4, project.plot.length / 2);
      slab.receiveShadow = true;
      floorGroup.add(slab);

      // 2. Room Floor Finishes
      floor.rooms.forEach(room => {
        const floorMeshGeom = new THREE.PlaneGeometry(room.width, room.height);
        const floorMat = getFlooringMaterial(room.flooring);
        const floorMesh = new THREE.Mesh(floorMeshGeom, floorMat);
        floorMesh.rotation.x = -Math.PI / 2;
        floorMesh.position.set(room.x + room.width / 2, 0.82, room.y + room.height / 2);
        floorMesh.receiveShadow = true;
        floorGroup.add(floorMesh);

        // 3. Walls for Room
        // Top Wall
        const topWallGeom = new THREE.BoxGeometry(room.width, wallHeight, wallThick);
        const topWall = new THREE.Mesh(topWallGeom, extWallMat);
        topWall.position.set(room.x + room.width / 2, wallHeight / 2 + 0.8, room.y);
        topWall.castShadow = true;
        topWall.receiveShadow = true;
        floorGroup.add(topWall);

        // Bottom Wall
        const btmWallGeom = new THREE.BoxGeometry(room.width, wallHeight, wallThick);
        const btmWall = new THREE.Mesh(btmWallGeom, extWallMat);
        btmWall.position.set(room.x + room.width / 2, wallHeight / 2 + 0.8, room.y + room.height);
        btmWall.castShadow = true;
        btmWall.receiveShadow = true;
        floorGroup.add(btmWall);

        // Left Wall
        const leftWallGeom = new THREE.BoxGeometry(wallThick, wallHeight, room.height);
        const leftWall = new THREE.Mesh(leftWallGeom, intWallMat);
        leftWall.position.set(room.x, wallHeight / 2 + 0.8, room.y + room.height / 2);
        leftWall.castShadow = true;
        leftWall.receiveShadow = true;
        floorGroup.add(leftWall);

        // Right Wall
        const rightWallGeom = new THREE.BoxGeometry(wallThick, wallHeight, room.height);
        const rightWall = new THREE.Mesh(rightWallGeom, intWallMat);
        rightWall.position.set(room.x + room.width, wallHeight / 2 + 0.8, room.y + room.height / 2);
        rightWall.castShadow = true;
        rightWall.receiveShadow = true;
        floorGroup.add(rightWall);

        // Windows 3D Elements
        room.windows.forEach(win => {
          let wx = room.x;
          let wy = wallHeight * 0.5 + 0.8;
          let wz = room.y;
          let isHoriz = true;

          if (win.wall === 'top') {
            wx = room.x + win.position + win.width / 2;
            wz = room.y;
          } else if (win.wall === 'bottom') {
            wx = room.x + win.position + win.width / 2;
            wz = room.y + room.height;
          } else if (win.wall === 'left') {
            wx = room.x;
            wz = room.y + win.position + win.width / 2;
            isHoriz = false;
          } else {
            wx = room.x + room.width;
            wz = room.y + win.position + win.width / 2;
            isHoriz = false;
          }

          // Window Glass
          const winGeom = isHoriz
            ? new THREE.BoxGeometry(win.width, 4.5, 0.4)
            : new THREE.BoxGeometry(0.4, 4.5, win.width);
          const winMesh = new THREE.Mesh(winGeom, windowGlassMat);
          winMesh.position.set(wx, wy, wz);
          floorGroup.add(winMesh);

          // Window Frame
          const frameGeom = isHoriz
            ? new THREE.BoxGeometry(win.width * 1.05, 4.7, 0.6)
            : new THREE.BoxGeometry(0.6, 4.7, win.width * 1.05);
          const frameMesh = new THREE.Mesh(frameGeom, windowFrameMat);
          frameMesh.position.set(wx, wy, wz);
          floorGroup.add(frameMesh);
        });

        // 3D Furniture in Room
        room.furniture.forEach(furn => {
          const furnMesh = create3DFurnitureMesh(furn.type, furn.width, furn.height);
          furnMesh.position.set(
            room.x + furn.x + furn.width / 2,
            0.82,
            room.y + furn.y + furn.height / 2
          );
          if (furn.rotation) {
            furnMesh.rotation.y = (furn.rotation * Math.PI) / 180;
          }
          floorGroup.add(furnMesh);
        });
      });

      houseGroup.add(floorGroup);
      floorGroupsRef.current.push(floorGroup);
    });

    // Re-center controls target
    if (controlsRef.current) {
      controlsRef.current.target.set(project.plot.width / 2, 5, project.plot.length / 2);
    }
  }, [project, showAllFloors, explodedGap]);

  // Lighting Preset Switcher
  useEffect(() => {
    if (!dirLightRef.current || !hemiLightRef.current || !sceneRef.current) return;
    const dir = dirLightRef.current;
    const hemi = hemiLightRef.current;
    const scene = sceneRef.current;

    if (lightingPreset === 'day') {
      scene.background = new THREE.Color('#0b1120');
      scene.fog = new THREE.FogExp2('#0b1120', 0.005);
      dir.color.set('#fffbeb');
      dir.intensity = 1.8;
      dir.position.set(45, 70, 40);
      hemi.color.set('#93c5fd');
      hemi.groundColor.set('#1e293b');
      hemi.intensity = 0.85;
    } else if (lightingPreset === 'sunset') {
      scene.background = new THREE.Color('#1c1326');
      scene.fog = new THREE.FogExp2('#1c1326', 0.006);
      dir.color.set('#f97316');
      dir.intensity = 2.4;
      dir.position.set(65, 30, 50);
      hemi.color.set('#fdba74');
      hemi.groundColor.set('#31103f');
      hemi.intensity = 0.7;
    } else {
      // Night / Architectural Twilight
      scene.background = new THREE.Color('#030712');
      scene.fog = new THREE.FogExp2('#030712', 0.008);
      dir.color.set('#60a5fa');
      dir.intensity = 0.45;
      dir.position.set(20, 60, 30);
      hemi.color.set('#1e1b4b');
      hemi.groundColor.set('#030712');
      hemi.intensity = 0.4;
    }
  }, [lightingPreset]);

  // Camera presets
  const applyCameraView = (view: 'perspective' | 'top_down' | 'isometric') => {
    if (!cameraRef.current || !controlsRef.current) return;
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    const cx = project.plot.width / 2;
    const cz = project.plot.length / 2;

    setCameraView(view);
    if (view === 'top_down') {
      cam.position.set(cx, 110, cz + 0.01);
      ctrl.target.set(cx, 0, cz);
    } else if (view === 'isometric') {
      cam.position.set(cx + 60, 55, cz + 60);
      ctrl.target.set(cx, 5, cz);
    } else {
      cam.position.set(cx + 40, 38, cz + 50);
      ctrl.target.set(cx, 5, cz);
    }
    ctrl.update();
  };

  return (
    <div className="relative w-full h-full flex flex-col bg-slate-950 overflow-hidden select-none">
      {/* 3D WebGL Canvas Mount */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Top Left Spec Badge */}
      <div className="absolute top-4 left-4 bg-slate-900/90 backdrop-blur border border-slate-800 p-3 rounded-lg shadow-xl pointer-events-none z-10 flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <Rotate3d className="w-4 h-4 text-blue-400" />
          <span className="font-semibold text-white text-sm">Interactive 3D BIM Model</span>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-400 font-mono">
          <span>{project.plot.width}' × {project.plot.length}'</span>
          <span>·</span>
          <span>{project.floors.length} Floor{project.floors.length > 1 ? 's' : ''}</span>
          <span>·</span>
          <span className="text-blue-400">{lightingPreset.toUpperCase()} LIGHT</span>
        </div>
      </div>

      {/* Camera View Switcher Buttons (Top Right) */}
      <div className="absolute top-4 right-4 flex items-center gap-1.5 bg-slate-900/90 backdrop-blur p-1 rounded-lg border border-slate-800 shadow-xl z-10">
        <button
          onClick={() => applyCameraView('perspective')}
          className={`px-3 py-1.5 rounded text-xs font-medium transition-colors ${
            cameraView === 'perspective' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
          }`}
        >
          Perspective
        </button>
        <button
          onClick={() => applyCameraView('top_down')}
          className={`px-3 py-1.5 rounded text-xs font-medium transition-colors ${
            cameraView === 'top_down' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
          }`}
        >
          Top Cutaway
        </button>
        <button
          onClick={() => applyCameraView('isometric')}
          className={`px-3 py-1.5 rounded text-xs font-medium transition-colors ${
            cameraView === 'isometric' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
          }`}
        >
          Isometric
        </button>
      </div>

      {/* Mandatory Collapsible Bottom Control Dock (Zero Viewport Occlusion as per Three.js skill) */}
      <div
        className={`absolute bottom-4 left-1/2 -translate-x-1/2 w-[92%] max-w-3xl transition-transform duration-300 z-20 ${
          isDockCollapsed ? 'translate-y-[calc(100%-36px)]' : 'translate-y-0'
        }`}
      >
        {/* Toggle Collapse Bar */}
        <div className="flex justify-center -mb-2">
          <button
            onClick={() => setIsDockCollapsed(!isDockCollapsed)}
            className="bg-slate-900/95 backdrop-blur border border-slate-700/80 hover:bg-slate-800 text-slate-300 px-4 py-1 rounded-t-lg text-xs font-medium flex items-center gap-1.5 shadow-lg"
          >
            {isDockCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5 text-blue-400" />
                <span>Show 3D Studio Controls</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                <span>Hide Controls</span>
              </>
            )}
          </button>
        </div>

        {/* Dock Controls Body */}
        <div className="bg-slate-900/95 backdrop-blur border border-slate-800/90 rounded-2xl p-4 shadow-2xl flex flex-wrap items-center justify-between gap-4">
          {/* 1. Exploded Floor Separation Slider */}
          {project.floors.length > 1 && (
            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-300 font-medium whitespace-nowrap">
                Exploded View:
              </span>
              <input
                type="range"
                min="0"
                max="25"
                step="1"
                value={explodedGap}
                onChange={(e) => setExplodedGap(parseFloat(e.target.value))}
                className="w-28 accent-blue-500 cursor-pointer"
              />
              <span className="text-xs font-mono text-blue-400 w-8">
                +{explodedGap}'
              </span>
            </div>
          )}

          {/* 2. Floor View Mode */}
          <div className="flex items-center gap-1.5 bg-slate-800/80 p-1 rounded-lg border border-slate-700">
            <button
              onClick={() => setShowAllFloors(true)}
              className={`px-2.5 py-1 rounded text-xs transition-colors ${
                showAllFloors ? 'bg-blue-600 text-white font-medium' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              All Floors Stacked
            </button>
            <button
              onClick={() => setShowAllFloors(false)}
              className={`px-2.5 py-1 rounded text-xs transition-colors ${
                !showAllFloors ? 'bg-blue-600 text-white font-medium' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Active Floor Only
            </button>
          </div>

          {/* 3. Lighting Presets */}
          <div className="flex items-center gap-1 bg-slate-800/80 p-1 rounded-lg border border-slate-700">
            <button
              onClick={() => setLightingPreset('day')}
              className={`p-1.5 rounded transition-colors flex items-center gap-1 text-xs ${
                lightingPreset === 'day' ? 'bg-amber-500/20 text-amber-300 font-medium' : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Sunny Daylight"
            >
              <Sun className="w-3.5 h-3.5" />
              <span>Day</span>
            </button>
            <button
              onClick={() => setLightingPreset('sunset')}
              className={`p-1.5 rounded transition-colors flex items-center gap-1 text-xs ${
                lightingPreset === 'sunset' ? 'bg-orange-500/20 text-orange-300 font-medium' : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Golden Sunset"
            >
              <Sunset className="w-3.5 h-3.5" />
              <span>Sunset</span>
            </button>
            <button
              onClick={() => setLightingPreset('night')}
              className={`p-1.5 rounded transition-colors flex items-center gap-1 text-xs ${
                lightingPreset === 'night' ? 'bg-blue-500/20 text-blue-300 font-medium' : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Architectural Twilight"
            >
              <Moon className="w-3.5 h-3.5" />
              <span>Twilight</span>
            </button>
          </div>

          {/* 4. Controls Tip */}
          <div className="text-[11px] text-slate-400 flex items-center gap-2">
            <span>Left Click + Drag to Orbit</span>
            <span>·</span>
            <span>Right Click to Pan</span>
            <span>·</span>
            <span>Scroll to Zoom</span>
          </div>
        </div>
      </div>
    </div>
  );
};
