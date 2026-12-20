import * as THREE from 'three';
import type { LevelNumber } from '../game/progress';
import { buildLevel1 } from './level1';
import { buildLevel2 } from './level2';
import { buildLevel3 } from './level3';
import { buildLevel4 } from './level4';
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
 * Multi-level registry. Levels 2, 3, and 4 builders plug in here cleanly.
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
    default:
      return buildLevel1();
  }
}
