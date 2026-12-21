import * as THREE from 'three';
import type { LevelNumber } from '../game/progress';
import { buildLevel1 } from './level1';
import { buildLevel2 } from './level2';
import { buildLevel3 } from './level3';
import { buildLevel4 } from './level4';
import { buildLevel5 } from './level5';
import { buildLevel6 } from './level6';
import { buildLevel7 } from './level7';
import { buildLevel8 } from './level8';
import { buildLevel9 } from './level9';
import { buildLevel10 } from './level10';
import type { BuiltLevel } from './types';

/**
 * Dispose all geometries, materials, and textures attached to a level group
 * so switching levels never leaks WebGL resources.
 */
export function disposeLevelObjectTree(root: THREE.Object3D): void {
  const disposedGeos = new Set<THREE.BufferGeometry>();
  const disposedMats = new Set<THREE.Material>();
  const disposedTexs = new Set<THREE.Texture>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && !disposedGeos.has(mesh.geometry)) {
      disposedGeos.add(mesh.geometry);
      mesh.geometry.dispose();
    }
    const matOrArr = mesh.material;
    if (!matOrArr) return;
    const mats = Array.isArray(matOrArr) ? matOrArr : [matOrArr];
    for (const mat of mats) {
      if (disposedMats.has(mat)) continue;
      disposedMats.add(mat);
      const maybeMap = (mat as THREE.MeshStandardMaterial).map;
      if (maybeMap && !disposedTexs.has(maybeMap)) {
        disposedTexs.add(maybeMap);
        maybeMap.dispose();
      }
      mat.dispose();
    }
  });
}

/**
 * Multi-level registry (Levels 1–10).
 */
export function buildLevelByNumber(levelNumber: LevelNumber): BuiltLevel {
  switch (levelNumber) {
    case 1:
      return buildLevel1();
    case 2:
      return buildLevel2();
    case 3:
      return buildLevel3();
    case 4:
      return buildLevel4();
    case 5:
      return buildLevel5();
    case 6:
      return buildLevel6();
    case 7:
      return buildLevel7();
    case 8:
      return buildLevel8();
    case 9:
      return buildLevel9();
    case 10:
      return buildLevel10();
    default:
      return buildLevel1();
  }
}
