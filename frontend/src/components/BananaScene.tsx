import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { createBananaGeometry, createSkinTexture, skinColor } from '../lib/bananaGeometry'

interface SceneProps {
  /** 0..1, diperbarui oleh ScrollTrigger tanpa re-render React */
  progress: React.MutableRefObject<number>
  /** Elemen DOM untuk braket HUD; diposisikan dari proyeksi bounding box nyata */
  hud?: React.RefObject<HTMLDivElement | null>
  still?: boolean
  /** Mode tangkapan layar: tahap tetap, tanpa gerak, tanpa debu */
  capture?: number
  onReady?: () => void
  /** false = render dihentikan (di luar viewport) untuk menghemat GPU */
  active?: boolean
}

const _c = new THREE.Color()
const _v = new THREE.Vector3()

interface Assets {
  geometry: THREE.BufferGeometry
  tex: THREE.Texture
}

/** Beri browser kesempatan menggambar/merespons input di antara pekerjaan berat. */
const yieldToMain = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

function Banana({ progress, hud, still, capture, onReady, geometry, tex }: SceneProps & Assets) {
  const group = useRef<THREE.Group>(null)
  const mesh = useRef<THREE.Mesh>(null)
  const { viewport, camera, size } = useThree()
  // Disimpan di ref: callback baru dari parent tidak boleh memicu inisialisasi ulang scene.
  const readyRef = useRef(onReady)
  readyRef.current = onReady
  const frames = useRef(0)
  const box = useRef<{ el: HTMLDivElement | null; key: string }>({ el: null, key: '' })
  const pointer = useRef({ x: 0, y: 0, sx: 0, sy: 0 })
  const smoothed = useRef(capture ?? progress.current)

  const uniforms = useMemo(() => ({ uRipe: { value: 0 } }), [])
  const corners = useMemo(() => {
    const b = geometry.boundingBox!
    const out: THREE.Vector3[] = []
    for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) out.push(new THREE.Vector3(x, y, z))
    return out
  }, [geometry])

  const material = useMemo(() => {
    const m = new THREE.MeshPhysicalMaterial({
      color: skinColor(0),
      map: tex,
      roughness: 0.46,
      metalness: 0,
      clearcoat: 0.28,
      clearcoatRoughness: 0.42,
      sheen: 0.5,
      sheenColor: new THREE.Color('#e8ffb0'),
      sheenRoughness: 0.6,
    })
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uRipe = uniforms.uRipe
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           attribute float aStem; attribute float aTip; attribute float aEdge;
           varying float vStem; varying float vTip; varying float vEdge;`,
        )
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n vStem = aStem; vTip = aTip; vEdge = aEdge;`)
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uRipe; varying float vStem; varying float vTip; varying float vEdge;`,
        )
        .replace(
          '#include <map_fragment>',
          `
          vec4 skin = texture2D( map, vMapUv );
          float spots = skin.r; float blotch = skin.g; float fibre = skin.b;
          vec3 base = diffuseColor.rgb;
          base *= 1.0 + (fibre - 0.25) * 0.10;
          // rusuk sedikit lebih hijau/gelap seperti pisang asli
          base = mix(base, base * vec3(0.78, 0.9, 0.55), vEdge * 0.65 * (1.0 - smoothstep(0.5, 0.9, uRipe)));
          base = mix(base, base * 0.78, vEdge * 0.35);
          float sp = smoothstep(0.5, 0.85, uRipe);
          base = mix(base, vec3(0.19, 0.105, 0.045), clamp(spots * 2.0, 0.0, 1.0) * sp * 0.95);
          base = mix(base, vec3(0.34, 0.19, 0.08), blotch * smoothstep(0.62, 0.98, uRipe) * 0.75);
          vec3 stemCol = mix(vec3(0.27, 0.34, 0.11), vec3(0.22, 0.15, 0.07), smoothstep(0.45, 1.0, uRipe));
          base = mix(base, stemCol, vStem);
          base = mix(base, vec3(0.055, 0.04, 0.025), vTip);
          diffuseColor.rgb = base;
          `,
        )
    }
    return m
  }, [tex, uniforms])

  useEffect(() => {
    if (still || capture !== undefined) return
    const move = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => window.removeEventListener('pointermove', move)
  }, [still, capture])

  useEffect(() => () => material.dispose(), [material])

  useFrame((state, dt) => {
    const g = group.current
    if (!g) return
    // Frame ke-2 = pisang sudah benar-benar tergambar; poster boleh memudar.
    if (frames.current < 2 && ++frames.current === 2) readyRef.current?.()
    const target = capture ?? progress.current
    // peredaman agar warna berubah halus saat scroll; tanpa peredaman bila gerak dikurangi/capture
    smoothed.current = capture !== undefined || still ? target : smoothed.current + (target - smoothed.current) * Math.min(1, dt * 5)
    const p = smoothed.current
    uniforms.uRipe.value = p
    skinColor(p, _c)
    material.color.copy(_c)
    material.roughness = THREE.MathUtils.lerp(0.42, 0.62, p)

    const t = capture !== undefined || still ? 0 : state.clock.elapsedTime
    const pt = pointer.current
    pt.sx += (pt.x - pt.sx) * Math.min(1, dt * 3)
    pt.sy += (pt.y - pt.sy) * Math.min(1, dt * 3)

    const wide = viewport.width / viewport.height > 1.1
    const s = Math.min(1.05, (viewport.width * (wide ? 0.47 : 0.92)) / 3.95)
    g.scale.setScalar(s)
    g.position.set(wide ? viewport.width * 0.1 : 0, (wide ? 0.05 : viewport.height * 0.17) + Math.sin(t * 0.9) * 0.07, 0)
    g.rotation.set(
      0.18 + Math.sin(t * 0.55) * 0.05 + pt.sy * 0.12,
      -0.55 + Math.sin(t * 0.33) * 0.14 + pt.sx * 0.28 + p * 1.15,
      -0.28 + Math.sin(t * 0.42) * 0.03,
    )

    // Braket HUD: proyeksi 8 sudut bounding box ke layar
    const el = hud?.current
    if (el && size.width >= 640) {
      g.updateMatrixWorld()
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
      for (const c of corners) {
        _v.copy(c).applyMatrix4(g.matrixWorld).project(camera)
        const x = (_v.x * 0.5 + 0.5) * size.width
        const y = (-_v.y * 0.5 + 0.5) * size.height
        minX = Math.min(minX, x); maxX = Math.max(maxX, x)
        minY = Math.min(minY, y); maxY = Math.max(maxY, y)
      }
      const pad = 18
      // Hanya sentuh DOM bila nilainya berubah; posisi memakai transform (tanpa layout).
      const x = Math.round(minX - pad), y = Math.round(minY - pad)
      const w = Math.round(maxX - minX + pad * 2), h = Math.round(maxY - minY + pad * 2)
      const key = `${x},${y},${w},${h}`
      if (box.current.el !== el || box.current.key !== key) {
        box.current = { el, key }
        el.style.transform = `translate3d(${x}px, ${y}px, 0)`
        el.style.width = `${w}px`
        el.style.height = `${h}px`
      }
    }
  })

  return (
    <group ref={group}>
      <mesh ref={mesh} geometry={geometry} material={material} />
    </group>
  )
}

function Motes({ count = 70 }: { count?: number }) {
  const ref = useRef<THREE.Points>(null)
  const positions = useMemo(() => {
    const a = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      a[i * 3] = (Math.random() - 0.5) * 9
      a[i * 3 + 1] = (Math.random() - 0.5) * 5.5
      a[i * 3 + 2] = (Math.random() - 0.5) * 4 - 0.5
    }
    return a
  }, [count])
  useFrame((_, dt) => {
    if (ref.current) {
      ref.current.rotation.y += dt * 0.02
      ref.current.position.y = Math.sin(performance.now() / 6000) * 0.12
    }
  })
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.022} color="#D4F478" transparent opacity={0.55} sizeAttenuation depthWrite={false} />
    </points>
  )
}

type Lf = { ring?: boolean; intensity: number; color: string; position: [number, number, number]; scale: [number, number, number] }
const LIGHTFORMERS: Lf[] = [
  { intensity: 3.2, color: '#fff4dc', position: [-4, 3, 3], scale: [5, 3, 1] },
  { intensity: 2.2, color: '#d4f478', position: [5, 1, -2], scale: [3, 5, 1] },
  { ring: true, intensity: 1.4, color: '#ffffff', position: [0, 4, 1], scale: [4, 4, 4] },
  { intensity: 0.6, color: '#2f6b4a', position: [0, -4, 2], scale: [8, 2, 1] },
]

/** Pengganti ringan <Environment> + <Lightformer> (drei) dengan hasil render yang sama. */
function StudioEnvironment() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  useLayoutEffect(() => {
    const studio = new THREE.Scene()
    const meshes = LIGHTFORMERS.map((l) => {
      const mesh = new THREE.Mesh(
        l.ring ? new THREE.RingGeometry(0.25, 0.5, 64) : new THREE.PlaneGeometry(1, 1),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(l.color).multiplyScalar(l.intensity), side: THREE.DoubleSide, toneMapped: false }),
      )
      mesh.position.set(...l.position)
      mesh.scale.set(...l.scale)
      mesh.lookAt(0, 0, 0)
      studio.add(mesh)
      return mesh
    })
    const target = new THREE.WebGLCubeRenderTarget(256)
    target.texture.type = THREE.HalfFloatType
    new THREE.CubeCamera(0.1, 1000, target).update(gl, studio)
    scene.environment = target.texture
    scene.environmentIntensity = 0.9
    return () => {
      scene.environment = null
      target.dispose()
      for (const m of meshes) {
        m.geometry.dispose()
        m.material.dispose()
      }
    }
  }, [gl, scene])
  return null
}

/** Harus menjadi anak terakhir Canvas: compile shader tanpa memblokir main thread, baru mulai render. */
function Warmup({ tex, onCompiled }: { tex: THREE.Texture; onCompiled: () => void }) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  useEffect(() => {
    let cancelled = false
    void (async () => {
      await yieldToMain()
      if (cancelled) return
      gl.initTexture(tex)
      await yieldToMain()
      if (cancelled) return
      await gl.compileAsync(scene, camera)
      if (!cancelled) onCompiled()
    })()
    return () => {
      cancelled = true
    }
  }, [gl, scene, camera, tex, onCompiled])
  return null
}

/** Turunkan resolusi render sekali saja bila perangkat terbukti tidak kuat (< ~45 fps). */
function AdaptiveDpr() {
  const setDpr = useThree((s) => s.setDpr)
  const sample = useRef({ n: 0, t: 0 })
  useFrame((_, dt) => {
    const m = sample.current
    if (m.n > 150 || dt > 0.2) return // abaikan jeda tab/scroll keluar layar
    m.n++
    if (m.n > 30) m.t += dt
    if (m.n === 150 && m.t / 120 > 1 / 45) setDpr(1)
  })
  return null
}

export default function BananaScene(props: SceneProps) {
  const { still, capture } = props
  const lowPower = typeof navigator !== 'undefined' && (navigator.hardwareConcurrency ?? 8) <= 4
  const [assets, setAssets] = useState<Assets | null>(null)
  const [compiled, setCompiled] = useState(false)
  const markCompiled = useMemo(() => () => setCompiled(true), [])

  // Geometri dan tekstur dibuat bertahap agar tidak menjadi satu long task.
  useEffect(() => {
    let cancelled = false
    let made: Partial<Assets> = {}
    void (async () => {
      const small = window.innerWidth < 640 && capture === undefined
      made.geometry = small ? createBananaGeometry(168, 40) : createBananaGeometry()
      await yieldToMain()
      if (cancelled) return
      made.tex = createSkinTexture()
      await yieldToMain()
      if (!cancelled) setAssets(made as Assets)
    })()
    return () => {
      cancelled = true
      made.geometry?.dispose()
      made.tex?.dispose()
      made = {}
    }
  }, [capture])

  if (!assets) return null
  return (
    <Canvas
      camera={{ position: [0, 0, 7], fov: 30, near: 0.1, far: 40 }}
      dpr={capture !== undefined ? 2 : [1, lowPower ? 1 : 1.35]}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: capture !== undefined }}
      frameloop={!compiled || props.active === false ? 'never' : 'always'}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1.05
        gl.setClearColor(0x000000, 0)
      }}
      style={{ position: 'absolute', inset: 0 }}
      aria-hidden="true"
    >
      <ambientLight intensity={0.55} color="#cfe8c8" />
      <directionalLight position={[-3.5, 4, 5]} intensity={2.4} color="#fff0cf" />
      <directionalLight position={[4.5, 1.5, -3]} intensity={3.2} color="#d4f478" />
      <pointLight position={[0, -3, 2.5]} intensity={8} color="#2f6b4a" distance={9} />
      <StudioEnvironment />
      <Banana {...props} {...assets} />
      {!still && capture === undefined && <Motes />}
      {capture === undefined && <AdaptiveDpr />}
      <Warmup tex={assets.tex} onCompiled={markCompiled} />
    </Canvas>
  )
}
