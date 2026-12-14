import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer, Sparkles, useGLTF, useProgress } from '@react-three/drei'
import { Component, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { Box3, CanvasTexture, Color, Fog, MathUtils, Mesh, Object3D, Quaternion, SRGBColorSpace, Vector2, Vector3 } from 'three'
import type {
  DirectionalLight,
  Group,
  HemisphereLight,
  InstancedMesh,
  MeshStandardMaterial,
  PointLight,
  Texture,
  WebGLProgramParametersWithUniforms,
} from 'three'

const MOBILE_VIEWPORT_QUERY = '(max-width: 720px)'
const MODEL_URLS = [
  '/model/orca.glb',
  '/model/basketball.glb',
  '/model/gem.glb',
  '/model/submarine.glb',
  '/model/book.glb',
  '/model/message-in-a-bottle.glb',
]
const mobileOnLoad = typeof window !== 'undefined' && window.matchMedia(MOBILE_VIEWPORT_QUERY).matches
  ; (mobileOnLoad ? MODEL_URLS.slice(0, 1) : MODEL_URLS).forEach((url) => useGLTF.preload(url))

// ---- Yahan apna content likho ----
const NAME = 'Muhammad Faaiz'
const TAGLINE = 'Web developer who builds in 3D'
const TITLE = NAME
const STATUS = 'Open to new projects' // hatana ho to is line ko khali kar do: ''
const ROLES = ['React & TypeScript', 'Three.js & Blender', 'Laravel & PHP', 'Node.js']
const SKILL_GROUPS: Record<string, string[]> = {
  Frontend: ['HTML', 'CSS', 'JavaScript', 'React', 'TypeScript'],
  Backend: ['PHP', 'Laravel', 'Node.js'],
  '3D & tools': ['Three.js', 'Blender', 'Git', 'GitHub'],
}
const THEMES = [
  { id: 'reef', label: 'Reef' },
  { id: 'sunset', label: 'Sunset' },
  { id: 'lagoon', label: 'Lagoon' },
]
const DESC = 'I build web apps with React, TypeScript and Three.js. Scroll down and the orca will show you around.'
const LINKS = [
  { label: 'Home', href: '#home' },
  { label: 'About', href: '#about' },
  { label: 'Skills', href: '#skills' },
  { label: 'Experience', href: '#experience' },
  { label: 'Education', href: '#education' },
  { label: 'Contact', href: '#contact' },
]

// ---- Neeche ke sections ka content (apna likho) ----
const ABOUT = [
  "I'm Muhammad Faaiz, a developer driven by creativity, technology, and innovation. I transform ideas into meaningful digital experiences by combining modern web technologies with thoughtful design and functionality.",
  'From developing dynamic web applications to crafting responsive websites and exploring AI-powered solutions, I enjoy building things that solve problems, create value, and make an impact.',
  "I believe great development goes beyond writing code. It's about turning possibilities into experiences.",
]
const SKILLS = ['HTML', 'CSS', 'JavaScript', 'PHP', 'Laravel', 'React', 'TypeScript', 'Three.js', 'Node.js', 'Blender', 'Git', 'GitHub']
const EXPERIENCE = [
  { role: 'Employee', place: 'Proximus Virtual Agency', when: '2025 - 2026', desc: 'web development.' }
]
const EDUCATION = [
  { role: 'Undergraduate', place: 'Usman Institute of Technology', when: '2026', desc: 'Studying Software Engineering.' },
  { role: 'Diploma', place: 'Aptech', when: '2024', desc: 'Diploma in Information System Management.' },
]

// ---- Orca settings (inhe badal kar dekho) ----
const ORCA_SCALE = 0.25 // size: chhota = 0.15, bara = 0.35
const SWIM_SPEED = 5 // hero mein cursor ki taraf tairne ki raftaar
const ORBIT_RADIUS = 1.0 // cursor ke gird kitne qareeb chakkar lagaye
const ORBIT_SPEED = 2.5 // cursor ke paas chakkar ki raftaar
const FACE_BLEND = 0.6 // hero mein: 1 = muh seedha cursor par, 0 = jis taraf tair raha hai
const WAVE_AMOUNT = 0.66 // body ki lehar kitni bari ho
const PLAY_SPEED = 3.2 // gend ke saath khelte waqt raftaar
const CRUISE_SPEED = 3 // baaki sections mein screen ke saath chalte waqt raftaar

// ---- Gend (About section) ----
const BALL_R = 0.28 // gend ka size

// ---- Bubbles settings ----
const AMBIENT_BUBBLES = 90 // sirf hero mein uthte bubbles
const TRAIL_BUBBLES = 220 // orca ke saath nikalne wale bubbles (zyada = ghane)
const TRAIL_RATE = 14 // orca ke bubbles kitne bante hain (har second)

// body wave ka waqt (shader ko pass hota hai)
const uPhase = { value: 0 }

// mouse ki jagah (-1 se 1), poore page par
const world = { mouse: new Vector2(), touchFollowEnabled: false }

// scroll ki raftaar (pixels per second)
const scroll = { last: 0, vel: 0 }

// gend ki halat
const ball = {
  pos: new Vector3(),
  vel: new Vector3(),
  vis: 0,
  ready: false,
  cool: 0,
}

// orca gend ke saath kaise khele
const play: { goal: Vector3; timer: number; phase: 'approach' | 'push' } = {
  goal: new Vector3(),
  timer: 0,
  phase: 'approach',
}

// Education ka khel (hawa mein loop)
const edu: { phase: 'cruise' | 'loop'; timer: number; theta: number; center: Vector3 } = {
  phase: 'cruise',
  timer: 0,
  theta: 0,
  center: new Vector3(),
}

// Contact: message bhejne par jashan
const party = { t: 0, fresh: false }

// section badalne par chhota palti, aur jashan ke bubbles
const director = { last: '', roll: 0, partyAcc: 0 }

// orca ki halat jo bubbles ko chahiye
const orcaState = {
  pos: new Vector3(),
  quat: new Quaternion(),
  vel: new Vector3(),
  speed: 0,
}

const state0 = {
  cursor: new Vector3(),
  dir: new Vector3(),
  desired: new Vector3(),
  orbit: new Vector3(),
  vel: new Vector3(),
  look: new Vector3(),
  dummy: new Object3D(),
  target: new Vector3(),
  aim: new Vector3(),
  aimDir: new Vector3(),
  fwd: new Vector3(),
  tmp: new Vector3(),
}

// ---------- Page ke sections ----------

const SECTION_IDS = ['home', 'about', 'skills', 'experience', 'education', 'contact']

// is waqt screen ke beech mein kaun sa section hai
function activeSection(): string {
  const mid = window.innerHeight * 0.5
  for (const id of SECTION_IDS) {
    const el = document.getElementById(id)
    if (!el) continue
    const r = el.getBoundingClientRect()
    if (r.top <= mid && r.bottom > mid) return id
  }
  return 'home'
}

// About ka khelne ka dabba (screen ki jagah 3D jagah mein)
function stageRect(vw: number, vh: number) {
  const el = document.querySelector('#about .orca-stage')
  if (!el) return null
  const r = el.getBoundingClientRect()
  const W = window.innerWidth
  const H = window.innerHeight
  if (r.bottom < 0 || r.top > H) return null
  return {
    x0: Math.max((r.left / W - 0.5) * vw, -vw / 2 + 0.2),
    x1: Math.min((r.right / W - 0.5) * vw, vw / 2 - 0.2),
    y0: Math.max(-(r.bottom / H - 0.5) * vh, -vh / 2 + 0.2),
    y1: Math.min(-(r.top / H - 0.5) * vh, vh / 2 - 0.2),
  }
}

// screen ki jagah (pixels) ko 3D jagah mein badlo
function toWorld(x: number, y: number, vw: number, vh: number, out: Vector3) {
  return out.set((x / window.innerWidth - 0.5) * vw, -(y / window.innerHeight - 0.5) * vh, 0)
}

// kisi cheez ka beech (3D jagah mein), false agar wo screen se bahar ho
function elCenter(el: Element, vw: number, vh: number, out: Vector3) {
  const r = el.getBoundingClientRect()
  if (r.bottom < -50 || r.top > window.innerHeight + 50) return false
  toWorld(r.left + r.width / 2, r.top + r.height / 2, vw, vh, out)
  return true
}

function swimAroundProp(pos: Vector3, point: Vector3, radius: number) {
  const { dir, desired, orbit } = state0
  dir.copy(point).sub(pos)
  dir.z = 0
  const dist = dir.length()
  if (dist > radius) {
    dir.divideScalar(Math.max(dist, 0.001))
    desired.copy(dir).multiplyScalar(Math.min(PLAY_SPEED, dist * 2.5))
    return
  }
  if (dist < 0.001) dir.set(1, 0, 0)
  else dir.divideScalar(dist)
  orbit.set(-dir.y, dir.x, 0).multiplyScalar(1.7)
  orbit.addScaledVector(dir, (dist - radius) * 2)
  desired.copy(orbit)
}

function Orca() {
  const ref = useRef<Group>(null)
  const bob = useRef<Group>(null)
  const { scene } = useGLTF('/model/orca.glb')

  // poori body ki lehar: head thodi, tail zyada (asli orca ki tarah)
  useEffect(() => {
    scene.traverse((obj) => {
      if (!(obj instanceof Mesh)) return
      obj.frustumCulled = false
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
      mats.forEach((m) => {
        m.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
          shader.uniforms.uPhase = uPhase
          shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\nuniform float uPhase;')
            .replace(
              '#include <begin_vertex>',
              `#include <begin_vertex>
               float s = clamp((3.5 - position.z) / 7.0, 0.0, 1.0);
               float amp = ${WAVE_AMOUNT.toFixed(2)} * (0.2 + 0.8 * s * s);
               transformed.y += sin(s * 6.0 - uPhase) * amp;`
            )
        }
        // geeli, chamakdaar khaal: halki roughness + environment reflections
        const skin = m as MeshStandardMaterial
        if (typeof skin.roughness === 'number') {
          skin.roughness = Math.min(skin.roughness, 0.42)
          skin.metalness = Math.min(skin.metalness ?? 0, 0.06)
          skin.envMapIntensity = 1.3
        }
        m.needsUpdate = true
      })
    })
  }, [scene])

  useFrame((state, delta) => {
    const g = ref.current
    if (!g) return
    const { cursor, dir, desired, orbit, vel, look, dummy, target, aim, aimDir, fwd, tmp } = state0
    const dt = Math.min(delta, 0.05)
    const t = state.clock.elapsedTime
    const vw = state.viewport.width
    const vh = state.viewport.height
    const sec = activeSection()
    const sy = window.scrollY

    // scroll ki raftaar (naram)
    scroll.vel += ((sy - scroll.last) / Math.max(dt, 0.001) - scroll.vel) * Math.min(1, dt * 6)
    scroll.last = sy

    // naye section mein aate hi chhota sa palti
    if (sec !== director.last) {
      if (director.last) {
        director.roll = 0.9
        burst(g.position, 8, 0.8)
      }
      director.last = sec
    }

    // Contact: message bhejne par jashan ke bubbles
    if (party.fresh) {
      party.fresh = false
      burst(g.position, 40, 1.6)
    }
    if (party.t > 0) {
      party.t -= dt
      director.partyAcc += dt
      if (director.partyAcc > 0.12) {
        director.partyAcc = 0
        burst(g.position, 6, 1.0)
      }
    }

    const stage = sec === 'about' ? stageRect(vw, vh) : null
    const playing = stage !== null
    const touchFollowing = world.touchFollowEnabled
    let faceBlend = FACE_BLEND
    let handled = false // is section ka apna kirdar mil gaya?
    let scripted = false // true = raasta seedha code se chalta hai (loop)

    // gend sirf About mein nazar aaye
    ball.vis += ((playing ? 1 : 0) - ball.vis) * Math.min(1, dt * 4)
    if (!playing && ball.vis < 0.02) ball.ready = false

    if (sec === 'home' || touchFollowing) {
      // ---- HERO / touch: pointer ke peeche tairo ----
      cursor.set((world.mouse.x * vw) / 2, (world.mouse.y * vh) / 2, 0)
      dir.set(cursor.x - g.position.x, cursor.y - g.position.y, 0)
      const dist = dir.length()
      dir.divideScalar(Math.max(dist, 0.001))
      desired.copy(dir).multiplyScalar(SWIM_SPEED)
      orbit.set(-dir.y, dir.x, 0).multiplyScalar(ORBIT_SPEED)
      orbit.addScaledVector(dir, (dist - ORBIT_RADIUS) * 2)
      const k = MathUtils.clamp((2.0 - dist) / (2.0 - ORBIT_RADIUS), 0, 1)
      desired.lerp(orbit, k)
      aim.copy(cursor)
      handled = true
    } else if (stage) {
      // ---- ABOUT: gend ke saath khud khelo ----
      if (!ball.ready) {
        ball.pos.set((stage.x0 + stage.x1) / 2, (stage.y0 + stage.y1) / 2, 0)
        ball.vel.set(0, 0, 0)
        ball.ready = true
        play.timer = 0
      }
      play.timer -= dt
      if (play.timer <= 0) {
        play.goal.set(
          MathUtils.lerp(stage.x0 + 1.2, Math.max(stage.x0 + 1.2, stage.x1 - 1.2), Math.random()),
          MathUtils.lerp(stage.y0 + 1.2, Math.max(stage.y0 + 1.2, stage.y1 - 1.2), Math.random()),
          0
        )
        play.phase = 'approach'
        play.timer = 7
      }
      // gend ke peeche wali jagah (goal se ulti taraf)
      tmp.copy(ball.pos).sub(play.goal)
      tmp.z = 0
      tmp.normalize().multiplyScalar(1.4).add(ball.pos)
      if (play.phase === 'approach') {
        target.copy(tmp)
        if (g.position.distanceTo(tmp) < 0.4) play.phase = 'push'
      } else {
        target.copy(play.goal)
        if (ball.pos.distanceTo(play.goal) < 0.6) play.timer = 0
        if (g.position.distanceTo(ball.pos) > 2.4) play.phase = 'approach'
      }
      desired.copy(target).sub(g.position)
      desired.z = 0
      desired.setLength(Math.min(PLAY_SPEED, desired.length() * 2.5))
      aim.copy(play.phase === 'approach' ? ball.pos : play.goal)
      faceBlend = 0.35
      handled = true
    } else if (sec === 'skills') {
      const prop = document.getElementById('skills-model')
      if (prop && elCenter(prop, vw, vh, aim)) {
        swimAroundProp(g.position, aim, 1.4)
        faceBlend = 0.55
        handled = true
      }
    } else if (sec === 'experience') {
      const prop = document.getElementById('experience-model')
      if (prop && elCenter(prop, vw, vh, aim)) {
        swimAroundProp(g.position, aim, 1.4)
        faceBlend = 0.55
        handled = true
      }
    } else if (sec === 'education') {
      // ---- EDUCATION: hawa mein loop ka khel ----
      const R = 1.0
      const modelStage = document.getElementById('education-model')
      if (!modelStage || !elCenter(modelStage, vw, vh, edu.center)) edu.center.set(vw * 0.27, 0, 0)
      const cx = edu.center.x
      const cy = edu.center.y
      if (edu.phase === 'cruise') {
        edu.timer += dt
        target.set(cx, cy - R, 0)
        desired.copy(target).sub(g.position)
        desired.z = 0
        const d = desired.length()
        desired.setLength(Math.min(CRUISE_SPEED, d * 2))
        aim.set(cx + 3, cy - R, 0)
        faceBlend = 0.5
        if (d < 0.5 && edu.timer > 2) {
          edu.phase = 'loop'
          edu.theta = 0
          burst(g.position, 14, 1.0)
        }
      } else {
        edu.theta += dt * 2.6
        const th = edu.theta
        g.position.x = cx + R * Math.sin(th)
        g.position.y = cy - R * Math.cos(th)
        vel.set(R * 2.6 * Math.cos(th), R * 2.6 * Math.sin(th), 0)
        scripted = true
        if (th >= Math.PI * 2) {
          edu.phase = 'cruise'
          edu.timer = 0
          burst(g.position, 24, 1.2)
        }
      }
      handled = true
    } else if (sec === 'contact') {
      const prop = document.getElementById('contact-model')
      if (prop && elCenter(prop, vw, vh, aim)) {
        swimAroundProp(g.position, aim, 1.4)
        faceBlend = 0.55
        handled = true
      }
    }

    if (!handled) {
      // ---- BAAKI: screen ke saath chalo (scroll karne par gota lagao) ----
      target.set(vw * 0.3, Math.sin(t * 0.5) * vh * 0.12 - MathUtils.clamp(scroll.vel * 0.0015, -1.2, 1.2), 0)
      desired.copy(target).sub(g.position)
      desired.z = 0
      desired.setLength(Math.min(CRUISE_SPEED, desired.length() * 1.5))
      aim.copy(target)
      faceBlend = 0
    }

    // naram mod / raftaar (momentum)
    if (!scripted) {
      vel.lerp(desired, 1 - Math.exp(-3 * dt))
      g.position.x += vel.x * dt
      g.position.y += vel.y * dt
    }
    g.position.z = MathUtils.damp(g.position.z, playing || scripted ? 0 : 0.4 * Math.sin(t * 0.3), 1, dt)

    // screen se bahar na jaye
    const maxX = vw / 2 - 0.9
    const maxY = vh / 2 - 0.7
    g.position.x = MathUtils.clamp(g.position.x, -maxX, maxX)
    g.position.y = MathUtils.clamp(g.position.y, -maxY, maxY)

    const speed = vel.length()
    if (scripted) {
      // loop mein dorsal fin loop ke andar ki taraf rahe
      const th = edu.theta
      look.copy(vel).normalize().add(g.position)
      dummy.up.set(-Math.sin(th), Math.cos(th), 0)
      dummy.position.copy(g.position)
      dummy.lookAt(look)
      dummy.up.set(0, 1, 0)
      g.quaternion.slerp(dummy.quaternion, 1 - Math.exp(-14 * dt))
    } else {
      // muh: tairne ki direction aur nishane ki direction ka mel
      aimDir.copy(aim).sub(g.position)
      aimDir.z = 0
      aimDir.normalize()
      look.copy(aimDir).multiplyScalar(faceBlend)
      if (speed > 0.2) {
        look.addScaledVector(vel, (1 - faceBlend) / speed)
      } else {
        look.addScaledVector(aimDir, 1 - faceBlend)
      }
      look.add(g.position)
      dummy.position.copy(g.position)
      dummy.lookAt(look)
      g.quaternion.slerp(dummy.quaternion, 1 - Math.exp(-6 * dt))
    }

    // ---- gend ki physics ----
    if (ball.ready && stage) {
      fwd.set(0, 0, 1).applyQuaternion(g.quaternion)
      ball.cool -= dt
      tmp.copy(g.position).addScaledVector(fwd, 0.85) // orca ki naak
      if (tmp.distanceTo(ball.pos) < BALL_R + 0.3 && speed > 0.8 && ball.cool <= 0) {
        ball.vel.addScaledVector(fwd, speed * 0.9 + 1.2)
        ball.vel.y += 0.4
        ball.vel.z = 0
        ball.cool = 0.35
      }
      ball.vel.y += 0.18 * dt // halka sa upar uthe (pani mein)
      ball.vel.multiplyScalar(Math.exp(-0.9 * dt))
      ball.pos.addScaledVector(ball.vel, dt)
      ball.pos.z = 0
      const minX = stage.x0 + BALL_R
      const maxBX = stage.x1 - BALL_R
      const minY = stage.y0 + BALL_R
      const maxBY = stage.y1 - BALL_R
      if (ball.pos.x < minX) { ball.pos.x = minX; ball.vel.x = Math.abs(ball.vel.x) * 0.75 }
      if (ball.pos.x > maxBX) { ball.pos.x = maxBX; ball.vel.x = -Math.abs(ball.vel.x) * 0.75 }
      if (ball.pos.y < minY) { ball.pos.y = minY; ball.vel.y = Math.abs(ball.vel.y) * 0.75 }
      if (ball.pos.y > maxBY) { ball.pos.y = maxBY; ball.vel.y = -Math.abs(ball.vel.y) * 0.75 }
    }

    // tez tairne par lehar bhi tez
    uPhase.value += dt * (2.5 + speed * 1.2)

    // palti (barrel roll): jashan par 4 chakkar, section badalne par 1
    if (director.roll > 0) director.roll = Math.max(0, director.roll - dt)
    let rollAngle = 0
    if (party.t > 0) {
      rollAngle = ((2.6 - party.t) / 2.6) * 4 * Math.PI * 2
    } else if (director.roll > 0) {
      const u = 1 - director.roll / 0.9
      rollAngle = u * u * (3 - 2 * u) * Math.PI * 2
    }

    // tail ki harkat ke saath body halki si upar neeche
    if (bob.current) {
      bob.current.position.y = Math.sin(uPhase.value) * 0.03
      bob.current.rotation.x = Math.sin(uPhase.value + 0.8) * 0.05
      bob.current.rotation.z = rollAngle
    }

    // bubbles ke liye orca ki halat share karo
    orcaState.pos.copy(g.position)
    orcaState.quat.copy(g.quaternion)
    orcaState.vel.copy(vel)
    orcaState.speed = speed
  })

  return (
    <group ref={ref} position={[-3, 0.3, 0]} rotation={[0, Math.PI / 2, 0]}>
      <group ref={bob}>
        <primitive object={scene} scale={ORCA_SCALE} position={[0, -1.8 * ORCA_SCALE, 0]} />
      </group>
    </group>
  )
}

// ---------- Gend ----------

function Ball() {
  const ref = useRef<Group>(null)
  const { scene } = useGLTF('/model/basketball.glb')
  const modelTransform = useMemo(() => {
    const bounds = new Box3().setFromObject(scene)
    const size = bounds.getSize(new Vector3())
    const center = bounds.getCenter(new Vector3())
    const maxDimension = Math.max(size.x, size.y, size.z)
    const scale = maxDimension > 0 ? (BALL_R * 2) / maxDimension : 1
    return { scale, position: center.multiplyScalar(-scale) }
  }, [scene])

  useFrame((_, delta) => {
    const g = ref.current
    if (!g) return
    const dt = Math.min(delta, 0.05)
    g.visible = ball.vis > 0.02
    g.position.copy(ball.pos)
    g.scale.setScalar(ball.vis)
    g.rotation.z -= (ball.vel.x * dt) / BALL_R
    g.rotation.x += (ball.vel.y * dt) / BALL_R
  })

  return (
    <group ref={ref} visible={false}>
      <group position={modelTransform.position} scale={modelTransform.scale}>
        <primitive object={scene} />
      </group>
    </group>
  )
}

function SectionModel({
  id,
  section,
  src,
  phase,
}: {
  id: string
  section: string
  src: string
  phase: number
}) {
  const ref = useRef<Group>(null)
  const modelRef = useRef<Group>(null)
  const ringRef = useRef<Mesh>(null)
  const lightRef = useRef<PointLight>(null)
  const visibility = useRef(0)
  const wasNear = useRef(false)
  const target = useMemo(() => new Vector3(), [])
  const { scene } = useGLTF(src)
  const model = useMemo(() => scene.clone(true), [scene])
  const modelTransform = useMemo(() => {
    const bounds = new Box3().setFromObject(model)
    const size = bounds.getSize(new Vector3())
    const center = bounds.getCenter(new Vector3())
    const maxDimension = Math.max(size.x, size.y, size.z)
    const scale = maxDimension > 0 ? 1.3 / maxDimension : 1
    return { scale, position: center.multiplyScalar(-scale) }
  }, [model])

  useFrame((state, delta) => {
    const group = ref.current
    if (!group) return
    const dt = Math.min(delta, 0.05)
    const host = document.getElementById(id)
    if (!host || !elCenter(host, state.viewport.width, state.viewport.height, target)) {
      group.visible = false
      wasNear.current = false
      return
    }

    const active = director.last === section
    visibility.current = MathUtils.damp(visibility.current, active ? 1 : 0, 7, dt)
    group.visible = visibility.current > 0.01
    if (!group.visible) return

    const time = state.clock.elapsedTime
    group.position.x = MathUtils.damp(group.position.x, target.x, 8, dt)
    group.position.y = MathUtils.damp(group.position.y, target.y + Math.sin(time * 1.5 + phase) * 0.14, 8, dt)
    group.position.z = 0.25
    const distance = Math.hypot(orcaState.pos.x - target.x, orcaState.pos.y - target.y)
    const near = active && distance < 1.7
    group.scale.setScalar(visibility.current * (near ? 1 + Math.sin(time * 8) * 0.07 : 1))

    if (modelRef.current) {
      modelRef.current.rotation.y += dt * (near ? 1.8 : 0.45)
      modelRef.current.rotation.x = Math.sin(time * 0.8 + phase) * 0.08
    }
    if (ringRef.current) ringRef.current.rotation.z += dt * (near ? 1.1 : 0.3)
    if (lightRef.current) lightRef.current.intensity = visibility.current * (near ? 2.5 + Math.sin(time * 9) : 0.8)
    if (near && !wasNear.current) burst(target, 18, 0.9)
    wasNear.current = near
  })

  return (
    <group ref={ref} visible={false}>
      <mesh ref={ringRef}>
        <torusGeometry args={[0.88, 0.012, 8, 64]} />
        <meshBasicMaterial color="#7fd6e8" transparent opacity={0.55} />
      </mesh>
      <pointLight ref={lightRef} color="#7fd6e8" distance={3.5} decay={2} />
      <group ref={modelRef} position={modelTransform.position} scale={modelTransform.scale}>
        <primitive object={model} />
      </group>
      <Sparkles count={24} scale={[2.5, 2.5, 1.5]} size={2} speed={0.45} opacity={0.65} color="#9fe3ff" />
    </group>
  )
}

// ---------- Bubbles ----------

// ek asli bubble jaisi tasveer: halka andar se, chamakta kinara, ek chhota highlight
function makeBubbleTexture() {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 128
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(64, 64, 18, 64, 64, 62)
  g.addColorStop(0, 'rgba(180,230,255,0.04)')
  g.addColorStop(0.78, 'rgba(180,230,255,0.16)')
  g.addColorStop(0.92, 'rgba(235,250,255,0.85)')
  g.addColorStop(1, 'rgba(235,250,255,0)')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(64, 64, 62, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.9)'
  ctx.beginPath()
  ctx.ellipse(44, 40, 9, 5, -0.6, 0, Math.PI * 2)
  ctx.fill()
  const tex = new CanvasTexture(c)
  tex.colorSpace = SRGBColorSpace
  return tex
}

// poore ocean mein dheere dheere uthte bubbles
const ambient = Array.from({ length: AMBIENT_BUBBLES }, () => ({
  x: (Math.random() - 0.5) * 14,
  y: (Math.random() - 0.5) * 9,
  z: -2 + Math.random() * 3.5,
  speed: 0.25 + Math.random() * 0.5,
  size: 0.04 + Math.random() * 0.12,
  phase: Math.random() * 6.28,
  sway: 0.1 + Math.random() * 0.25,
}))

function AmbientBubbles({ texture }: { texture: Texture }) {
  const mesh = useRef<InstancedMesh>(null)
  const dummy = useMemo(() => new Object3D(), [])

  useFrame((state, delta) => {
    const m = mesh.current
    if (!m) return
    const dt = Math.min(delta, 0.05)
    const t = state.clock.elapsedTime
    const halfW = state.viewport.width / 2 + 1.5
    const halfH = state.viewport.height / 2 + 0.8
    // hero se bahar jate hi ye bubbles ghul jate hain
    const heroVis = MathUtils.clamp(1 - window.scrollY / (window.innerHeight * 0.7), 0, 1)
    for (let i = 0; i < AMBIENT_BUBBLES; i++) {
      const b = ambient[i]
      b.y += b.speed * dt
      if (b.y > halfH) {
        b.y = -halfH
        b.x = (Math.random() * 2 - 1) * halfW
      }
      dummy.position.set(b.x + Math.sin(t * 0.8 + b.phase) * b.sway, b.y, b.z)
      dummy.quaternion.copy(state.camera.quaternion)
      dummy.scale.setScalar(b.size * 2 * heroVis)
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, AMBIENT_BUBBLES]} frustumCulled={false}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} />
    </instancedMesh>
  )
}

// orca ke muh aur tail se nikalne wale bubbles
const trail = Array.from({ length: TRAIL_BUBBLES }, () => ({
  alive: false,
  x: 0, y: 0, z: 0,
  vx: 0, vy: 0, vz: 0,
  age: 0,
  life: 1,
  size: 0.05,
}))
const trailCursor = { index: 0, acc: 0 }

// bubbles ka dhamaka kisi jagah par
function burst(pos: Vector3, count: number, power: number) {
  for (let i = 0; i < count; i++) {
    const p = trail[trailCursor.index]
    trailCursor.index = (trailCursor.index + 1) % TRAIL_BUBBLES
    const a = Math.random() * Math.PI * 2
    const sp = (0.4 + Math.random()) * power
    p.alive = true
    p.x = pos.x
    p.y = pos.y
    p.z = pos.z
    p.vx = Math.cos(a) * sp
    p.vy = Math.sin(a) * sp + 0.3
    p.vz = (Math.random() - 0.5) * 0.3
    p.age = 0
    p.life = 1.6 + Math.random() * 1.4
    p.size = 0.04 + Math.random() * 0.08
  }
}

function TrailBubbles({ texture }: { texture: Texture }) {
  const mesh = useRef<InstancedMesh>(null)
  const dummy = useMemo(() => new Object3D(), [])
  const tmp = useMemo(() => new Vector3(), [])

  useFrame((state, delta) => {
    const m = mesh.current
    if (!m) return
    const dt = Math.min(delta, 0.05)
    const t = state.clock.elapsedTime

    // naye bubbles banao (tez tairne par zyada)
    trailCursor.acc += dt * (TRAIL_RATE + orcaState.speed * 6)
    while (trailCursor.acc >= 1) {
      trailCursor.acc -= 1
      const fromHead = Math.random() < 0.6
      tmp.set(
        (Math.random() - 0.5) * 0.12,
        -0.08 + (Math.random() - 0.5) * 0.1,
        fromHead ? 0.85 : -0.85 + (Math.random() - 0.5) * 0.2
      )
      tmp.applyQuaternion(orcaState.quat).add(orcaState.pos)
      const p = trail[trailCursor.index]
      trailCursor.index = (trailCursor.index + 1) % TRAIL_BUBBLES
      p.alive = true
      p.x = tmp.x
      p.y = tmp.y
      p.z = tmp.z
      p.vx = orcaState.vel.x * 0.12 + (Math.random() - 0.5) * 0.2
      p.vy = orcaState.vel.y * 0.12 + (Math.random() - 0.5) * 0.2
      p.vz = (Math.random() - 0.5) * 0.1
      p.age = 0
      p.life = 2 + Math.random() * 2
      p.size = 0.03 + Math.random() * 0.07
    }

    // bubbles ko hawa mein uthao
    for (let i = 0; i < TRAIL_BUBBLES; i++) {
      const p = trail[i]
      if (p.alive) {
        p.age += dt
        if (p.age >= p.life) p.alive = false
      }
      if (!p.alive) {
        dummy.scale.setScalar(0)
        dummy.position.set(0, 0, 0)
      } else {
        p.vy += 0.5 * dt
        const drag = Math.exp(-1.2 * dt)
        p.vx *= drag
        p.vy *= drag
        p.vz *= drag
        p.x += (p.vx + Math.sin(t * 3 + i) * 0.1) * dt
        p.y += p.vy * dt
        p.z += p.vz * dt
        const u = p.age / p.life
        const grow = Math.min(1, p.age / 0.3) * (1 - MathUtils.smoothstep(u, 0.7, 1))
        dummy.position.set(p.x, p.y, p.z)
        dummy.scale.setScalar(p.size * 2 * grow)
      }
      dummy.quaternion.copy(state.camera.quaternion)
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, TRAIL_BUBBLES]} frustumCulled={false}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} />
    </instancedMesh>
  )
}

function Bubbles() {
  const texture = useMemo(() => makeBubbleTexture(), [])
  return (
    <>
      <AmbientBubbles texture={texture} />
      <TrailBubbles texture={texture} />
    </>
  )
}

// chamakte zarray sirf hero mein
function HeroSparkles() {
  const ref = useRef<Group>(null)
  useFrame(() => {
    if (ref.current) ref.current.visible = window.scrollY < window.innerHeight * 0.5
  })
  return (
    <group ref={ref}>
      <Sparkles count={70} scale={[12, 7, 4]} size={2.5} speed={0.25} opacity={0.5} color="#9fe3ff" />
    </group>
  )
}

// ---------- Agar 3D (orca) load na ho to baaki site phir bhi chale ----------

class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error) {
    console.error('3D scene load nahi hua:', error)
  }

  render() {
    if (this.state.failed) {
      // visitors ko kuch na dikhe, sirf developer (aap) ko hint mile
      if (!import.meta.env.DEV) return null
      return (
        <div style={{ position: 'absolute', left: 80, bottom: 90, color: '#ffb4b4', fontSize: '0.8rem', zIndex: 5 }}>
          3D load nahi hua. WebGL band ho sakta hai ya orca file nahi mili (F12 → Console dekho)
        </div>
      )
    }
    return this.props.children
  }
}

// ---------- Neeche ke sections ----------

function Section({ id, level, title, children }: { id: string; level: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="section">
      <div className="section-inner" data-num={level.replace(/\D/g, '') || '★'}>
        <div className="section-level">{level}</div>
        <h2 className="section-title">{title}</h2>
        {children}
      </div>
    </section>
  )
}

function Timeline({ items }: { items: { role: string; place: string; when: string; desc: string }[] }) {
  return (
    <div className="timeline">
      {items.map((it, i) => (
        <div key={i}>
          <div className="when">{it.when}</div>
          <h3>{it.role}</h3>
          <p>{it.place}</p>
          <p>{it.desc}</p>
        </div>
      ))}
    </div>
  )
}

function ContactForm() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [status, setStatus] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setSubmitting(true)
    setStatus('Sending...')

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, message }),
      });

      const data = await res.json()

      if (res.ok) {
        setStatus(
          data.sheetSaved === false
            ? 'Message sent, but it could not be added to Google Sheets. Please check the backend logs.'
            : data.message || 'Message sent successfully!',
        )
        setName('')
        setEmail('')
        setMessage('')
        party.t = 2.6
        party.fresh = true
      } else {
        setStatus(data.error || data.message || 'Failed to send message.')
      }
    } catch {
      setStatus('Backend server is not responding.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form className="contact-form" onSubmit={handleSubmit}>
      <input
        name="name"
        placeholder="Your name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        required
      />
      <input
        name="email"
        type="email"
        placeholder="Your email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
      />
      <textarea
        name="message"
        placeholder="Your message"
        rows={5}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        required
      />
      <button type="submit" disabled={submitting}>
        {submitting ? 'Sending...' : 'Send message'}
      </button>
      {status && <p className="form-note">{status}</p>}
    </form>
  )
}

// gehrai ka meter: scroll ke saath "Depth" badhta hai
function DepthMeter() {
  const numRef = useRef<HTMLDivElement>(null)
  const zoneRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const update = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight
      const p = max > 0 ? MathUtils.clamp(window.scrollY / max, 0, 1) : 0
      const zone = p < 0.15 ? 'Surface' : p < 0.45 ? 'Reef' : p < 0.8 ? 'Twilight' : 'Atlantis'
      if (numRef.current) numRef.current.textContent = `${Math.round(p * 800)} m`
      if (zoneRef.current) zoneRef.current.textContent = zone
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [])

  return (
    <div className="depth">
      <div ref={numRef} className="depth-num">0 m</div>
      <div ref={zoneRef} className="depth-zone">Surface</div>
    </div>
  )
}

// ---------- Naye features ----------

function Typewriter({ words }: { words: string[] }) {
  const [text, setText] = useState('')
  useEffect(() => {
    let w = 0
    let i = 0
    let deleting = false
    let id = 0
    const tick = () => {
      const word = words[w]
      i += deleting ? -1 : 1
      setText(word.slice(0, i))
      let delay = deleting ? 35 : 70
      if (!deleting && i === word.length) {
        deleting = true
        delay = 1400
      } else if (deleting && i === 0) {
        deleting = false
        w = (w + 1) % words.length
        delay = 350
      }
      id = window.setTimeout(tick, delay)
    }
    id = window.setTimeout(tick, 600)
    return () => window.clearTimeout(id)
  }, [words])
  return (
    <span className="typed">
      {text}
      <i className="caret" />
    </span>
  )
}

// upar ki rangeen scroll-progress line
function ScrollProgress() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const update = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight
      const p = max > 0 ? MathUtils.clamp(window.scrollY / max, 0, 1) : 0
      document.documentElement.style.setProperty('--depth', p.toFixed(3))
      if (ref.current) ref.current.style.transform = `scaleX(${p})`
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [])
  return <div ref={ref} className="progress" aria-hidden="true" />
}

// cursor ke peeche chalti roshni
function CursorGlow() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (ref.current) ref.current.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`
    }
    window.addEventListener('pointermove', onMove)
    return () => window.removeEventListener('pointermove', onMove)
  }, [])
  return <div ref={ref} className="cursor-glow" aria-hidden="true" />
}

// skills ki do line wali ghoomti patti
function Marquee() {
  const row = [...SKILLS, ...SKILLS]
  return (
    <div className="marquee" aria-hidden="true">
      <div className="track">
        {row.map((s, i) => (
          <span key={i}>
            {s}
            <b />
          </span>
        ))}
      </div>
      <div className="track rev">
        {row.map((s, i) => (
          <span key={i}>
            {s}
            <b />
          </span>
        ))}
      </div>
    </div>
  )
}

// skills: tabs se filter
function SkillsPanel() {
  const [tab, setTab] = useState('All')
  const list = tab === 'All' ? SKILLS : SKILLS.filter((s) => SKILL_GROUPS[tab]?.includes(s))
  return (
    <>
      <div className="skill-tabs" role="tablist">
        {['All', ...Object.keys(SKILL_GROUPS)].map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            className={tab === t ? 'on' : ''}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="chips" key={tab}>
        {list.map((s) => (
          <span key={s} className="chip">{s}</span>
        ))}
      </div>
    </>
  )
}

type Action = { id: string; label: string; hint: string; run: () => void }

// Ctrl/Cmd + K: kahin bhi jao, theme badlo, orca on/off
function CommandPalette({ open, setOpen, actions }: { open: boolean; setOpen: (v: boolean) => void; actions: Action[] }) {
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const needle = q.trim().toLowerCase()
  const list = actions.filter((a) => `${a.label} ${a.hint}`.toLowerCase().includes(needle))

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen(!open)
      } else if (e.key === 'Escape') {
        setOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, setOpen])

  useEffect(() => {
    if (!open) return
    setQ('')
    setSel(0)
    const id = window.setTimeout(() => inputRef.current?.focus(), 20)
    return () => window.clearTimeout(id)
  }, [open])

  if (!open) return null

  const run = (a: Action) => {
    setOpen(false)
    a.run()
  }

  return (
    <div className="palette-backdrop" onMouseDown={() => setOpen(false)}>
      <div className="palette" role="dialog" aria-label="Quick navigation" onMouseDown={(e) => e.stopPropagation()}>
        <input
          ref={inputRef}
          value={q}
          placeholder="Jump to a section, change theme, hide the orca..."
          onChange={(e) => {
            setQ(e.target.value)
            setSel(0)
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setSel((v) => Math.min(v + 1, list.length - 1))
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              setSel((v) => Math.max(v - 1, 0))
            } else if (e.key === 'Enter' && list[sel]) {
              run(list[sel])
            }
          }}
        />
        <ul>
          {list.map((a, i) => (
            <li key={a.id}>
              <button type="button" className={i === sel ? 'on' : ''} onMouseEnter={() => setSel(i)} onClick={() => run(a)}>
                <span>{a.label}</span>
                <small>{a.hint}</small>
              </button>
            </li>
          ))}
          {list.length === 0 && <li className="empty">{`Nothing matches "${q}"`}</li>}
        </ul>
      </div>
    </div>
  )
}

// ---------- Realistic paani: roshni gehrai ke saath badalti hai ----------

function DepthLighting() {
  const { scene } = useThree()
  const sun = useRef<DirectionalLight>(null)
  const rim = useRef<DirectionalLight>(null)
  const hemi = useRef<HemisphereLight>(null)
  const c = useMemo(
    () => ({
      sunA: new Color('#e6f9ff'),
      sunB: new Color('#4a6fc0'),
      fogA: new Color('#0d6a8c'),
      fogB: new Color('#050a28'),
      skyA: new Color('#cdefff'),
      skyB: new Color('#3d5fb0'),
    }),
    [],
  )

  useEffect(() => {
    scene.fog = new Fog('#0d6a8c', 5, 26)
    return () => {
      scene.fog = null
    }
  }, [scene])

  useFrame(() => {
    const max = document.documentElement.scrollHeight - window.innerHeight
    const p = max > 0 ? MathUtils.clamp(window.scrollY / max, 0, 1) : 0
    const fog = scene.fog as Fog | null
    if (fog) {
      fog.color.copy(c.fogA).lerp(c.fogB, p)
      fog.near = MathUtils.lerp(5, 3.4, p)
      fog.far = MathUtils.lerp(26, 12, p)
    }
    if (sun.current) {
      sun.current.color.copy(c.sunA).lerp(c.sunB, p)
      sun.current.intensity = MathUtils.lerp(2.7, 0.9, p)
    }
    if (rim.current) rim.current.intensity = MathUtils.lerp(1.5, 2.2, p)
    if (hemi.current) {
      hemi.current.color.copy(c.skyA).lerp(c.skyB, p)
      hemi.current.intensity = MathUtils.lerp(1.1, 0.55, p)
    }
  })

  return (
    <>
      <ambientLight intensity={0.3} />
      <hemisphereLight ref={hemi} args={['#cdefff', '#06223a', 1.1]} />
      {/* upar se aati dhoop */}
      <directionalLight ref={sun} position={[2, 7, 4]} intensity={2.7} />
      {/* peeche se neeli rim light */}
      <directionalLight ref={rim} position={[-4, 2, -5]} intensity={1.5} color="#5fd0ff" />
      {/* internet ke bina, khud ke roshni panels se reflections */}
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={3} color="#bfefff" position={[0, 6, 2]} scale={[14, 3, 1]} rotation-x={Math.PI / 2} />
        <Lightformer form="rect" intensity={1.2} color="#2a7fd0" position={[-6, 0, -3]} scale={[6, 6, 1]} />
        <Lightformer form="ring" intensity={1} color="#7affd0" position={[5, -1, 3]} scale={4} />
      </Environment>
    </>
  )
}

// bareek safed zarray (marine snow): poore page par, gehrai ke saath halke
function MarineSnow() {
  return <Sparkles count={220} scale={[16, 9, 6]} size={1.5} speed={0.12} opacity={0.3} color="#d9f3ff" />
}

// ---------- Loading screen: jab tak sab load na ho jaye ----------

const LOAD_MAX_WAIT = 15000 // itne ms ke baad kisi haal mein page khol do

function Loader({ onDone }: { onDone: () => void }) {
  const { progress, loaded, total, active } = useProgress()
  const [fontsOk, setFontsOk] = useState(false)
  const [pageOk, setPageOk] = useState(document.readyState === 'complete')
  const [videoOk, setVideoOk] = useState(false)
  const [noAssets, setNoAssets] = useState(false)
  const [timedOut, setTimedOut] = useState(false)
  const [shown, setShown] = useState(0)
  const [leaving, setLeaving] = useState(false)
  const totalRef = useRef(0)
  totalRef.current = total

  const webgl = useMemo(() => {
    try {
      const cv = document.createElement('canvas')
      return !!(cv.getContext('webgl2') || cv.getContext('webgl'))
    } catch {
      return false
    }
  }, [])

  // page khulte waqt upar se shuru + scroll band
  useEffect(() => {
    window.scrollTo(0, 0)
    document.documentElement.classList.add('is-loading')
    return () => document.documentElement.classList.remove('is-loading')
  }, [])

  // fonts, page, video, aur "koi model hai hi nahi" ki jaanch
  useEffect(() => {
    let off = false
    const ok = (set: (v: boolean) => void) => () => {
      if (!off) set(true)
    }
    if (document.fonts?.ready) document.fonts.ready.then(ok(setFontsOk), ok(setFontsOk))
    else setFontsOk(true)

    const onLoad = ok(setPageOk)
    if (document.readyState !== 'complete') window.addEventListener('load', onLoad)

    const v = document.querySelector<HTMLVideoElement>('video.bg-video')
    const videoDone = ok(setVideoOk)
    if (!v || v.readyState >= 3) videoDone()
    else {
      v.addEventListener('canplay', videoDone)
      v.addEventListener('error', videoDone)
    }

    const t1 = window.setTimeout(videoDone, 7000)
    const t2 = window.setTimeout(() => {
      if (totalRef.current === 0 && !off) setNoAssets(true)
    }, 4000)
    const t3 = window.setTimeout(ok(setTimedOut), LOAD_MAX_WAIT)
    return () => {
      off = true
      window.removeEventListener('load', onLoad)
      v?.removeEventListener('canplay', videoDone)
      v?.removeEventListener('error', videoDone)
      window.clearTimeout(t1)
      window.clearTimeout(t2)
      window.clearTimeout(t3)
    }
  }, [])

  const threeOk = !webgl || noAssets || (total > 0 && !active && progress >= 100)
  const target = timedOut
    ? 100
    : Math.round(0.6 * (threeOk ? 100 : progress) + 0.15 * (videoOk ? 100 : 0) + 0.1 * (fontsOk ? 100 : 0) + 0.15 * (pageOk ? 100 : 0))
  const targetRef = useRef(0)
  targetRef.current = target

  // number naram tareeqe se badhta hai (kam se kam ~1.4 second dikhta hai)
  useEffect(() => {
    let raf = 0
    let cur = 0
    let finished = false
    let doneId = 0
    const t0 = performance.now()
    const loop = (now: number) => {
      const goal = now - t0 < 1400 ? Math.min(targetRef.current, 90) : targetRef.current
      if (goal > cur) cur = Math.min(goal, cur + Math.max((goal - cur) * 0.08, 0.2))
      setShown(Math.floor(cur))
      if (cur >= 99.5 && !finished) {
        finished = true
        setShown(100)
        setLeaving(true)
        doneId = window.setTimeout(onDone, 1100)
        return
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      window.clearTimeout(doneId)
    }
  }, [onDone])

  const status =
    total === 0 && webgl && !noAssets
      ? 'Preparing the water'
      : !threeOk
        ? `Loading 3D models, ${loaded} of ${total}`
        : !videoOk
          ? 'Loading underwater video'
          : !fontsOk
            ? 'Loading fonts'
            : shown < 100
              ? 'Almost there'
              : 'Ready'

  return (
    <div className={leaving ? 'loader leaving' : 'loader'} role="status" aria-live="polite">
      <div className="loader-water" aria-hidden="true">
        {Array.from({ length: 16 }, (_, i) => (
          <i key={i} style={{ '--i': i } as CSSProperties} />
        ))}
      </div>
      <div className="loader-inner">
        <div className="loader-hello">Diving in</div>
        <div className="loader-pct">
          <span>{shown}</span>
          <small>%</small>
        </div>
        <div className="loader-track">
          <div className="loader-fill" style={{ transform: `scaleX(${shown / 100})` }} />
          <svg className="loader-orca" style={{ left: `${shown}%` }} viewBox="0 0 120 52" aria-hidden="true">
            <path d="M52 14 L60 0 L68 16 Z" />
            <path d="M3 28 C18 12 52 8 82 18 C96 23 106 14 118 4 C114 17 112 26 118 44 C104 35 96 36 84 39 C58 49 22 47 3 28 Z" />
            <ellipse className="patch" cx="30" cy="25" rx="7" ry="3.2" transform="rotate(-14 30 25)" />
            <ellipse className="patch" cx="62" cy="40" rx="14" ry="3.6" transform="rotate(8 62 40)" />
          </svg>
        </div>
        <div className="loader-meta">
          <span>{status}</span>
          <span>{shown * 8} m</span>
        </div>
      </div>
    </div>
  )
}

export default function App() {
  const [mobileViewport, setMobileViewport] = useState(() => window.matchMedia(MOBILE_VIEWPORT_QUERY).matches)
  useEffect(() => {
    const mediaQuery = window.matchMedia(MOBILE_VIEWPORT_QUERY)
    const onChange = () => {
      setMobileViewport(mediaQuery.matches)
      if (!mediaQuery.matches) world.touchFollowEnabled = false
    }
    mediaQuery.addEventListener('change', onChange)
    return () => mediaQuery.removeEventListener('change', onChange)
  }, [])

  // navbar mein jo section dikh raha hai wo highlight ho
  const [current, setCurrent] = useState('home')
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const onScroll = () => {
      setCurrent(activeSection())
      setScrolled(window.scrollY > 40)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  // theme (Reef / Sunset / Lagoon) yaad rakhta hai
  const [theme, setTheme] = useState<string>(() => {
    try {
      return localStorage.getItem('theme') || 'reef'
    } catch {
      return 'reef'
    }
  })
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem('theme', theme)
    } catch {
      /* storage band ho to koi masla nahi */
    }
  }, [theme])

  // loading screen: sab load hone par hi page dikhta hai
  const [ready, setReady] = useState(false)
  useEffect(() => {
    document.documentElement.classList.toggle('is-ready', ready)
  }, [ready])
  const finishLoading = useCallback(() => setReady(true), [])

  const [orcaOn, setOrcaOn] = useState(true)
  const [paletteOpen, setPaletteOpen] = useState(false)

  // neeche ke sections scroll par rangeen ho kar ubharte hain
  useEffect(() => {
    if (!('IntersectionObserver' in window)) return
    const els = document.querySelectorAll(
      '.section-level, .section-title, .about-grid > div > p, .skill-tabs, .chips, .timeline > div, .contact-form',
    )
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((en) => {
          if (en.isIntersecting) {
            en.target.classList.add('in')
            io.unobserve(en.target)
          }
        }),
      { threshold: 0.15 },
    )
    els.forEach((el) => {
      el.classList.add('reveal')
      io.observe(el)
    })
    return () => io.disconnect()
  }, [])

  const goTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
  const actions: Action[] = [
    ...LINKS.map((l) => ({ id: `go-${l.href}`, label: `Go to ${l.label}`, hint: 'Jump', run: () => goTo(l.href.slice(1)) })),
    ...THEMES.map((t) => ({ id: `theme-${t.id}`, label: `Theme: ${t.label}`, hint: 'Colors', run: () => setTheme(t.id) })),
    { id: 'orca', label: orcaOn ? 'Hide the 3D orca' : 'Show the 3D orca', hint: 'Performance', run: () => setOrcaOn((v) => !v) },
  ]

  // mouse ki jagah poore page par pakdo (3D layer par mouse nahi aata)
  useEffect(() => {
    const updatePointer = (x: number, y: number) => {
      world.mouse.set((x / window.innerWidth) * 2 - 1, -((y / window.innerHeight) * 2 - 1))
    }
    const onMove = (e: PointerEvent) => {
      updatePointer(e.clientX, e.clientY)
    }
    const onTouch = (e: TouchEvent) => {
      const touch = e.touches[0]
      if (touch) {
        updatePointer(touch.clientX, touch.clientY)
        if (window.matchMedia(MOBILE_VIEWPORT_QUERY).matches) world.touchFollowEnabled = true
      }
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('touchstart', onTouch, { passive: true })
    window.addEventListener('touchmove', onTouch, { passive: true })
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('touchstart', onTouch)
      window.removeEventListener('touchmove', onTouch)
    }
  }, [])

  return (
    <>
      {/* orca ki 3D parat: poore page par chipki hui, mouse ke liye khuli */}
      {orcaOn && (
        <div className="world">
          <SceneBoundary>
            <Canvas dpr={[1, 1.75]} camera={{ position: [0, 0, 6], fov: 45 }}>
              <DepthLighting />
              <Orca />
              {!mobileViewport && (
                <>
                  <Ball />
                  <SectionModel id="skills-model" section="skills" src="/model/gem.glb" phase={0.4} />
                  <SectionModel id="experience-model" section="experience" src="/model/submarine.glb" phase={1.8} />
                  <SectionModel id="education-model" section="education" src="/model/book.glb" phase={3.1} />
                  <SectionModel id="contact-model" section="contact" src="/model/message-in-a-bottle.glb" phase={4.6} />
                </>
              )}
              <Bubbles />
              <HeroSparkles />
              <MarineSnow />
            </Canvas>
          </SceneBoundary>
        </div>
      )}

      {!ready && <Loader onDone={finishLoading} />}
      <div className="caustics" aria-hidden="true" />
      <ScrollProgress />
      <CursorGlow />
      <CommandPalette open={paletteOpen} setOpen={setPaletteOpen} actions={actions} />
      <DepthMeter />

      <header className={scrolled ? 'site-header scrolled' : 'site-header'}>
        <nav className="nav">
          <div className="logo">{NAME}</div>
          <ul>
            {LINKS.map((l) => (
              <li key={l.href}>
                <a href={l.href} className={current === l.href.slice(1) ? 'is-active' : undefined}>
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
          <div className="nav-tools">
            <div className="theme-dots" role="group" aria-label="Color theme">
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  data-t={t.id}
                  className={theme === t.id ? 'on' : ''}
                  aria-label={`${t.label} theme`}
                  aria-pressed={theme === t.id}
                  onClick={() => setTheme(t.id)}
                />
              ))}
            </div>
            <button type="button" className="cmd-btn" onClick={() => setPaletteOpen(true)}>
              Jump to <kbd>Ctrl K</kbd>
            </button>
          </div>
        </nav>
      </header>

      <section id="home" className="page">
        <video className="bg-video" autoPlay muted loop playsInline poster="/items/download.jfif">
          <source src="/items/Underwater_background_with_light…_65442261.mp4" type="video/mp4" />
        </video>
        <div className="aurora" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>

        <div className="ui">
          <div className="nav-spacer" />

          <div className="hero">
            {STATUS && (
              <div className="status">
                <i /> {STATUS}
              </div>
            )}
            <div className="hello">Hello, I'm</div>
            <h1 className="title" aria-label={TITLE}>
              {TITLE.split(' ').map((w) => (
                <span key={w} className="tline" aria-hidden="true">{w}</span>
              ))}
            </h1>
            <div className="tagline">{TAGLINE}</div>
            <p className="role">
              I work with <Typewriter words={ROLES} />
            </p>
            <p className="desc">{DESC}</p>
            <div className="cta">
              <a className="btn btn-primary" href="#skills">See my skills</a>
              <a className="btn btn-ghost" href="#contact">Say hello</a>
            </div>
          </div>

          <footer className="footer">
            <span>Scroll to dive</span>
            <span className="word">{new Date().getFullYear()}</span>
          </footer>
        </div>
      </section>

      <Marquee />

      <Section id="about" level="Level 01" title="About Me">
        <div className="about-grid">
          <div>
            {ABOUT.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
          {/* orca yahan gend ke saath khelta hai */}
          <div className="orca-stage" />
        </div>
      </Section>

      <Section id="skills" level="Level 02" title="Skills">
        <div className="model-layout">
          <div className="model-content">
            <SkillsPanel />
          </div>
          <div id="skills-model" className="model-stage" aria-hidden="true">
            <span>SKILLS / GEM</span>
          </div>
        </div>
      </Section>

      <Section id="experience" level="Level 03" title="Experience">
        <div className="model-layout">
          <div className="model-content">
            <Timeline items={EXPERIENCE} />
          </div>
          <div id="experience-model" className="model-stage" aria-hidden="true">
            <span>EXPERIENCE / SUBMARINE</span>
          </div>
        </div>
      </Section>

      <Section id="education" level="Level 04" title="Education">
        <div className="model-layout">
          <div className="model-content">
            <Timeline items={EDUCATION} />
          </div>
          <div id="education-model" className="model-stage" aria-hidden="true">
            <span>EDUCATION / BOOK</span>
          </div>
        </div>
      </Section>

      <Section id="contact" level="Final Level" title="Let's Connect">
        <div className="model-layout">
          <div className="model-content">
            <ContactForm />
          </div>
          <div id="contact-model" className="model-stage" aria-hidden="true">
            <span>CONTACT / MESSAGE</span>
          </div>
        </div>
      </Section>

      <div className="footer-note">
        <span>&copy; {new Date().getFullYear()} {NAME}</span>
        <a className="to-top" href="#home">Back to the surface</a>
      </div>
    </>
  )
}