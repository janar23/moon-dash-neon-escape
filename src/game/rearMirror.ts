import * as THREE from 'three';

/**
 * Real-time Rear-View Visor Mirror.
 *
 * Uses a secondary backward-facing PerspectiveCamera rendered into an offscreen
 * WebGLRenderTarget and blitted via a horizontally-flipped screen-space quad
 * directly inside the exact scissor/viewport rectangle of `#rear-mirror-window`.
 *
 * Rendering through a RenderTarget + flipped UV quad guarantees true mirror
 * reflection without breaking WebGL front/back-face culling on 3D geometry.
 */
export class RearViewMirror {
  public readonly camera: THREE.PerspectiveCamera;
  private readonly renderTarget: THREE.WebGLRenderTarget;
  private readonly blitScene: THREE.Scene;
  private readonly blitCamera: THREE.OrthographicCamera;
  private readonly blitMaterial: THREE.ShaderMaterial;

  constructor() {
    this.camera = new THREE.PerspectiveCamera(72, 2.8, 0.25, 220);

    this.renderTarget = new THREE.WebGLRenderTarget(512, 180, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      depthBuffer: true,
    });

    this.blitScene = new THREE.Scene();
    this.blitCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.blitMaterial = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: this.renderTarget.texture },
        uDanger: { value: 0 },
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float uDanger;
        uniform float uTime;
        varying vec2 vUv;

        void main() {
          // Horizontal flip for true rear-view mirror reflection
          vec2 mirroredUv = vec2(1.0 - vUv.x, vUv.y);
          vec4 col = texture2D(tDiffuse, mirroredUv);

          // Subtle sci-fi visor scanline & cyan sheen
          float scan = sin(vUv.y * 120.0 + uTime * 4.0) * 0.03;
          col.rgb += vec3(0.02, 0.06, 0.09) + scan;

          // Edge vignette + danger pulse when chaser alien is close behind
          vec2 centered = vUv * 2.0 - 1.0;
          float edge = smoothstep(0.55, 1.15, length(centered));
          vec3 tint = mix(vec3(0.04, 0.22, 0.34), vec3(1.0, 0.14, 0.56), uDanger);
          col.rgb = mix(col.rgb, tint, edge * (0.28 + uDanger * 0.38));

          gl_FragColor = vec4(col.rgb, 1.0);
        }
      `,
      depthTest: false,
      depthWrite: false,
    });

    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.blitMaterial);
    this.blitScene.add(quad);
  }

  public syncFromPlayer(
    playerPos: THREE.Vector3,
    eyeHeight: number,
    yaw: number,
    pitch: number,
  ): void {
    // Position slightly above & behind the helmet visor looking backward
    this.camera.position.set(playerPos.x, playerPos.y + eyeHeight + 0.18, playerPos.z);

    // Look directly opposite player's facing yaw, keeping pitch gentle so ground & chasers stay framed
    const rearYaw = yaw + Math.PI;
    const clampedPitch = THREE.MathUtils.clamp(-pitch * 0.25 - 0.08, -0.35, 0.18);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.set(clampedPitch, rearYaw, 0);
  }

  public render(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    windowEl: HTMLElement,
    dangerAmount: number,
    time: number,
  ): void {
    const rect = windowEl.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;

    const aspect = rect.width / rect.height;
    if (Math.abs(this.camera.aspect - aspect) > 0.01) {
      this.camera.aspect = aspect;
      this.camera.updateProjectionMatrix();
    }

    // 1. Render backward scene into offscreen render target
    const prevTarget = renderer.getRenderTarget();
    renderer.setRenderTarget(this.renderTarget);
    renderer.setScissorTest(false);
    renderer.clear();
    renderer.render(scene, this.camera);
    renderer.setRenderTarget(prevTarget);

    // 2. Blit horizontally flipped mirror into exact screen-space rectangle
    const canvasRect = renderer.domElement.getBoundingClientRect();
    const x = Math.round(rect.left - canvasRect.left);
    const y = Math.round(canvasRect.bottom - rect.bottom);
    const w = Math.round(rect.width);
    const h = Math.round(rect.height);

    if (w <= 0 || h <= 0) return;

    this.blitMaterial.uniforms.uDanger.value = dangerAmount;
    this.blitMaterial.uniforms.uTime.value = time;

    renderer.setScissorTest(true);
    renderer.setScissor(x, y, w, h);
    renderer.setViewport(x, y, w, h);
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(this.blitScene, this.blitCamera);
    renderer.autoClear = true;
    renderer.setScissorTest(false);

    // Restore full viewport for next frame
    renderer.setViewport(0, 0, canvasRect.width, canvasRect.height);
  }

  public dispose(): void {
    this.renderTarget.dispose();
    this.blitMaterial.dispose();
  }
}
