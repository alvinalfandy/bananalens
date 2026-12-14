import * as THREE from 'three'

/**
 * Geometri pisang prosedural (tanpa aset eksternal, tanpa masalah lisensi).
 * Sapuan penampang pentagon-membulat sepanjang busur, dengan profil radius
 * (tangkai → badan → ujung kelopak) dan atribut per-vertex untuk shader:
 *  aStem  = bagian tangkai, aTip = ujung gelap, aEdge = kedekatan dengan rusuk.
 */
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

function pentagon(theta: number) {
  const seg = (Math.PI * 2) / 5
  const a = ((theta % seg) + seg) % seg
  return Math.cos(Math.PI / 5) / Math.cos(a - seg / 2)
}

export function createBananaGeometry(lengthSeg = 240, radialSeg = 48) {
  const R0 = 0.37
  const arc = 0.95 // setengah sudut busur (rad)
  const Rc = 2.35 // jari-jari kelengkungan

  const centre = (t: number) => {
    const a = THREE.MathUtils.lerp(-arc, arc, t)
    // lengkung utama + sedikit puntiran pada sumbu z agar tidak datar
    return new THREE.Vector3(Rc * Math.sin(a), Rc * (1 - Math.cos(a)) - 0.55, 0.22 * Math.sin(t * Math.PI * 1.15 - 0.2))
  }

  const pos: number[] = []
  const nor: number[] = []
  const uv: number[] = []
  const stem: number[] = []
  const tip: number[] = []
  const edge: number[] = []
  const idx: number[] = []

  const up = new THREE.Vector3(0, 0, 1)
  const P = new THREE.Vector3()
  const T = new THREE.Vector3()
  const N = new THREE.Vector3()
  const B = new THREE.Vector3()

  for (let i = 0; i <= lengthSeg; i++) {
    const t = i / lengthSeg
    P.copy(centre(t))
    const e = 1e-3
    T.copy(centre(Math.min(1, t + e))).sub(centre(Math.max(0, t - e))).normalize()
    N.crossVectors(up, T).normalize()
    B.crossVectors(T, N).normalize()

    // Profil radius
    const u = Math.min(1, Math.max(0, (t - 0.1) / 0.78))
    const body = Math.pow(Math.sin(Math.PI * u), 0.42)
    const rBody = 0.2 + 0.8 * body
    const rStem = 0.17
    let r = THREE.MathUtils.lerp(rStem, rBody, smooth(0.07, 0.24, t))
    if (t > 0.5) r = rBody
    // tutup ujung (setengah bola kecil) agar tidak berlubang
    const capStart = 0.972
    if (t > capStart) r *= Math.sqrt(Math.max(0, 1 - Math.pow((t - capStart) / (1 - capStart), 2)))
    if (t < 0.012) r *= Math.sqrt(Math.max(0, 1 - Math.pow((0.012 - t) / 0.012, 2)))

    const ridge = smooth(0.1, 0.3, t) * (1 - smooth(0.82, 0.97, t)) // rusuk menonjol di badan
    const stemMask = 1 - smooth(0.085, 0.16, t)
    const tipMask = smooth(0.955, 0.975, t)

    for (let j = 0; j <= radialSeg; j++) {
      const th = (j / radialSeg) * Math.PI * 2
      const pent = pentagon(th + Math.PI / 10)
      const k = 0.62 * ridge + 0.08
      const shape = THREE.MathUtils.lerp(1, pent, k)
      const rad = R0 * r * shape
      const cx = Math.cos(th)
      const cy = Math.sin(th) * 0.93
      const x = P.x + (N.x * cx + B.x * cy) * rad
      const y = P.y + (N.y * cx + B.y * cy) * rad
      const z = P.z + (N.z * cx + B.z * cy) * rad
      pos.push(x, y, z)
      nor.push(0, 0, 0)
      uv.push(t * 3.2, j / radialSeg)
      stem.push(stemMask)
      tip.push(tipMask)
      // 1 di sudut pentagon (rusuk), 0 di tengah sisi
      edge.push(THREE.MathUtils.clamp((pent - 0.81) / 0.19, 0, 1) * ridge)
    }
  }

  const stride = radialSeg + 1
  for (let i = 0; i < lengthSeg; i++) {
    for (let j = 0; j < radialSeg; j++) {
      const a = i * stride + j
      const b = a + stride
      idx.push(a, b, a + 1, b, b + 1, a + 1)
    }
  }

  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute('aStem', new THREE.Float32BufferAttribute(stem, 1))
  g.setAttribute('aTip', new THREE.Float32BufferAttribute(tip, 1))
  g.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 1))
  g.setIndex(idx)
  g.computeVertexNormals()
  // Jahitan UV pada j=0/j=radialSeg: samakan normal agar tidak terlihat garis
  const n = g.getAttribute('normal') as THREE.BufferAttribute
  for (let i = 0; i <= lengthSeg; i++) {
    const a = i * stride
    const b = a + radialSeg
    const x = (n.getX(a) + n.getX(b)) / 2
    const y = (n.getY(a) + n.getY(b)) / 2
    const z = (n.getZ(a) + n.getZ(b)) / 2
    n.setXYZ(a, x, y, z)
    n.setXYZ(b, x, y, z)
  }
  g.computeBoundingBox()
  g.center()
  return g
}

/** Tekstur prosedural: R = bintik gula, G = bercak/memar, B = serat memanjang. */
export function createSkinTexture(size = 1024) {
  const c = document.createElement('canvas')
  c.width = size
  c.height = size / 2
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, c.width, c.height)
  let seed = 1337
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)

  // Serat memanjang (kanal B)
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 900; i++) {
    const x = rnd() * c.width
    const y = rnd() * c.height
    const len = 40 + rnd() * 220
    ctx.strokeStyle = `rgba(0,0,${Math.floor(30 + rnd() * 90)},1)`
    ctx.lineWidth = 0.6 + rnd() * 1.2
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + len, y + (rnd() - 0.5) * 6)
    ctx.stroke()
  }
  // Bercak besar (kanal G)
  for (let i = 0; i < 26; i++) {
    const x = rnd() * c.width
    const y = rnd() * c.height
    const r = 18 + rnd() * 60
    const gr = ctx.createRadialGradient(x, y, 0, x, y, r)
    gr.addColorStop(0, 'rgba(0,200,0,0.75)')
    gr.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = gr
    ctx.beginPath()
    ctx.ellipse(x, y, r * (1.2 + rnd()), r, rnd() * 0.5, 0, Math.PI * 2)
    ctx.fill()
  }
  // Bintik gula (kanal R), dibuat berkelompok
  for (let i = 0; i < 760; i++) {
    const x = rnd() * c.width
    const y = rnd() * c.height
    const r = 2.2 + Math.pow(rnd(), 2.2) * 9
    const a = 0.55 + rnd() * 0.45
    const gr = ctx.createRadialGradient(x, y, 0, x, y, r)
    gr.addColorStop(0, `rgba(255,0,0,${a})`)
    gr.addColorStop(0.7, `rgba(180,0,0,${a * 0.6})`)
    gr.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = gr
    ctx.beginPath()
    ctx.ellipse(x, y, r * (1 + rnd() * 1.4), r, rnd() * 3, 0, Math.PI * 2)
    ctx.fill()
  }
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.colorSpace = THREE.NoColorSpace // data, bukan warna
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

/** Warna kulit per tahap pematangan (0 → 1). Hanya ilustrasi. */
const STOPS: [number, THREE.Color][] = [
  [0.0, new THREE.Color('#4f8f34')],
  [0.3, new THREE.Color('#9db63e')],
  [0.52, new THREE.Color('#e9c535')],
  [0.72, new THREE.Color('#dca42a')],
  [0.86, new THREE.Color('#8a5a28')],
  [1.0, new THREE.Color('#5b3a20')],
]

export function skinColor(t: number, out = new THREE.Color()) {
  t = Math.min(1, Math.max(0, t))
  for (let i = 0; i < STOPS.length - 1; i++) {
    const [a, ca] = STOPS[i]
    const [b, cb] = STOPS[i + 1]
    if (t <= b) return out.copy(ca).lerp(cb, (t - a) / (b - a))
  }
  return out.copy(STOPS[STOPS.length - 1][1])
}
