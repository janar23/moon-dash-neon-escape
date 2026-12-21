import * as THREE from 'three';
import type { EnvironmentTheme } from '../levels/types';
import { createEarthTexture } from './textures';

export interface NeonSpaceEnvironment {
  group: THREE.Group;
  earth: THREE.Mesh;
  ringedPlanet: THREE.Group;
  starfield: THREE.Points;
  setTheme: (theme: EnvironmentTheme) => void;
  update: (time: number, playerZ: number) => void;
}

/**
 * Builds the dark starry space sky, glowing Earth, neon ringed gas giant,
 * soft horizon nebula glow, and readable moon lighting.
 */
export function buildNeonSpaceEnvironment(scene: THREE.Scene): NeonSpaceEnvironment {
  scene.background = new THREE.Color('#06091c');
  scene.fog = new THREE.FogExp2('#0b1130', 0.0052);

  // Bright, readable glow-in-the-dark lighting (never pitch black!)
  const hemiLight = new THREE.HemisphereLight('#78d7ff', '#311a66', 1.25);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight('#cbeeff', 1.35);
  dirLight.position.set(40, 85, 35);
  scene.add(dirLight);

  const rimLight = new THREE.DirectionalLight('#ff56e8', 0.65);
  rimLight.position.set(-55, 40, -120);
  scene.add(rimLight);

  const group = new THREE.Group();
  scene.add(group);

  // 1. Multi-color neon starfield dome (follows player smoothly)
  const starCount = 1600;
  const positions = new Float32Array(starCount * 3);
  const colors = new Float32Array(starCount * 3);
  const palette = [
    new THREE.Color('#ffffff'),
    new THREE.Color('#7cf6ff'),
    new THREE.Color('#ff8ef4'),
    new THREE.Color('#b69bff'),
    new THREE.Color('#a6ff96'),
  ];

  for (let i = 0; i < starCount; i++) {
    // Deterministic pseudo-random distribution on upper & surrounding sphere
    const u = ((i * 2654435761) % 10000) / 10000;
    const v = ((i * 1597334677) % 10000) / 10000;
    const theta = u * Math.PI * 2;
    const phi = Math.acos(2 * v - 1) * 0.72; // Mostly above horizon
    const radius = 260 + (i % 5) * 35;

    positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = Math.abs(radius * Math.cos(phi)) - 20;
    positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);

    const col = palette[i % palette.length];
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const starMat = new THREE.PointsMaterial({
    size: 2.2,
    vertexColors: true,
    transparent: true,
    opacity: 0.92,
    fog: false,
    depthWrite: false,
  });
  const starfield = new THREE.Points(starGeo, starMat);
  group.add(starfield);

  // 2. Soft glowing nebula horizon ring
  const horizonGeo = new THREE.CylinderGeometry(310, 310, 95, 48, 1, true);
  const horizonMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTopColor: { value: new THREE.Color('#070b24') },
      uMidColor: { value: new THREE.Color('#2d1666') },
      uBottomColor: { value: new THREE.Color('#0e4d6c') },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uBottomColor;
      varying vec2 vUv;
      void main() {
        vec3 col = mix(uBottomColor, uMidColor, smoothstep(0.0, 0.45, vUv.y));
        col = mix(col, uTopColor, smoothstep(0.45, 1.0, vUv.y));
        float alpha = (1.0 - smoothstep(0.55, 1.0, vUv.y)) * 0.55;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const horizonCylinder = new THREE.Mesh(horizonGeo, horizonMat);
  horizonCylinder.position.y = 22;
  group.add(horizonCylinder);

  // 3. Glowing Earth rising ahead-left in the moon sky
  const earthGeo = new THREE.SphereGeometry(28, 32, 24);
  const earthTex = createEarthTexture();
  const earthMat = new THREE.MeshStandardMaterial({
    map: earthTex,
    emissive: new THREE.Color('#13538c'),
    emissiveIntensity: 0.55,
    roughness: 0.5,
    fog: false,
  });
  const earth = new THREE.Mesh(earthGeo, earthMat);
  earth.position.set(-72, 68, -210);
  group.add(earth);

  // Atmospheric halo around Earth
  const haloGeo = new THREE.SphereGeometry(31.5, 24, 18);
  const haloMat = new THREE.MeshBasicMaterial({
    color: '#34e8ff',
    transparent: true,
    opacity: 0.22,
    side: THREE.BackSide,
    fog: false,
  });
  earth.add(new THREE.Mesh(haloGeo, haloMat));

  // 4. Neon Ringed Planet on the right sky
  const ringedPlanet = new THREE.Group();
  const planetMesh = new THREE.Mesh(
    new THREE.SphereGeometry(18, 28, 20),
    new THREE.MeshStandardMaterial({
      color: '#b84bff',
      emissive: '#6e1ec9',
      emissiveIntensity: 0.7,
      roughness: 0.4,
      fog: false,
    }),
  );
  ringedPlanet.add(planetMesh);

  const ringMesh = new THREE.Mesh(
    new THREE.RingGeometry(23, 35, 48),
    new THREE.MeshBasicMaterial({
      color: '#ff49e8',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.65,
      fog: false,
    }),
  );
  ringMesh.rotation.x = Math.PI * 0.42;
  ringMesh.rotation.y = 0.35;
  ringedPlanet.add(ringMesh);
  ringedPlanet.position.set(112, 82, -230);
  group.add(ringedPlanet);

  // 5. Distant glowing moon mountain silhouette ring
  const ridgeGroup = new THREE.Group();
  const ridgeMat = new THREE.MeshStandardMaterial({
    color: '#171c42',
    emissive: '#1e2560',
    emissiveIntensity: 0.45,
    flatShading: true,
    fog: true,
  });
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2;
    const dist = 170 + (i % 3) * 26;
    const h = 24 + (i % 5) * 14;
    const r = 18 + (i % 4) * 10;
    const peak = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), ridgeMat);
    peak.position.set(Math.cos(angle) * dist, h * 0.35 - 12, Math.sin(angle) * dist);
    ridgeGroup.add(peak);
  }
  group.add(ridgeGroup);

  // 6. Floating Asteroid Silhouettes Ring (Level 9 Sky-Bridge GP)
  const asteroidGroup = new THREE.Group();
  const asteroidMat = new THREE.MeshStandardMaterial({
    color: '#232056',
    emissive: '#4d2ca8',
    emissiveIntensity: 0.55,
    flatShading: true,
    fog: false,
  });
  const asteroidRimMat = new THREE.MeshBasicMaterial({
    color: '#5effea',
    transparent: true,
    opacity: 0.55,
    fog: false,
  });
  for (let i = 0; i < 22; i++) {
    const angle = (i / 22) * Math.PI * 2;
    const dist = 135 + (i % 4) * 32;
    const y = -18 + (i % 6) * 18;
    const sz = 4.5 + (i % 4) * 2.8;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(sz, 0), asteroidMat);
    rock.position.set(Math.cos(angle) * dist, y, Math.sin(angle) * dist);
    rock.rotation.set(i * 0.6, i * 0.9, i * 0.4);
    asteroidGroup.add(rock);
    if (i % 3 === 0) {
      const halo = new THREE.Mesh(new THREE.TorusGeometry(sz * 1.45, 0.22, 6, 18), asteroidRimMat);
      halo.position.copy(rock.position);
      halo.rotation.x = Math.PI * 0.42;
      asteroidGroup.add(halo);
    }
  }
  asteroidGroup.visible = false;
  group.add(asteroidGroup);

  // 7. Regal Floating Citadel Monolith Arches & Golden Star-Rings (Level 10 Galaxy Emperor Finale)
  const citadelSkyGroup = new THREE.Group();
  const goldSkyMat = new THREE.MeshBasicMaterial({
    color: '#ffdf4d',
    transparent: true,
    opacity: 0.68,
    fog: false,
  });
  const royalSkyMat = new THREE.MeshStandardMaterial({
    color: '#2b1462',
    emissive: '#6e22c8',
    emissiveIntensity: 0.72,
    roughness: 0.3,
    fog: false,
  });
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const dist = 165 + (i % 2) * 25;
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(6.5, 42 + (i % 3) * 14, 6.5), royalSkyMat);
    pillar.position.set(Math.cos(angle) * dist, 12 + (i % 3) * 10, Math.sin(angle) * dist);
    pillar.lookAt(0, pillar.position.y, 0);
    citadelSkyGroup.add(pillar);

    const crownRing = new THREE.Mesh(new THREE.TorusGeometry(9.5, 0.42, 8, 28), goldSkyMat);
    crownRing.position.set(Math.cos(angle) * dist, 38 + (i % 3) * 10, Math.sin(angle) * dist);
    crownRing.rotation.x = Math.PI * 0.5;
    citadelSkyGroup.add(crownRing);
  }
  // Grand overhead star-ring halo in the sky!
  const skyHalo = new THREE.Mesh(new THREE.TorusGeometry(195, 1.2, 8, 72), goldSkyMat);
  skyHalo.rotation.x = Math.PI * 0.48;
  skyHalo.position.y = 82;
  citadelSkyGroup.add(skyHalo);
  citadelSkyGroup.visible = false;
  group.add(citadelSkyGroup);

  return {
    group,
    earth,
    ringedPlanet,
    starfield,
    setTheme(theme: EnvironmentTheme) {
      asteroidGroup.visible = false;
      citadelSkyGroup.visible = false;
      if (theme === 'caves') {
        // Bright, readable glow-in-the-dark neon crystal caverns (emerald/violet glow!)
        scene.background = new THREE.Color('#0c0824');
        scene.fog = new THREE.FogExp2('#180f3d', 0.0062);
        hemiLight.color.set('#7fffe0');
        hemiLight.groundColor.set('#3d1c7a');
        hemiLight.intensity = 1.45;
        dirLight.color.set('#c4fff4');
        dirLight.intensity = 1.3;
        rimLight.color.set('#d154ff');
        rimLight.intensity = 0.9;
        earth.visible = false;
        ringedPlanet.visible = false;
        ridgeGroup.visible = false;
        horizonCylinder.visible = false;
        starfield.visible = true;
      } else if (theme === 'mothership') {
        // High-contrast Alien Mothership neon bridge & launch sky
        scene.background = new THREE.Color('#09061a');
        scene.fog = new THREE.FogExp2('#160b34', 0.0044);
        hemiLight.color.set('#9be7ff');
        hemiLight.groundColor.set('#4a145c');
        hemiLight.intensity = 1.38;
        dirLight.color.set('#dff2ff');
        dirLight.intensity = 1.45;
        rimLight.color.set('#ff38cc');
        rimLight.intensity = 0.95;
        earth.visible = true;
        ringedPlanet.visible = true;
        ridgeGroup.visible = false;
        horizonCylinder.visible = true;
        horizonMat.uniforms.uTopColor.value.set('#0a051d');
        horizonMat.uniforms.uMidColor.value.set('#44105e');
        horizonMat.uniforms.uBottomColor.value.set('#144a72');
        starfield.visible = true;
      } else if (theme === 'bubbles') {
        // Level 5: Giant iridescent Bubble Dome pastel-neon sky (bright & joyful!)
        scene.background = new THREE.Color('#0c1332');
        scene.fog = new THREE.FogExp2('#172352', 0.004);
        hemiLight.color.set('#a8fff4');
        hemiLight.groundColor.set('#5e2a82');
        hemiLight.intensity = 1.52;
        dirLight.color.set('#e8fbff');
        dirLight.intensity = 1.48;
        rimLight.color.set('#ff82e8');
        rimLight.intensity = 0.95;
        earth.visible = true;
        ringedPlanet.visible = true;
        ridgeGroup.visible = false;
        horizonCylinder.visible = true;
        horizonMat.uniforms.uTopColor.value.set('#141e4d');
        horizonMat.uniforms.uMidColor.value.set('#5c2485');
        horizonMat.uniforms.uBottomColor.value.set('#167a8a');
        starfield.visible = true;
      } else if (theme === 'meteor') {
        // Level 6: Dramatic Meteor Storm Highway orbiting a ringed storm planet!
        scene.background = new THREE.Color('#0d0618');
        scene.fog = new THREE.FogExp2('#1f0c2e', 0.0044);
        hemiLight.color.set('#ffd29c');
        hemiLight.groundColor.set('#4c155e');
        hemiLight.intensity = 1.42;
        dirLight.color.set('#ffe4b8');
        dirLight.intensity = 1.48;
        rimLight.color.set('#ff3ec8');
        rimLight.intensity = 1.05;
        earth.visible = false;
        ringedPlanet.visible = true;
        ridgeGroup.visible = false;
        horizonCylinder.visible = true;
        horizonMat.uniforms.uTopColor.value.set('#12061f');
        horizonMat.uniforms.uMidColor.value.set('#661954');
        horizonMat.uniforms.uBottomColor.value.set('#803812');
        starfield.visible = true;
      } else if (theme === 'warp') {
        // Level 7: Electric-Violet / Cyan / Gold Orbital Warp Station!
        scene.background = new THREE.Color('#08061f');
        scene.fog = new THREE.FogExp2('#150c3d', 0.0048);
        hemiLight.color.set('#a2ecff');
        hemiLight.groundColor.set('#4c1f8c');
        hemiLight.intensity = 1.48;
        dirLight.color.set('#e6f8ff');
        dirLight.intensity = 1.42;
        rimLight.color.set('#ffd24d');
        rimLight.intensity = 0.95;
        earth.visible = true;
        ringedPlanet.visible = true;
        ridgeGroup.visible = false;
        horizonCylinder.visible = true;
        horizonMat.uniforms.uTopColor.value.set('#0a0624');
        horizonMat.uniforms.uMidColor.value.set('#3d1478');
        horizonMat.uniforms.uBottomColor.value.set('#145a7d');
        starfield.visible = true;
      } else if (theme === 'lava') {
        // Level 8: Bright glowing volcanic obsidian / magenta-orange-amber neon industrial core!
        scene.background = new THREE.Color('#14071d');
        scene.fog = new THREE.FogExp2('#240c2a', 0.0042);
        hemiLight.color.set('#ffd199');
        hemiLight.groundColor.set('#6e1948');
        hemiLight.intensity = 1.5;
        dirLight.color.set('#ffead2');
        dirLight.intensity = 1.48;
        rimLight.color.set('#ff3d9a');
        rimLight.intensity = 1.1;
        earth.visible = false;
        ringedPlanet.visible = true;
        ridgeGroup.visible = false;
        horizonCylinder.visible = true;
        horizonMat.uniforms.uTopColor.value.set('#180724');
        horizonMat.uniforms.uMidColor.value.set('#7a1656');
        horizonMat.uniforms.uBottomColor.value.set('#cc4a14');
        starfield.visible = true;
      } else if (theme === 'skybridge') {
        // Level 9: High-altitude deep-indigo aurora nebula sky-bridge & asteroid silhouettes!
        scene.background = new THREE.Color('#070b28');
        scene.fog = new THREE.FogExp2('#101948', 0.0036);
        hemiLight.color.set('#9effef');
        hemiLight.groundColor.set('#3f2285');
        hemiLight.intensity = 1.52;
        dirLight.color.set('#e6f7ff');
        dirLight.intensity = 1.48;
        rimLight.color.set('#b85cff');
        rimLight.intensity = 1.05;
        earth.visible = true;
        ringedPlanet.visible = true;
        ridgeGroup.visible = false;
        asteroidGroup.visible = true;
        horizonCylinder.visible = true;
        horizonMat.uniforms.uTopColor.value.set('#080d2e');
        horizonMat.uniforms.uMidColor.value.set('#3b1f82');
        horizonMat.uniforms.uBottomColor.value.set('#12858c');
        starfield.visible = true;
      } else if (theme === 'citadel') {
        // Level 10: Regal electric-gold, royal-violet & cyan Neon Galaxy Citadel!
        scene.background = new THREE.Color('#0a0624');
        scene.fog = new THREE.FogExp2('#1a0e44', 0.0036);
        hemiLight.color.set('#fff0b3');
        hemiLight.groundColor.set('#4c1c94');
        hemiLight.intensity = 1.55;
        dirLight.color.set('#fff8dc');
        dirLight.intensity = 1.52;
        rimLight.color.set('#2cf4ff');
        rimLight.intensity = 1.05;
        earth.visible = true;
        ringedPlanet.visible = true;
        ridgeGroup.visible = false;
        citadelSkyGroup.visible = true;
        horizonCylinder.visible = true;
        horizonMat.uniforms.uTopColor.value.set('#0c072b');
        horizonMat.uniforms.uMidColor.value.set('#4d1b8a');
        horizonMat.uniforms.uBottomColor.value.set('#a87212');
        starfield.visible = true;
      } else {
        // Default starry lunar space vista (Levels 1 & 2)
        scene.background = new THREE.Color('#06091c');
        scene.fog = new THREE.FogExp2('#0b1130', 0.005);
        hemiLight.color.set('#78d7ff');
        hemiLight.groundColor.set('#311a66');
        hemiLight.intensity = 1.25;
        dirLight.color.set('#cbeeff');
        dirLight.intensity = 1.35;
        rimLight.color.set('#ff56e8');
        rimLight.intensity = 0.65;
        earth.visible = true;
        ringedPlanet.visible = true;
        ridgeGroup.visible = true;
        horizonCylinder.visible = true;
        horizonMat.uniforms.uTopColor.value.set('#070b24');
        horizonMat.uniforms.uMidColor.value.set('#2d1666');
        horizonMat.uniforms.uBottomColor.value.set('#0e4d6c');
        starfield.visible = true;
      }
    },
    update(time: number, playerZ: number) {
      group.position.z = playerZ;
      earth.rotation.y = time * 0.05;
      ringedPlanet.rotation.y = -time * 0.04;
      starfield.rotation.y = time * 0.004;
      if (asteroidGroup.visible) {
        asteroidGroup.rotation.y = time * 0.012;
      }
      if (citadelSkyGroup.visible) {
        citadelSkyGroup.rotation.y = -time * 0.015;
      }
    },
  };
}
