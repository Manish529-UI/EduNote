import * as T from "three"
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js"
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js"

const tau = Math.PI * 2
const subjects = [
  ["Physics", "ATOMIC STRUCTURE", "#465bff", "#2330b2"],
  ["Biology", "PHOTOSYNTHESIS", "#a374ff", "#6433b8"],
  ["Maths", "QUADRATIC EQUATIONS", "#ff805b", "#d5402d"],
]

// Paint the jacket in local UV space so lettering and foil lines follow the spine.
function jacket(index) {
  const [title, topic, bright, deep] = subjects[index]
  const surface = document.createElement("canvas")
  surface.width = 768
  surface.height = 960
  const ctx = surface.getContext("2d")
  const dye = ctx.createLinearGradient(0, 0, 640, 920)
  dye.addColorStop(0, bright)
  dye.addColorStop(1, deep)
  ctx.fillStyle = dye
  ctx.fillRect(0, 0, 768, 960)
  ctx.strokeStyle = "#ffffff15"
  ctx.lineWidth = 1
  for (let n = 0; n < 960; n += 44) {
    ctx.beginPath()
    ctx.moveTo(0, n)
    ctx.lineTo(768, n)
    ctx.moveTo(n, 0)
    ctx.lineTo(n, 960)
    ctx.stroke()
  }
  ctx.fillStyle = "#fff"
  ctx.font = 'bold 35px "DM Sans Variable", sans-serif'
  ctx.fillText("EduNote", 185, 122)
  ctx.beginPath()
  ctx.moveTo(120, 91)
  ctx.lineTo(142, 101)
  ctx.lineTo(142, 131)
  ctx.lineTo(120, 121)
  ctx.moveTo(169, 91)
  ctx.lineTo(147, 101)
  ctx.lineTo(147, 131)
  ctx.lineTo(169, 121)
  ctx.fill()
  ctx.font = '800 132px "Plus Jakarta Sans Variable", sans-serif'
  ctx.letterSpacing = "-4px"
  ctx.fillText(title, 110, 322)
  ctx.font = "bold 23px sans-serif"
  ctx.letterSpacing = "4px"
  ctx.fillText(topic, 121, 386)
  ctx.strokeStyle = "#ffffffa8"
  ctx.lineWidth = 2.2
  for (let i = 0; i < 30; i++) {
    ctx.beginPath()
    ctx.moveTo(-20, 640 + i * 11)
    ctx.bezierCurveTo(275, 1050 - i * 11, 465, 180 + i * 9, 860, 636 + i * 16)
    ctx.stroke()
  }
  ctx.fillStyle = "#ffffffdc"
  ctx.font = "bold 20px sans-serif"
  ctx.fillText("NOTES    /    0" + (index + 1), 220, 892)
  const texture = new T.CanvasTexture(surface)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

const material = (color, metalness = 0, roughness = 0.32) =>
  new T.MeshStandardMaterial({ color, metalness, roughness })
function add(parent, object, x = 0, y = 0, z = 0) {
  object.position.set(x, y, z)
  parent.add(object)
  return object
}
function mesh(parent, geometry, mat, ...xyz) {
  return add(parent, new T.Mesh(geometry, mat), ...xyz)
}
const box = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 3, r)
const ball = (r) => new T.SphereGeometry(r, 32, 20)

function notebook(book) {
  const chrome = material(0xe8ecff, 0.96, 0.2)
  const binding = material(0x101336, 0.35)
  const paper = material(0xfffaff, 0, 0.9)
  const edge = material(0xb1b6d8, 0, 0.8)
  const boards = material(subjects[0][3])
  for (const z of [-0.25, 0.25]) mesh(book, box(3.18, 3.98, 0.085, 0.04), boards, 0, 0, z)
  mesh(book, box(3.1, 3.88, 0.43, 0.045), paper)
  for (let i = 0; i < 10; i++) mesh(book, box(3.105, 3.885, 0.008, 0.003), edge, 0, 0, i * 0.04 - 0.18)
  const front = new T.MeshStandardMaterial({ roughness: 0.51, metalness: 0.07 })
  // A rounded rectangular printing surface with planar UVs.
  const shape = new T.Shape()
  const x = 1.56,
    y = 1.96,
    r = 0.075
  shape.moveTo(-x + r, -y)
  shape.lineTo(x - r, -y)
  shape.quadraticCurveTo(x, -y, x, -y + r)
  shape.lineTo(x, y - r)
  shape.quadraticCurveTo(x, y, x - r, y)
  shape.lineTo(-x + r, y)
  shape.quadraticCurveTo(-x, y, -x, y - r)
  shape.lineTo(-x, -y + r)
  shape.quadraticCurveTo(-x, -y, -x + r, -y)
  const face = new T.ShapeGeometry(shape)
  const uv = face.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / (2 * x) + 0.5, uv.getY(i) / (2 * y) + 0.5)
  mesh(book, face, front, 0, 0, 0.294)
  const loop = new T.TorusGeometry(0.352, 0.038, 10, 36)
  const hole = ball(0.083)
  for (let i = 0; i < 12; i++) {
    const row = 1.72 - i * 0.313
    mesh(book, hole, binding, -1.411, row, 0.293).scale.z = 0.09
    mesh(book, loop, chrome, -1.6, row, 0).rotation.x = Math.PI / 2
  }
  for (const [i, c] of [0xffb72d, 0xff658d, 0x59ddff].entries()) {
    mesh(book, box(0.42, 0.42, 0.038, 0.018), material(c), 1.58, 1.34 - i * 0.52, 0.15 - i * 0.12)
  }
  const maps = []
  return {
    change(i) {
      maps[i] ??= jacket(i)
      front.map = maps[i]
      boards.color.set(subjects[i][3])
    },
    dispose() {
      maps.forEach((map) => map.dispose())
    },
  }
}

function pencil(parent) {
  const pen = add(parent, new T.Group(), 2.43, -0.46, 0.71)
  pen.rotation.set(-0.18, 0.35, -0.45)
  function segment(top, bottom, height, y, mat, sides = 32) {
    mesh(pen, new T.CylinderGeometry(top, bottom, height, sides), mat, 0, y, 0)
  }
  const gold = material(0xffac15, 0.1)
  const silver = material(0xe7eaff, 0.89, 0.25)
  segment(0.153, 0.153, 2.55, 0.05, gold, 8)
  segment(0.15, 0.045, 0.42, -1.435, material(0xffd49c), 8)
  segment(0.045, 0.007, 0.135, -1.71, material(0x252347), 8)
  segment(0.155, 0.155, 0.36, 1.56, material(0xff6178))
  segment(0.166, 0.166, 0.31, 1.355, silver)
  for (const y of [1.245, 1.295, 1.42, 1.47]) segment(0.17, 0.17, 0.02, y, silver)
  return pen
}

function atom(parent) {
  const model = add(parent, new T.Group(), -2.26, -0.72, 1.25)
  const orbit = material(0x91bcff, 0.63, 0.2)
  const core = material(0xff6640, 0.23, 0.18)
  const points = Array.from(
    { length: 80 },
    (_, i) => new T.Vector3(0.92 * Math.cos((i * tau) / 80), 0.356 * Math.sin((i * tau) / 80), 0),
  )
  const ring = new T.TubeGeometry(new T.CatmullRomCurve3(points, true), 80, 0.035, 8, true)
  mesh(model, ball(0.265), core)
  for (let i = 0; i < 3; i++) {
    const layer = add(model, new T.Group())
    layer.rotation.set(0.28, -0.09, (i * Math.PI) / 3 + 0.28, "ZXY")
    mesh(layer, ring, orbit)
    mesh(
      layer,
      ball(0.095),
      i === 2 ? core : material(0x445bfc, 0.23, 0.16),
      ...points[i * 20].toArray(),
    )
  }
  return model
}
function star(parent, x, y, z, scale) {
  const s = new T.Shape()
  s.moveTo(0, 1)
  s.bezierCurveTo(0.16, 0.22, 0.22, 0.16, 0.9, 0)
  s.bezierCurveTo(0.22, -0.16, 0.16, -0.22, 0, -1)
  s.bezierCurveTo(-0.16, -0.22, -0.22, -0.16, -0.9, 0)
  s.bezierCurveTo(-0.22, 0.16, -0.16, 0.22, 0, 1)
  const spark = mesh(
    parent,
    new T.ExtrudeGeometry(s, { depth: 0.18, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 5 }),
    material(0xffae20, 0.38, 0.2),
    x,
    y,
    z,
  )
  spark.scale.setScalar(scale)
  spark.rotation.set(0.13, -0.3, -0.24)
  return spark
}

export function mountStudio(canvas, index, reduced) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  })
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-3.45, 3.45, 3.1, -3.1, 0.1, 50)
  camera.position.z = 10
  const pmrem = new T.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  const env = pmrem.fromScene(room, 0, 0.1, 100, { size: 96 })
  room.dispose()
  pmrem.dispose()
  scene.environment = env.texture
  scene.environmentIntensity = 0.66
  add(scene, new T.DirectionalLight(0xfff9f6, 2.05), -4, 6, 4)
  add(scene, new T.DirectionalLight(0xbcd1ff, 1.7), 4, -1, -3)
  const stage = add(scene, new T.Group())
  const book = add(stage, new T.Group(), 0.08, 0.05, 0)
  const cover = notebook(book)
  cover.change(index)
  const pen = pencil(stage)
  const model = atom(stage)
  const spark = star(stage, -2.3, 1.53, 0.6, 0.37)
  star(stage, -2.71, 1.08, 0.5, 0.15)
  const gem = mesh(
    stage,
    new T.TorusGeometry(0.31, 0.12, 18, 44),
    material(0x9663fa, 0.24, 0.25),
    2.21,
    2.21,
    0.4,
  )
  const marble = mesh(stage, ball(0.14), material(0x61d2ff, 0.36, 0.15), -1.5, -2.1, 0.5)
  mesh(stage, ball(0.085), material(0xff7c60, 0.26), 2.52, 1.36, 0.5)
  let frame,
    visible = true,
    previous = 0,
    time = 0,
    spin = 0,
    pending = null
  let targetX = 0,
    targetY = 0,
    angleX = 0,
    angleY = 0
  // Lower the drawing buffer only after sustained slow frames. Keep the UI and
  // the CSS size of the book sharp and stable across device pixel ratios.
  let slowFrames = 0
  let limit = 1030
  function fitCanvas() {
    const width = Math.round(
      Math.min(
        canvas.clientWidth * Math.max(devicePixelRatio, 1.4),
        canvas.clientWidth < 480 ? 690 : 1030,
        limit,
      ),
    )
    if (width > 0 && canvas.width !== width) renderer.setSize(width, (width * 6.2) / 6.9, false)
  }
  function render(now) {
    if (!visible || document.hidden) return
    if (!reduced) frame = requestAnimationFrame(render)
    if (!reduced && now - previous < 30) return
    const elapsed = now - previous
    if (!reduced && previous && limit > 420) {
      slowFrames = elapsed > 80 ? slowFrames + 1 : 0
      if (slowFrames >= 4) {
        limit = Math.max(420, Math.round(canvas.width * 0.7))
        fitCanvas()
        slowFrames = 0
      }
    }
    const dt = Math.min(elapsed / 1000, 0.1)
    previous = now
    if (!reduced) time += dt
    if (spin > 0) {
      spin = Math.max(0, spin - dt * 1.55)
      if (spin < 0.65 && pending !== null) {
        cover.change(pending)
        pending = null
      }
    }
    const smooth = 1 - Math.exp(-dt * 10)
    angleX += (targetX - angleX) * smooth
    angleY += (targetY - angleY) * smooth
    stage.rotation.set(angleY * 0.18, angleX * 0.18, 0)
    book.rotation.set(
      0.24 + angleY * 0.35,
      -0.44 + angleX * 0.7 - Math.PI * (1 - Math.cos(spin * Math.PI)),
      -0.22 + 0.025 * Math.sin(time),
      "ZXY",
    )
    book.position.y = 0.04 + 0.078 * Math.sin(time * 1.3)
    pen.position.y = -0.42 + 0.13 * Math.sin(time * 1.55 + 0.5)
    pen.rotation.y = 0.2 + time * 0.29
    model.rotation.set(0.08 * Math.sin(time), 0.21 * Math.cos(time), time * 0.24)
    model.position.y = -0.74 + 0.1 * Math.cos(time * 1.28)
    spark.rotation.y = -0.25 + 0.38 * Math.sin(time * 1.6)
    gem.rotation.set(0.44 + time * 0.36, 0.56, -0.5)
    marble.position.x = -1.48 + 0.12 * Math.sin(time)
    renderer.render(scene, camera)
  }
  const refresh = () => {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(render)
  }
  const resize = new ResizeObserver(() => {
    fitCanvas()
    refresh()
  })
  resize.observe(canvas)
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    refresh()
  })
  visibility.observe(canvas)
  document.addEventListener("visibilitychange", refresh)
  refresh()
  return {
    pause(value) {
      reduced = value
      if (value) {
        if (pending !== null) cover.change(pending)
        spin = 0
        pending = null
        targetX = targetY = angleX = angleY = 0
      }
      refresh()
    },
    point(x, y) {
      if (!reduced) {
        targetX = x
        targetY = y
      }
    },
    select(next) {
      if (reduced) {
        cover.change(next)
        refresh()
      } else {
        pending = next
        spin = 1
      }
    },
    dispose() {
      document.removeEventListener("visibilitychange", refresh)
      resize.disconnect()
      visibility.disconnect()
      cancelAnimationFrame(frame)
      scene.traverse((obj) => {
        obj.geometry?.dispose()
        obj.material?.dispose()
      })
      cover.dispose()
      env.dispose()
      renderer.dispose()
    },
  }
}
