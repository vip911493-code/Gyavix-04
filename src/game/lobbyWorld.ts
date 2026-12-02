import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';

const _vec3 = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _color = new THREE.Color();

export interface LobbyShowcaseWorld {
  group: THREE.Group;
  update: (totalTime: number) => void;
  dispose: () => void;
}

interface BobbingPlatform {
  group: THREE.Group;
  baseY: number;
  amp: number;
  speed: number;
  phase: number;
}

interface ObeliskSlot {
  group: THREE.Group;
  core: THREE.Mesh;
  ring: THREE.Mesh;
  baseY: number;
  phase: number;
}

interface MoteSlot {
  radius: number;
  angle: number;
  speed: number;
  yProgress: number;
  yRate: number;
  scale: number;
}

interface CrystalSlot {
  x: number;
  baseY: number;
  z: number;
  scale: number;
  spinSpeed: number;
  bobSpeed: number;
  phase: number;
}

interface CloudSlot {
  baseX: number;
  baseY: number;
  baseZ: number;
  scaleX: number;
  scaleY: number;
  speed: number;
  phase: number;
  rotZ: number;
}

interface TrafficSlot {
  x0: number;
  y: number;
  z: number;
  speed: number;
  scaleX: number;
}

function createExoplanetTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const oceanGrad = ctx.createLinearGradient(0, 0, 0, 256);
  oceanGrad.addColorStop(0, '#dbeafe');
  oceanGrad.addColorStop(0.14, '#1e3a8a');
  oceanGrad.addColorStop(0.5, '#092e54');
  oceanGrad.addColorStop(0.86, '#1e1b4b');
  oceanGrad.addColorStop(1, '#e0e7ff');
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, 512, 256);

  // Illuminated landmasses & glowing atmospheric bands
  ctx.fillStyle = 'rgba(56, 189, 248, 0.36)';
  for (let i = 0; i < 38; i++) {
    const cx = (i * 47 + 29) % 512;
    const cy = 42 + ((i * 31) % 172);
    const rx = 18 + (i % 5) * 14;
    const ry = 9 + (i % 4) * 8;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, (i % 6) * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Luminous violet-cyan energy storm continents
  ctx.fillStyle = 'rgba(139, 92, 246, 0.28)';
  for (let i = 0; i < 20; i++) {
    const cx = (i * 73 + 60) % 512;
    const cy = 54 + ((i * 43) % 146);
    ctx.beginPath();
    ctx.ellipse(cx, cy, 24 + (i % 3) * 12, 9 + (i % 3) * 5, i * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // City nightside lights speckles
  ctx.fillStyle = 'rgba(186, 230, 253, 0.52)';
  for (let i = 0; i < 90; i++) {
    const lx = (i * 89 + 17) % 512;
    const ly = 48 + ((i * 53) % 160);
    ctx.fillRect(lx, ly, 2, 1.5);
  }

  // Swirling stratospheric cloud bands
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.44)';
  for (let i = 0; i < 24; i++) {
    ctx.lineWidth = 1.8 + (i % 3) * 1.4;
    const y = 24 + ((i * 19) % 208);
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 512; x += 32) {
      ctx.lineTo(x, y + Math.sin(x * 0.03 + i) * 7);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

function createCityFacadeTextures(): {
  albedoMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const albedo = document.createElement('canvas');
  albedo.width = 256;
  albedo.height = 512;
  const actx = albedo.getContext('2d')!;

  const emissive = document.createElement('canvas');
  emissive.width = 256;
  emissive.height = 512;
  const ectx = emissive.getContext('2d')!;

  actx.fillStyle = '#0e172a';
  actx.fillRect(0, 0, 256, 512);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, 256, 512);

  // Vertical structural ribs
  for (let x = 0; x < 256; x += 32) {
    actx.fillStyle = '#18243f';
    actx.fillRect(x, 0, 6, 512);
    actx.fillStyle = '#080e1d';
    actx.fillRect(x + 6, 0, 2, 512);
  }

  // Lit futuristic window bays + neon floor trims
  const cols = 16;
  const rows = 44;
  for (let r = 0; r < rows; r++) {
    const y = r * 11 + 8;
    const isBandRow = r % 9 === 0;
    if (isBandRow) {
      const bandHex = r % 18 === 0 ? '#22d3ee' : '#a855f7';
      ectx.fillStyle = bandHex;
      ectx.fillRect(0, y - 2, 256, 2.5);
      actx.fillStyle = bandHex;
      actx.fillRect(0, y - 2, 256, 2.5);
    }

    for (let c = 0; c < cols; c++) {
      const seed = (r * 37 + c * 19) % 100;
      if (seed < 42) continue;
      const wx = c * 16 + 8;
      if (wx % 32 < 8) continue;

      const color =
        seed > 88
          ? '#e0f2fe'
          : seed > 72
            ? '#38bdf8'
            : seed > 58
              ? '#c084fc'
              : '#7dd3fc';
      const alpha = seed > 85 ? 0.95 : 0.62;
      ectx.globalAlpha = alpha;
      ectx.fillStyle = color;
      ectx.fillRect(wx, y, 7, 5);
      actx.globalAlpha = alpha * 0.85;
      actx.fillStyle = color;
      actx.fillRect(wx, y, 7, 5);
    }
  }
  ectx.globalAlpha = 1;
  actx.globalAlpha = 1;

  const albedoMap = new THREE.CanvasTexture(albedo);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.wrapS = THREE.RepeatWrapping;
  albedoMap.wrapT = THREE.RepeatWrapping;

  const emissiveMap = new THREE.CanvasTexture(emissive);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.wrapS = THREE.RepeatWrapping;
  emissiveMap.wrapT = THREE.RepeatWrapping;

  return { albedoMap, emissiveMap };
}

function createReflectiveDeckTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createRadialGradient(256, 256, 18, 256, 256, 256);
  bg.addColorStop(0, '#132746');
  bg.addColorStop(0.45, '#0b1830');
  bg.addColorStop(1, '#071022');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);

  // Precision radial holographic circles & calibration ticks
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.34)';
  ctx.lineWidth = 2;
  for (const r of [64, 118, 178, 232]) {
    ctx.beginPath();
    ctx.arc(256, 256, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(167, 139, 250, 0.28)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const r0 = i % 3 === 0 ? 72 : 155;
    const r1 = 238;
    ctx.beginPath();
    ctx.moveTo(256 + Math.cos(a) * r0, 256 + Math.sin(a) * r0);
    ctx.lineTo(256 + Math.cos(a) * r1, 256 + Math.sin(a) * r1);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoftShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  g.addColorStop(0, 'rgba(2, 6, 18, 0.8)');
  g.addColorStop(0.5, 'rgba(5, 10, 26, 0.38)');
  g.addColorStop(1, 'rgba(5, 10, 26, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGalaxySkyboxShader(): {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
} {
  const geo = new THREE.SphereGeometry(118, 36, 24);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      uniform float uTime;

      float hash3(vec3 p) {
        p = fract(p * vec3(0.1031, 0.1030, 0.0973));
        p += dot(p, p.yxz + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      float noise3(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float n000 = hash3(i + vec3(0.0, 0.0, 0.0));
        float n100 = hash3(i + vec3(1.0, 0.0, 0.0));
        float n010 = hash3(i + vec3(0.0, 1.0, 0.0));
        float n110 = hash3(i + vec3(1.0, 1.0, 0.0));
        float n001 = hash3(i + vec3(0.0, 0.0, 1.0));
        float n101 = hash3(i + vec3(1.0, 0.0, 1.0));
        float n011 = hash3(i + vec3(0.0, 1.0, 1.0));
        float n111 = hash3(i + vec3(1.0, 1.0, 1.0));
        return mix(
          mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
          mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
          f.z
        );
      }

      float fbm(vec3 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise3(p);
          p = p * 2.04 + vec3(1.7, -1.3, 0.9);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;

        // Deep cosmic sapphire -> midnight navy -> luminous horizon indigo
        vec3 zenithCol = vec3(0.015, 0.025, 0.085);
        vec3 midCol = vec3(0.045, 0.075, 0.215);
        vec3 horizonCol = vec3(0.095, 0.145, 0.34);
        vec3 abyssCol = vec3(0.025, 0.045, 0.125);

        vec3 col = mix(horizonCol, midCol, smoothstep(-0.02, 0.30, h));
        col = mix(col, zenithCol, smoothstep(0.25, 0.85, h));
        if (h < 0.0) {
          col = mix(horizonCol, abyssCol, smoothstep(0.0, -0.45, h));
        }

        // Tilted galactic plane Milky Way nebula band
        vec3 galPlane = normalize(vec3(0.32, 0.68, 0.66));
        float bandDist = abs(dot(d, galPlane));
        float galacticBand = exp(-bandDist * 4.4);

        vec3 flowCoord = d * 3.1 + vec3(uTime * 0.012, -uTime * 0.008, uTime * 0.009);
        float nebA = fbm(flowCoord);
        float nebB = fbm(flowCoord * 1.65 + vec3(4.2, 1.8, -2.5));

        vec3 cyanNeb = vec3(0.08, 0.58, 0.96);
        vec3 violetNeb = vec3(0.54, 0.24, 0.92);
        vec3 magentaNeb = vec3(0.76, 0.22, 0.68);

        float upperFade = smoothstep(-0.18, 0.18, h);
        col += cyanNeb * smoothstep(0.38, 0.85, nebA) * (0.28 + galacticBand * 0.52) * upperFade;
        col += violetNeb * smoothstep(0.42, 0.88, nebB) * (0.24 + galacticBand * 0.45) * upperFade;
        col += magentaNeb * smoothstep(0.55, 0.92, nebA * nebB * 1.8) * galacticBand * 0.35 * upperFade;

        // Atmospheric horizon skyline glow
        float horizonRim = exp(-abs(h - 0.01) * 9.5);
        col += mix(vec3(0.12, 0.58, 0.96), vec3(0.52, 0.26, 0.94), 0.5 + 0.5 * d.x) * horizonRim * 0.32;

        // Multi-scale crisp twinkling stars
        vec3 starGrid1 = floor(d * 240.0);
        float s1 = hash3(starGrid1);
        if (s1 > 0.986 && h > -0.1) {
          float tw = 0.6 + 0.4 * sin(uTime * 2.4 + s1 * 210.0);
          vec3 tint = s1 > 0.995 ? vec3(0.75, 0.93, 1.0) : (s1 > 0.990 ? vec3(0.88, 0.78, 1.0) : vec3(1.0, 0.96, 0.86));
          col += tint * tw * (0.65 + 0.45 * galacticBand) * smoothstep(-0.1, 0.15, h);
        }

        vec3 starGrid2 = floor(d * 135.0);
        float s2 = hash3(starGrid2 + 19.3);
        if (s2 > 0.9935 && h > -0.05) {
          float tw2 = 0.72 + 0.28 * cos(uTime * 1.6 + s2 * 140.0);
          col += vec3(0.68, 0.9, 1.0) * tw2 * 1.15;
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -10;
  return { mesh, mat };
}

function createPortalShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime;

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;

        float ang = atan(p.y, p.x);
        float swirl = ang + (1.0 - r) * 5.6 - uTime * 2.2;
        float arm = 0.5 + 0.5 * sin(swirl * 5.0 + sin(r * 10.0 - uTime * 3.0) * 0.7);
        float pulse = 0.5 + 0.5 * sin(r * 16.0 - uTime * 4.5);

        vec3 coreWhite = vec3(0.88, 0.98, 1.0);
        vec3 cyanCol = vec3(0.14, 0.82, 0.98);
        vec3 violetCol = vec3(0.58, 0.25, 0.96);
        vec3 deepCol = vec3(0.05, 0.08, 0.26);

        vec3 col = mix(deepCol, violetCol, smoothstep(0.15, 0.85, arm));
        col = mix(col, cyanCol, smoothstep(0.45, 0.95, pulse * 0.65 + (1.0 - r) * 0.55));
        col += coreWhite * exp(-r * 3.8) * 1.1;

        // Bright plasma rim
        float rim = smoothstep(0.76, 0.97, r) * (1.0 - smoothstep(0.97, 1.0, r));
        col += mix(cyanCol, violetCol, 0.5 + 0.5 * sin(ang * 3.0 + uTime * 2.0)) * rim * 1.45;

        float alpha = (1.0 - smoothstep(0.92, 1.0, r)) * (0.78 + 0.22 * arm);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

function createTaperedIslandRock(
  topRadius: number,
  height: number,
  seed: number,
): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(topRadius, topRadius * 0.16, height, 14, 5);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const normY = (vy + height * 0.5) / height;
    if (normY < 0.9) {
      const ang = Math.atan2(vz, vx);
      const disp =
        1 +
        0.19 * Math.sin(ang * 3 + seed + normY * 4.2) +
        0.11 * Math.cos(ang * 5 - seed * 1.4 + vy * 0.65);
      pos.setX(i, vx * disp);
      pos.setZ(i, vz * disp);
    }
  }
  geo.computeVertexNormals();
  geo.setAttribute('uv2', geo.attributes.uv);
  return geo;
}

export function createLobbyShowcaseWorld(
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean,
): LobbyShowcaseWorld {
  const group = new THREE.Group();
  const ownedTextures: THREE.Texture[] = [];

  const exoplanetTex = createExoplanetTexture();
  const contactShadowTex = createSoftShadowTexture();
  const reflectiveDeckTex = createReflectiveDeckTexture();
  const { albedoMap: cityAlbedoMap, emissiveMap: cityEmissiveMap } =
    createCityFacadeTextures();
  ownedTextures.push(
    exoplanetTex,
    contactShadowTex,
    reflectiveDeckTex,
    cityAlbedoMap,
    cityEmissiveMap,
  );

  // =========================================================================
  // 0. DEDICATED AAA ANIMATED GALAXY SKYBOX + LOCAL GI BOUNCE LIGHTS
  // =========================================================================
  const { mesh: galaxySkyMesh, mat: galaxySkyMat } = createGalaxySkyboxShader();
  group.add(galaxySkyMesh);

  // Subtle upward cyan GI bounce from pedestal onto hero armor underside
  const pedestalBounceLight = new THREE.PointLight(0x38bdf8, 2.2, 8.5, 1.8);
  pedestalBounceLight.position.set(0, -1.05, 0.9);
  group.add(pedestalBounceLight);

  // Warm-violet portal rim bounce illuminating the right shoulder & island deck
  const portalBounceLight = new THREE.PointLight(0xa855f7, 2.8, 16, 1.5);
  portalBounceLight.position.set(3.8, 1.4, -4.2);
  group.add(portalBounceLight);

  // =========================================================================
  // SHARED PBR MATERIALS CALIBRATED FOR ROOMENVIRONMENT + ACES FILMIC
  // =========================================================================
  const hullMat = new THREE.MeshStandardMaterial({
    map: textures.hullPanelMap,
    normalMap: textures.hullNormalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: textures.hullRoughnessMap,
    aoMap: textures.hullAoMap,
    aoMapIntensity: 0.9,
    color: 0x3b4d6b,
    roughness: 0.36,
    metalness: 0.78,
  });

  const darkMetalMat = new THREE.MeshStandardMaterial({
    normalMap: textures.hullNormalMap,
    normalScale: new THREE.Vector2(0.5, 0.5),
    color: 0x162035,
    roughness: 0.28,
    metalness: 0.88,
  });

  const reflectiveDeckMat = isSoftwareGl
    ? new THREE.MeshStandardMaterial({
        map: reflectiveDeckTex,
        color: 0x162542,
        roughness: 0.16,
        metalness: 0.75,
      })
    : new THREE.MeshPhysicalMaterial({
        map: reflectiveDeckTex,
        color: 0x1b2b4a,
        roughness: 0.08,
        metalness: 0.82,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        reflectivity: 1.0,
        envMapIntensity: 1.65,
      });

  const rockMat = new THREE.MeshStandardMaterial({
    map: textures.islandRockMap,
    normalMap: textures.rockNormalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    color: 0x8ea2bd,
    roughness: 0.84,
    metalness: 0.16,
  });

  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 2.4,
    roughness: 0.14,
    metalness: 0.32,
  });

  const violetGlowMat = new THREE.MeshStandardMaterial({
    color: 0xc084fc,
    emissive: 0x8b5cf6,
    emissiveIntensity: 2.35,
    roughness: 0.16,
    metalness: 0.28,
  });

  const crystalMat = isSoftwareGl
    ? new THREE.MeshStandardMaterial({
        color: 0x7dd3fc,
        emissive: 0x0284c7,
        emissiveIntensity: 1.5,
        roughness: 0.15,
        metalness: 0.2,
      })
    : new THREE.MeshPhysicalMaterial({
        color: 0xa5f3fc,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.35,
        roughness: 0.06,
        metalness: 0.1,
        clearcoat: 1.0,
        iridescence: 0.8,
        ior: 1.7,
      });

  const waterfallMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.4,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // =========================================================================
  // 1. CENTRAL HERO FLOATING ISLAND & REFLECTIVE GRAVITY DAIS (top y = -1.26)
  // =========================================================================
  const heroIsland = new THREE.Group();
  group.add(heroIsland);

  const heroRock = new THREE.Mesh(createTaperedIslandRock(3.7, 5.5, 1.7), rockMat);
  heroRock.position.y = -4.18;
  heroRock.receiveShadow = !isSoftwareGl;
  heroIsland.add(heroRock);

  // Under-island anti-gravity thruster core + downward energy cone
  const islandCoreCone = new THREE.Mesh(
    new THREE.ConeGeometry(1.15, 2.2, 16),
    cyanGlowMat,
  );
  islandCoreCone.rotation.x = Math.PI;
  islandCoreCone.position.y = -6.7;
  heroIsland.add(islandCoreCone);

  const outerDeck = new THREE.Mesh(
    new THREE.CylinderGeometry(3.6, 3.78, 0.36, 32),
    darkMetalMat,
  );
  outerDeck.position.y = -1.46;
  outerDeck.receiveShadow = !isSoftwareGl;
  heroIsland.add(outerDeck);

  const innerDeck = new THREE.Mesh(
    new THREE.CylinderGeometry(2.68, 2.86, 0.16, 32),
    hullMat,
  );
  innerDeck.position.y = -1.34;
  innerDeck.receiveShadow = !isSoftwareGl;
  heroIsland.add(innerDeck);

  // Mirror-finish central holographic dais directly under hero boots
  const centerPad = new THREE.Mesh(
    new THREE.CylinderGeometry(1.48, 1.58, 0.08, 32),
    reflectiveDeckMat,
  );
  centerPad.position.y = -1.3;
  centerPad.receiveShadow = !isSoftwareGl;
  heroIsland.add(centerPad);

  // Radial armor anchor brackets + vertical neon strip pylons
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.3, 0.58), hullMat);
    bracket.position.set(Math.cos(ang) * 3.35, -1.36, Math.sin(ang) * 3.35);
    bracket.rotation.y = -ang;
    bracket.receiveShadow = !isSoftwareGl;
    heroIsland.add(bracket);

    const lightStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.24, 0.14),
      i % 2 === 0 ? cyanGlowMat : violetGlowMat,
    );
    lightStrip.position.set(Math.cos(ang) * 3.55, -1.32, Math.sin(ang) * 3.55);
    lightStrip.rotation.y = -ang;
    heroIsland.add(lightStrip);
  }

  // Concentric glowing cyan & violet energy rings (+Y offset prevents z-fighting)
  const ringOuter = new THREE.Mesh(
    new THREE.TorusGeometry(3.6, 0.055, 10, 56),
    cyanGlowMat,
  );
  ringOuter.rotation.x = Math.PI / 2;
  ringOuter.position.y = -1.26;
  heroIsland.add(ringOuter);

  const ringMid = new THREE.Mesh(
    new THREE.TorusGeometry(2.22, 0.045, 10, 48),
    violetGlowMat,
  );
  ringMid.rotation.x = Math.PI / 2;
  ringMid.position.y = -1.245;
  heroIsland.add(ringMid);

  const ringInner = new THREE.Mesh(
    new THREE.TorusGeometry(1.36, 0.038, 10, 40),
    cyanGlowMat,
  );
  ringInner.rotation.x = Math.PI / 2;
  ringInner.position.y = -1.24;
  heroIsland.add(ringInner);

  // Tilted orbiting anti-gravity ring halo surrounding the pedestal
  const pedestalHalo = new THREE.Mesh(
    new THREE.TorusGeometry(3.04, 0.034, 8, 56),
    violetGlowMat,
  );
  pedestalHalo.position.y = -1.08;
  pedestalHalo.rotation.x = Math.PI / 2 + 0.07;
  heroIsland.add(pedestalHalo);

  // Grounded radial contact shadow beneath the hero's boots
  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.65, 1.65),
    contactShadowMat,
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = -1.242;
  heroIsland.add(contactShadow);

  // =========================================================================
  // 2. RIGHT GRAND GRAVITY PORTAL SANCTUARY (SHADER VORTEX + RUNE ARCH)
  // =========================================================================
  const rightSanctuary = new THREE.Group();
  rightSanctuary.position.set(5.35, -0.52, -6.2);
  rightSanctuary.rotation.y = -0.44;
  group.add(rightSanctuary);

  const rightRock = new THREE.Mesh(createTaperedIslandRock(3.25, 6.6, 3.2), rockMat);
  rightRock.position.y = -3.72;
  rightSanctuary.add(rightRock);

  const rightDeck = new THREE.Mesh(
    new THREE.CylinderGeometry(3.1, 3.24, 0.44, 20),
    darkMetalMat,
  );
  rightDeck.position.y = -0.35;
  rightSanctuary.add(rightDeck);

  for (let s = 0; s < 4; s++) {
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(1.95 - s * 0.14, 0.14, 0.46),
      s % 2 === 0 ? hullMat : violetGlowMat,
    );
    step.position.set(0, -0.14 + s * 0.12, 1.85 - s * 0.36);
    rightSanctuary.add(step);
  }

  const portalArchOuter = new THREE.Mesh(
    new THREE.TorusGeometry(1.92, 0.25, 12, 44),
    darkMetalMat,
  );
  portalArchOuter.position.set(0, 1.9, -0.2);
  rightSanctuary.add(portalArchOuter);

  const portalArchRim = new THREE.Mesh(
    new THREE.TorusGeometry(1.68, 0.075, 10, 44),
    cyanGlowMat,
  );
  portalArchRim.position.set(0, 1.9, -0.16);
  rightSanctuary.add(portalArchRim);

  const portalArchInner = new THREE.Mesh(
    new THREE.TorusGeometry(1.48, 0.06, 10, 40),
    violetGlowMat,
  );
  portalArchInner.position.set(0, 1.9, -0.12);
  rightSanctuary.add(portalArchInner);

  for (let b = 0; b < 12; b++) {
    const ang = (b / 12) * Math.PI * 2;
    const node = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.34, 0.4),
      b % 3 === 0 ? cyanGlowMat : b % 3 === 1 ? violetGlowMat : hullMat,
    );
    node.position.set(Math.cos(ang) * 1.93, 1.9 + Math.sin(ang) * 1.93, -0.2);
    node.rotation.z = ang;
    rightSanctuary.add(node);
  }

  const portalShaderMat = createPortalShaderMaterial();
  const portalVortex = new THREE.Mesh(new THREE.CircleGeometry(1.48, 36), portalShaderMat);
  portalVortex.position.set(0, 1.9, -0.15);
  rightSanctuary.add(portalVortex);

  const portalHaloMat = new THREE.MeshBasicMaterial({
    map: textures.glowSpriteMap,
    color: 0x8b5cf6,
    transparent: true,
    opacity: 0.3,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const portalHalo = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), portalHaloMat);
  portalHalo.position.set(0, 1.9, -0.34);
  rightSanctuary.add(portalHalo);

  const rightWaterfall = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 11.5), waterfallMat);
  rightWaterfall.position.set(-1.95, -6.0, 1.45);
  rightSanctuary.add(rightWaterfall);

  // =========================================================================
  // 3. LEFT MYSTIC CITADEL & SECONDARY SKY-GATE PORTAL ISLAND
  // =========================================================================
  const leftSanctuary = new THREE.Group();
  leftSanctuary.position.set(-5.8, 0.25, -7.6);
  leftSanctuary.rotation.y = 0.42;
  group.add(leftSanctuary);

  const leftRock = new THREE.Mesh(createTaperedIslandRock(3.35, 7.2, 5.4), rockMat);
  leftRock.position.y = -4.0;
  leftSanctuary.add(leftRock);

  const leftDeck = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2, 3.35, 0.46, 20),
    darkMetalMat,
  );
  leftDeck.position.y = -0.35;
  leftSanctuary.add(leftDeck);

  // Architectural citadel towers with window lights
  const cityTowerMat = new THREE.MeshStandardMaterial({
    map: cityAlbedoMap,
    emissiveMap: cityEmissiveMap,
    emissive: 0xffffff,
    emissiveIntensity: 1.05,
    color: 0x8fa8cc,
    roughness: 0.26,
    metalness: 0.78,
  });

  const spireSpecs = [
    { x: -1.15, z: -0.75, h: 4.3, rTop: 0.28, rBot: 0.54, cyan: true },
    { x: 0.95, z: -1.05, h: 3.1, rTop: 0.22, rBot: 0.45, cyan: false },
    { x: -1.55, z: 0.75, h: 2.6, rTop: 0.2, rBot: 0.38, cyan: false },
  ];
  for (const sp of spireSpecs) {
    const tower = new THREE.Mesh(
      new THREE.CylinderGeometry(sp.rTop, sp.rBot, sp.h, 8),
      cityTowerMat,
    );
    tower.position.set(sp.x, -0.14 + sp.h * 0.5, sp.z);
    leftSanctuary.add(tower);

    const tip = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28, 0),
      sp.cyan ? cyanGlowMat : violetGlowMat,
    );
    tip.position.set(sp.x, -0.14 + sp.h + 0.38, sp.z);
    leftSanctuary.add(tip);
  }

  const leftPortalRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.18, 0.12, 10, 32),
    cyanGlowMat,
  );
  leftPortalRing.position.set(0.55, 1.38, 0.38);
  leftSanctuary.add(leftPortalRing);

  const leftPortalInner = new THREE.Mesh(
    new THREE.CircleGeometry(1.06, 28),
    portalShaderMat,
  );
  leftPortalInner.position.set(0.55, 1.38, 0.38);
  leftSanctuary.add(leftPortalInner);

  const leftWaterfall = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 12.2), waterfallMat);
  leftWaterfall.position.set(1.95, -6.2, 1.42);
  leftSanctuary.add(leftWaterfall);

  // =========================================================================
  // 4. MASSIVE FLOATING FUTURISTIC CITY SKYLINE & DISTANT MEGACITY ISLANDS
  // =========================================================================
  // 3 suspended background city archipelago islands + sculpted megatowers
  const cityIslandSpecs = [
    { x: -17.5, y: -1.5, z: -26, r: 6.4, h: 12.0, seed: 2.1 },
    { x: 0.8, y: -2.4, z: -32, r: 8.6, h: 14.5, seed: 4.3 },
    { x: 18.8, y: -0.9, z: -25, r: 6.8, h: 12.4, seed: 6.7 },
    { x: -31, y: 2.2, z: -38, r: 7.4, h: 13.5, seed: 8.4 },
    { x: 32, y: 1.6, z: -37, r: 7.2, h: 13.0, seed: 9.8 },
  ];

  for (let i = 0; i < cityIslandSpecs.length; i++) {
    const ci = cityIslandSpecs[i];
    const cig = new THREE.Group();
    cig.position.set(ci.x, ci.y, ci.z);

    const rock = new THREE.Mesh(
      createTaperedIslandRock(ci.r, ci.h, ci.seed),
      rockMat,
    );
    rock.position.y = -ci.h * 0.5;
    cig.add(rock);

    const deck = new THREE.Mesh(
      new THREE.CylinderGeometry(ci.r * 0.98, ci.r * 1.04, 0.72, 16),
      darkMetalMat,
    );
    deck.position.y = 0.25;
    cig.add(deck);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(ci.r * 1.04, 0.12, 8, 32),
      i % 2 === 0 ? cyanGlowMat : violetGlowMat,
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.05;
    cig.add(rim);

    // Hero megatower + spire beacon per floating city island
    const megaH = 7.5 + (i % 3) * 3.4;
    const mega = new THREE.Mesh(
      new THREE.BoxGeometry(ci.r * 0.44, megaH, ci.r * 0.42),
      cityTowerMat,
    );
    mega.position.y = 0.6 + megaH * 0.5;
    cig.add(mega);

    const crown = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, ci.r * 0.2, 2.8, 6),
      hullMat,
    );
    crown.position.y = 0.6 + megaH + 1.4;
    cig.add(crown);

    const wf = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 16), waterfallMat);
    wf.position.set(ci.r * 0.65, -7.8, ci.r * 0.45);
    cig.add(wf);

    group.add(cig);
  }

  // Instanced futuristic city skyscrapers spanning across the floating metropolis
  const towerCount = isSoftwareGl ? 32 : 68;
  const towerInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    cityTowerMat,
    towerCount,
  );
  const rooftopBeaconInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 0.22, 1),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
    towerCount,
  );

  for (let i = 0; i < towerCount; i++) {
    const cluster = i % cityIslandSpecs.length;
    const anchor = cityIslandSpecs[cluster];
    const ang = (i * 2.39996) % (Math.PI * 2);
    const rad = 0.8 + ((i * 0.67) % (anchor.r * 0.78));
    const tx = anchor.x + Math.cos(ang) * rad;
    const tz = anchor.z + Math.sin(ang) * rad;
    const w = 1.05 + ((i * 0.47) % 1.45);
    const h = 3.2 + ((i * 2.93) % 11.5);
    const ty = anchor.y + 0.55 + h * 0.5;

    _vec3.set(tx, ty, tz);
    _quat.identity();
    _scale.set(w, h, w * 0.92);
    _mat4.compose(_vec3, _quat, _scale);
    towerInst.setMatrixAt(i, _mat4);

    _vec3.set(tx, ty + h * 0.5 + 0.14, tz);
    _scale.set(w * 0.9, 0.22, w * 0.84);
    _mat4.compose(_vec3, _quat, _scale);
    rooftopBeaconInst.setMatrixAt(i, _mat4);

    _color.setHex(i % 3 === 0 ? 0x38bdf8 : i % 3 === 1 ? 0xc084fc : 0x7dd3fc);
    rooftopBeaconInst.setColorAt(i, _color);
  }
  towerInst.instanceMatrix.needsUpdate = true;
  rooftopBeaconInst.instanceMatrix.needsUpdate = true;
  if (rooftopBeaconInst.instanceColor) {
    rooftopBeaconInst.instanceColor.needsUpdate = true;
  }
  towerInst.frustumCulled = false;
  rooftopBeaconInst.frustumCulled = false;
  group.add(towerInst, rooftopBeaconInst);

  // Hard-light sky-bridges linking foreground sanctuaries & floating city districts
  const energyBridgeMat = new THREE.MeshBasicMaterial({
    map: textures.energyBridgeMap,
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.44,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const bridgeSpecs = [
    { x: -10.8, y: -0.9, z: -16.5, len: 16, rotY: 0.52 },
    { x: 11.2, y: -0.8, z: -16.2, len: 16, rotY: -0.54 },
    { x: -8.5, y: -1.9, z: -29.0, len: 17, rotY: -0.32 },
    { x: 9.4, y: -1.6, z: -28.5, len: 17, rotY: 0.32 },
  ];
  for (const br of bridgeSpecs) {
    const bridge = new THREE.Mesh(new THREE.PlaneGeometry(br.len, 0.95), energyBridgeMat);
    bridge.position.set(br.x, br.y, br.z);
    bridge.rotation.x = -Math.PI / 2;
    bridge.rotation.z = br.rotY;
    group.add(bridge);
  }

  // Hovering futuristic city air-traffic streaks
  const trafficCount = isSoftwareGl ? 14 : 28;
  const trafficInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.9, 0.09, 0.1),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
    trafficCount,
  );
  const trafficSlots: TrafficSlot[] = Array.from({ length: trafficCount }, (_, i) => ({
    x0: -48 + (i / trafficCount) * 96,
    y: -2.2 + ((i * 2.15) % 11.5),
    z: -14 - ((i * 3.8) % 28),
    speed: (i % 2 === 0 ? 1 : -1) * (4.2 + ((i * 1.45) % 5.5)),
    scaleX: 0.75 + ((i * 0.29) % 1.15),
  }));
  for (let i = 0; i < trafficCount; i++) {
    _color.setHex(i % 2 === 0 ? 0x38bdf8 : 0xc084fc);
    trafficInst.setColorAt(i, _color);
  }
  if (trafficInst.instanceColor) trafficInst.instanceColor.needsUpdate = true;
  trafficInst.frustumCulled = false;
  group.add(trafficInst);

  // =========================================================================
  // 5. GIANT RINGED EXOPLANET, VIOLET GAS GIANT & ORBITING MOON
  // =========================================================================
  const giantPlanetGroup = new THREE.Group();
  giantPlanetGroup.position.set(5.4, 7.0, -44);
  group.add(giantPlanetGroup);

  const exoplanetMat = new THREE.MeshStandardMaterial({
    map: exoplanetTex,
    emissive: 0x0c4a6e,
    emissiveIntensity: 0.45,
    roughness: 0.62,
    metalness: 0.12,
  });
  const giantPlanet = new THREE.Mesh(new THREE.SphereGeometry(9.6, 32, 24), exoplanetMat);
  giantPlanetGroup.add(giantPlanet);

  const planetAtmoMat = new THREE.MeshBasicMaterial({
    map: textures.glowSpriteMap,
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.5,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const planetAtmo = new THREE.Mesh(new THREE.PlaneGeometry(28, 28), planetAtmoMat);
  planetAtmo.position.z = -2.2;
  giantPlanetGroup.add(planetAtmo);

  const giantRingMat = new THREE.MeshBasicMaterial({
    color: 0x93c5fd,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const giantPlanetRing = new THREE.Mesh(new THREE.RingGeometry(12.0, 17.4, 64), giantRingMat);
  giantPlanetRing.rotation.x = Math.PI * 0.42;
  giantPlanetRing.rotation.y = -0.24;
  giantPlanetGroup.add(giantPlanetRing);

  const orbitMoon = new THREE.Mesh(
    new THREE.SphereGeometry(1.45, 18, 14),
    new THREE.MeshStandardMaterial({
      color: 0xc4b5fd,
      emissive: 0x312e81,
      emissiveIntensity: 0.42,
      roughness: 0.72,
    }),
  );
  orbitMoon.position.set(-13.5, 4.2, 4.5);
  giantPlanetGroup.add(orbitMoon);

  // Secondary violet gas planet upper-left
  const violetPlanetGroup = new THREE.Group();
  violetPlanetGroup.position.set(-16.5, 11.4, -56);
  group.add(violetPlanetGroup);

  const violetPlanet = new THREE.Mesh(
    new THREE.SphereGeometry(4.8, 24, 18),
    new THREE.MeshStandardMaterial({
      color: 0x8b5cf6,
      emissive: 0x3b0764,
      emissiveIntensity: 0.58,
      roughness: 0.68,
    }),
  );
  violetPlanetGroup.add(violetPlanet);

  const violetPlanetRing = new THREE.Mesh(
    new THREE.RingGeometry(6.3, 9.4, 48),
    new THREE.MeshBasicMaterial({
      color: 0xc4b5fd,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  violetPlanetRing.rotation.x = Math.PI * 0.38;
  violetPlanetRing.rotation.y = 0.34;
  violetPlanetGroup.add(violetPlanetRing);

  // =========================================================================
  // 6. MOVING COSMIC NEBULA CLOUDS + FLOATING PLATFORMS + OBELISKS
  // =========================================================================
  const cloudCount = isSoftwareGl ? 14 : 26;
  const cloudInst = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(22, 12),
    new THREE.MeshBasicMaterial({
      map: textures.cloudBankMap,
      color: 0x7c8cf8,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    cloudCount,
  );
  const cloudSlots: CloudSlot[] = Array.from({ length: cloudCount }, (_, i) => ({
    baseX: -52 + (i / cloudCount) * 108,
    baseY: -9.5 - ((i * 2.4) % 5.8),
    baseZ: -12 - ((i * 5.2) % 38),
    scaleX: 0.9 + ((i * 0.31) % 1.15),
    scaleY: 0.75 + ((i * 0.23) % 0.65),
    speed: 0.22 + ((i * 0.14) % 0.35),
    phase: i * 0.74,
    rotZ: ((i % 5) - 2) * 0.08,
  }));
  for (let i = 0; i < cloudCount; i++) {
    _color.setHex(i % 2 === 0 ? 0x67e8f9 : 0xa78bfa);
    cloudInst.setColorAt(i, _color);
  }
  if (cloudInst.instanceColor) cloudInst.instanceColor.needsUpdate = true;
  cloudInst.frustumCulled = false;
  group.add(cloudInst);

  const platformSpecs = [
    { x: -3.45, y: -1.12, z: -2.05, w: 1.6, amp: 0.16, speed: 1.1, phase: 0.2, violet: false },
    { x: 3.45, y: -1.08, z: -1.95, w: 1.6, amp: 0.18, speed: 1.0, phase: 1.8, violet: true },
    { x: -3.75, y: 2.45, z: -5.5, w: 1.4, amp: 0.24, speed: 0.85, phase: 3.1, violet: true },
    { x: 3.2, y: 2.55, z: -5.3, w: 1.4, amp: 0.22, speed: 0.92, phase: 4.5, violet: false },
  ];
  const bobPlatforms: BobbingPlatform[] = [];

  for (const spec of platformSpecs) {
    const pg = new THREE.Group();
    pg.position.set(spec.x, spec.y, spec.z);

    const plate = new THREE.Mesh(
      new THREE.CylinderGeometry(spec.w * 0.55, spec.w * 0.42, 0.28, 10),
      hullMat,
    );
    pg.add(plate);

    const trim = new THREE.Mesh(
      new THREE.TorusGeometry(spec.w * 0.54, 0.04, 8, 24),
      spec.violet ? violetGlowMat : cyanGlowMat,
    );
    trim.rotation.x = Math.PI / 2;
    trim.position.y = 0.05;
    pg.add(trim);

    const thruster = new THREE.Mesh(
      new THREE.ConeGeometry(spec.w * 0.26, 0.56, 8),
      spec.violet ? violetGlowMat : cyanGlowMat,
    );
    thruster.rotation.x = Math.PI;
    thruster.position.y = -0.35;
    pg.add(thruster);

    group.add(pg);
    bobPlatforms.push({
      group: pg,
      baseY: spec.y,
      amp: spec.amp,
      speed: spec.speed,
      phase: spec.phase,
    });
  }

  const obeliskSpecs = [
    { x: -2.28, y: -0.22, z: -1.72, phase: 0.5, violet: false },
    { x: 2.28, y: -0.22, z: -1.72, phase: 2.4, violet: true },
  ];
  const obelisks: ObeliskSlot[] = [];

  for (const ob of obeliskSpecs) {
    const og = new THREE.Group();
    og.position.set(ob.x, ob.y, ob.z);

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.35, 1.38, 6),
      darkMetalMat,
    );
    og.add(base);

    const cap = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.52, 6),
      hullMat,
    );
    cap.position.y = 1.06;
    og.add(cap);

    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.2, 0),
      ob.violet ? violetGlowMat : cyanGlowMat,
    );
    core.position.y = 0.72;
    og.add(core);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.4, 0.025, 8, 24),
      ob.violet ? cyanGlowMat : violetGlowMat,
    );
    ring.position.y = 0.72;
    ring.rotation.x = 0.45;
    og.add(ring);

    group.add(og);
    obelisks.push({
      group: og,
      core,
      ring,
      baseY: ob.y,
      phase: ob.phase,
    });
  }

  // =========================================================================
  // 7. FLOATING ENERGY CRYSTALS + TWINKLING STARS + PEDESTAL MOTES
  // =========================================================================
  const crystalCount = isSoftwareGl ? 12 : 22;
  const crystalInst = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(0.24, 0),
    crystalMat,
    crystalCount,
  );
  const crystalSlots: CrystalSlot[] = Array.from({ length: crystalCount }, (_, i) => {
    const ang = (i / crystalCount) * Math.PI * 2;
    const ringR = 4.2 + (i % 4) * 2.1;
    return {
      x: Math.cos(ang) * ringR * 1.35,
      baseY: -0.9 + ((i * 0.73) % 3.6),
      z: -2.2 - Math.abs(Math.sin(ang)) * ringR * 1.1,
      scale: 0.6 + ((i * 0.31) % 0.9),
      spinSpeed: (i % 2 === 0 ? 1 : -1) * (0.9 + (i % 3) * 0.4),
      bobSpeed: 0.9 + (i % 4) * 0.25,
      phase: i * 0.83,
    };
  });
  for (let i = 0; i < crystalCount; i++) {
    _color.setHex(i % 2 === 0 ? 0x38bdf8 : 0xc084fc);
    crystalInst.setColorAt(i, _color);
  }
  if (crystalInst.instanceColor) crystalInst.instanceColor.needsUpdate = true;
  crystalInst.frustumCulled = false;
  group.add(crystalInst);

  const starCount = isSoftwareGl ? 70 : 120;
  const starGeo = new THREE.OctahedronGeometry(0.095, 0);
  const starMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.92,
  });
  const starInst = new THREE.InstancedMesh(starGeo, starMat, starCount);
  starInst.frustumCulled = false;
  const starMeta = new Float32Array(starCount * 4);
  for (let i = 0; i < starCount; i++) {
    const sx = (Math.random() - 0.5) * 68;
    const sy = -1.5 + Math.random() * 28;
    const sz = -18 - Math.random() * 44;
    const sc = 0.55 + Math.random() * 1.15;
    starMeta[i * 4 + 0] = sx;
    starMeta[i * 4 + 1] = sy;
    starMeta[i * 4 + 2] = sz;
    starMeta[i * 4 + 3] = sc;

    _vec3.set(sx, sy, sz);
    _quat.identity();
    _scale.set(sc, sc, sc);
    _mat4.compose(_vec3, _quat, _scale);
    starInst.setMatrixAt(i, _mat4);
    _color.setHex(i % 3 === 0 ? 0xa5f3fc : i % 3 === 1 ? 0xd8b4fe : 0xfef9c3);
    starInst.setColorAt(i, _color);
  }
  starInst.instanceMatrix.needsUpdate = true;
  if (starInst.instanceColor) starInst.instanceColor.needsUpdate = true;
  group.add(starInst);

  const moteCount = isSoftwareGl ? 28 : 54;
  const moteGeo = new THREE.OctahedronGeometry(0.052, 0);
  const moteMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const moteInst = new THREE.InstancedMesh(moteGeo, moteMat, moteCount);
  moteInst.frustumCulled = false;
  const motes: MoteSlot[] = [];
  for (let i = 0; i < moteCount; i++) {
    motes.push({
      radius: 1.15 + Math.random() * 2.55,
      angle: Math.random() * Math.PI * 2,
      speed: (Math.random() > 0.5 ? 1 : -1) * (0.28 + Math.random() * 0.45),
      yProgress: Math.random(),
      yRate: 0.11 + Math.random() * 0.17,
      scale: 0.6 + Math.random() * 0.9,
    });
    _color.setHex(i % 2 === 0 ? 0x38bdf8 : 0xc084fc);
    moteInst.setColorAt(i, _color);
  }
  if (moteInst.instanceColor) moteInst.instanceColor.needsUpdate = true;
  group.add(moteInst);

  let lastUpdateTime = 0;

  const update = (totalTime: number) => {
    const dt =
      lastUpdateTime === 0
        ? 0.016
        : Math.min(0.05, Math.max(0.001, totalTime - lastUpdateTime));
    lastUpdateTime = totalTime;

    galaxySkyMat.uniforms.uTime.value = totalTime;
    portalShaderMat.uniforms.uTime.value = totalTime;

    // Gentle pedestal ring & portal animations
    ringMid.rotation.z = totalTime * 0.45;
    pedestalHalo.rotation.z = -totalTime * 0.35;
    pedestalHalo.position.y = -1.08 + Math.sin(totalTime * 1.4) * 0.05;
    pedestalBounceLight.intensity = 2.0 + Math.sin(totalTime * 2.4) * 0.28;
    portalBounceLight.intensity = 2.6 + Math.cos(totalTime * 2.1) * 0.35;

    portalArchRim.rotation.z = totalTime * 0.6;
    portalArchInner.rotation.z = -totalTime * 0.9;
    const haloPulse = 1 + Math.sin(totalTime * 2.6) * 0.07;
    portalHalo.scale.set(haloPulse, haloPulse, 1);

    leftPortalRing.rotation.z = -totalTime * 0.7;

    rightWaterfall.scale.x = 0.92 + Math.sin(totalTime * 3.1) * 0.08;
    leftWaterfall.scale.x = 0.92 + Math.cos(totalTime * 2.8) * 0.08;

    // Giant planets slow cosmic drift
    giantPlanet.rotation.y = totalTime * 0.035;
    orbitMoon.position.x = Math.cos(totalTime * 0.08) * 14.5;
    orbitMoon.position.z = Math.sin(totalTime * 0.08) * 9.5 + 2.0;
    violetPlanet.rotation.y = -totalTime * 0.04;

    // Bobbing floating platforms
    for (let i = 0; i < bobPlatforms.length; i++) {
      const bp = bobPlatforms[i];
      bp.group.position.y = bp.baseY + Math.sin(totalTime * bp.speed + bp.phase) * bp.amp;
    }

    // Mysterious levitating obelisks
    for (let i = 0; i < obelisks.length; i++) {
      const ob = obelisks[i];
      ob.group.position.y = ob.baseY + Math.sin(totalTime * 1.25 + ob.phase) * 0.14;
      ob.core.rotation.y = totalTime * 1.8;
      ob.ring.rotation.y = -totalTime * 1.5;
      ob.ring.rotation.z = Math.sin(totalTime * 0.9 + ob.phase) * 0.25;
    }

    // Hovering futuristic city air-traffic streaks
    const span = 104;
    for (let i = 0; i < trafficSlots.length; i++) {
      const tr = trafficSlots[i];
      const x = (((tr.x0 + totalTime * tr.speed + 52) % span) + span) % span - 52;
      _vec3.set(x, tr.y, tr.z);
      _quat.identity();
      _scale.set(tr.scaleX, 1, 1);
      _mat4.compose(_vec3, _quat, _scale);
      trafficInst.setMatrixAt(i, _mat4);
    }
    trafficInst.instanceMatrix.needsUpdate = true;

    // Moving nebula cloud layers
    for (let i = 0; i < cloudSlots.length; i++) {
      const c = cloudSlots[i];
      _vec3.set(
        c.baseX + Math.sin(totalTime * 0.09 * c.speed + c.phase) * 3.8,
        c.baseY + Math.cos(totalTime * 0.24 + c.phase) * 0.3,
        c.baseZ,
      );
      _euler.set(-0.22, 0, c.rotZ);
      _quat.setFromEuler(_euler);
      _scale.set(c.scaleX, c.scaleY, 1);
      _mat4.compose(_vec3, _quat, _scale);
      cloudInst.setMatrixAt(i, _mat4);
    }
    cloudInst.instanceMatrix.needsUpdate = true;

    // Floating energy crystals
    for (let i = 0; i < crystalSlots.length; i++) {
      const cr = crystalSlots[i];
      _vec3.set(cr.x, cr.baseY + Math.sin(totalTime * cr.bobSpeed + cr.phase) * 0.28, cr.z);
      _euler.set(0.18, totalTime * cr.spinSpeed + cr.phase, 0.12);
      _quat.setFromEuler(_euler);
      _scale.set(cr.scale * 0.72, cr.scale * 1.45, cr.scale * 0.72);
      _mat4.compose(_vec3, _quat, _scale);
      crystalInst.setMatrixAt(i, _mat4);
    }
    crystalInst.instanceMatrix.needsUpdate = true;

    // Star twinkle
    for (let i = 0; i < starCount; i++) {
      const tw = starMeta[i * 4 + 3] * (0.68 + 0.32 * Math.sin(totalTime * 2.1 + i * 1.7));
      _vec3.set(starMeta[i * 4 + 0], starMeta[i * 4 + 1], starMeta[i * 4 + 2]);
      _euler.set(totalTime * 0.4 + i, totalTime * 0.3, 0);
      _quat.setFromEuler(_euler);
      _scale.set(tw, tw, tw);
      _mat4.compose(_vec3, _quat, _scale);
      starInst.setMatrixAt(i, _mat4);
    }
    starInst.instanceMatrix.needsUpdate = true;

    // Rising gravity motes around hero pedestal
    for (let i = 0; i < moteCount; i++) {
      const m = motes[i];
      m.yProgress += dt * m.yRate;
      if (m.yProgress > 1) m.yProgress -= 1;
      m.angle += dt * m.speed;
      const y = -1.2 + m.yProgress * 3.35;
      const fade = Math.sin(m.yProgress * Math.PI) * m.scale;
      _vec3.set(Math.cos(m.angle) * m.radius, y, Math.sin(m.angle) * m.radius);
      _euler.set(totalTime * 1.5 + i, totalTime * 1.1, 0);
      _quat.setFromEuler(_euler);
      _scale.set(fade, fade, fade);
      _mat4.compose(_vec3, _quat, _scale);
      moteInst.setMatrixAt(i, _mat4);
    }
    moteInst.instanceMatrix.needsUpdate = true;
  };

  const dispose = () => {
    ownedTextures.forEach((tex) => tex.dispose());
  };

  return { group, update, dispose };
}
