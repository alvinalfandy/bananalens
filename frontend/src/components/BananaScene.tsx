import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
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
  study?: boolean
}

const _c = new THREE.Color()
const _v = new THREE.Vector3()

function Banana({ progress, hud, still, capture, onReady, study }: SceneProps) {
  const group = useRef<THREE.Group>(null)
  const mesh = useRef<THREE.Mesh>(null)
  const { viewport, camera, size } = useThree()
  const pointer = useRef({ x: 0, y: 0, sx: 0, sy: 0 })
  const smoothed = useRef(capture ?? progress.current)

  const geometry = useMemo(() => createBananaGeometry(), [])
  const tex = useMemo(() => createSkinTexture(), [])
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
    // Tunggu bingkai yang benar-benar selesai digambar oleh R3F.
    // Hindari kompilasi shader dan render sinkron kedua di thread utama.
    const fruit = mesh.current
    let frame = 0
    if (fruit) {
      fruit.onAfterRender = () => {
        fruit.onAfterRender = () => {}
        frame = requestAnimationFrame(() => onReady?.())
      }
    }
    const move = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1
    }
    if (!still && capture === undefined) window.addEventListener('pointermove', move, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      if (fruit) fruit.onAfterRender = () => {}
      window.removeEventListener('pointermove', move)
      geometry.dispose()
      tex.dispose()
      material.dispose()
    }
  }, [geometry, tex, material, still, capture, onReady])

  useFrame((state, dt) => {
    const g = group.current
    if (!g) return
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
    const s = study ? Math.min(1.22, viewport.width * .82 / 3.95) : Math.min(1.05, (viewport.width * (wide ? 0.47 : 0.92)) / 3.95)
    g.scale.setScalar(s)
    g.position.set(!study && wide ? viewport.width * 0.1 : 0, (study ? 0 : wide ? 0.05 : viewport.height * 0.17) + Math.sin(t * 0.9) * 0.07, 0)
    g.rotation.set(
      0.18 + Math.sin(t * 0.55) * 0.05 + pt.sy * 0.12,
      -0.55 + Math.sin(t * 0.33) * 0.14 + pt.sx * 0.28 + p * 1.15,
      -0.28 + Math.sin(t * 0.42) * 0.03,
    )

    // Braket HUD: proyeksi 8 sudut bounding box ke layar
    const el = hud?.current
    if (el) {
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
      el.style.setProperty('--hx', `${(minX - pad).toFixed(1)}px`)
      el.style.setProperty('--hy', `${(minY - pad).toFixed(1)}px`)
      el.style.setProperty('--hw', `${(maxX - minX + pad * 2).toFixed(1)}px`)
      el.style.setProperty('--hh', `${(maxY - minY + pad * 2).toFixed(1)}px`)
      if (!el.dataset.ready) el.dataset.ready = '1'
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

export default function BananaScene(props: SceneProps) {
  const { still, capture } = props
  const lowPower = typeof navigator !== 'undefined' && (navigator.hardwareConcurrency ?? 8) <= 4
  return (
    <Canvas
      camera={{ position: [0, 0, 7], fov: 30, near: 0.1, far: 40 }}
      dpr={capture !== undefined ? 2 : [1, lowPower || props.study ? 1 : 1.35]}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: capture !== undefined }}
      frameloop={props.active === false ? 'never' : 'always'}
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
      <Environment resolution={256} frames={1} background={false} environmentIntensity={0.9}>
        <Lightformer form="rect" intensity={3.2} color="#fff4dc" position={[-4, 3, 3]} scale={[5, 3, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={2.2} color="#d4f478" position={[5, 1, -2]} scale={[3, 5, 1]} target={[0, 0, 0]} />
        <Lightformer form="ring" intensity={1.4} color="#ffffff" position={[0, 4, 1]} scale={4} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={0.6} color="#2f6b4a" position={[0, -4, 2]} scale={[8, 2, 1]} target={[0, 0, 0]} />
      </Environment>
      <Banana {...props} />
      {!still && capture === undefined && <Motes />}
    </Canvas>
  )
}
