import { HEADLAMP, type Point } from '@claimdesk/shared/art/headlamp'

import { FRAGMENT_SHADER, VERTEX_SHADER } from './headlamp-light.shaders'
import { followLight, idleLightAt, toArtPoint, warmUpLevel } from './light-motion'

/** The drawing is rasterised once at this size: sharp up to about 1000 CSS px at 1.5x. */
const ART_RASTER = { width: 1500, height: 1200 } as const
/** The material map only needs to be soft: it marks the housing and the amber marker. */
const MATERIAL_SCALE = 0.5
/** Higher densities cost fill rate without a visible gain on a lens this soft. */
const MAX_PIXEL_RATIO = 1.5
/** Height of the light above the lens, in view-box units: lower makes sharper, smaller glints. */
const LIGHT_HEIGHT = 260

type Gl = WebGLRenderingContext

type Options = {
  /** The element that holds the still drawing; the canvas is laid over it, same size. */
  host: HTMLElement
  /** Pointer movement anywhere here moves the light. */
  hero: HTMLElement
}

/**
 * Relights the hero headlamp live with WebGL: the light follows the pointer across the hero,
 * and drifts slowly when nobody is pointing. The still drawing stays underneath, so if WebGL
 * is missing or its context is lost the page looks exactly as it did. Returns the teardown.
 */
export function startHeadlampLight({ host, hero }: Options): () => void {
  const canvas = document.createElement('canvas')
  canvas.className = 'headlamp-light'
  canvas.setAttribute('aria-hidden', 'true')
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false })
  if (!gl) return () => {}
  const program = buildProgram(gl)
  if (!program) return () => {}

  let isStopped = false
  let stopLoop = () => {}
  const stop = () => {
    if (isStopped) return
    isStopped = true
    stopLoop()
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    canvas.remove()
  }
  canvas.addEventListener('webglcontextlost', stop, { once: true })
  host.querySelector('picture')?.after(canvas)

  void loadTextures(gl).then((ready) => {
    if (isStopped) return
    if (!ready) return stop()
    stopLoop = runLoop({ gl, program, canvas, hero })
  })
  return stop
}

function compile(gl: Gl, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader
  gl.deleteShader(shader)
  return null
}

function buildProgram(gl: Gl): WebGLProgram | null {
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER)
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER)
  const program = gl.createProgram()
  if (!vertex || !fragment || !program) return null
  gl.attachShader(program, vertex)
  gl.attachShader(program, fragment)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
  gl.useProgram(program)

  // One oversized triangle covers the whole canvas.
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const position = gl.getAttribLocation(program, 'aPosition')
  gl.enableVertexAttribArray(position)
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)
  setGeometryUniforms(gl, program)
  return program
}

function setGeometryUniforms(gl: Gl, program: WebGLProgram) {
  const at = (name: string) => gl.getUniformLocation(program, name)
  const { main, side } = HEADLAMP.bowls
  const { from, step, top, bottom, bend } = HEADLAMP.flutes
  gl.uniform2f(at('uSize'), HEADLAMP.desktop.width, HEADLAMP.desktop.height)
  gl.uniform4f(at('uMainBowl'), main.x, main.y, main.inner, main.outer)
  gl.uniform4f(at('uSideBowl'), side.x, side.y, side.inner, side.outer)
  gl.uniform2f(at('uFacets'), main.facets, side.facets)
  gl.uniform4f(at('uFlutes'), from, step, top, bottom)
  gl.uniform3f(at('uFluteBend'), bend[0], bend[1], bend[2])
  gl.uniform1i(at('uArt'), 0)
  gl.uniform1i(at('uMaterial'), 1)
}

/** Rasterises the drawing and the material map and uploads both. False if either fails. */
async function loadTextures(gl: Gl): Promise<boolean> {
  const image = new Image()
  image.src = HEADLAMP.desktop.src
  try {
    await image.decode()
  } catch {
    return false
  }
  const art = paint(ART_RASTER.width, ART_RASTER.height, (context) =>
    context.drawImage(image, 0, 0, ART_RASTER.width, ART_RASTER.height),
  )
  const material = paint(
    HEADLAMP.desktop.width * MATERIAL_SCALE,
    HEADLAMP.desktop.height * MATERIAL_SCALE,
    paintMaterial,
  )
  if (!art || !material || gl.isContextLost()) return false
  upload(gl, gl.TEXTURE0, art)
  upload(gl, gl.TEXTURE1, material)
  return true
}

function paint(
  width: number,
  height: number,
  draw: (context: CanvasRenderingContext2D) => void,
): HTMLCanvasElement | null {
  const surface = document.createElement('canvas')
  surface.width = width
  surface.height = height
  const context = surface.getContext('2d')
  if (!context) return null
  draw(context)
  return surface
}

/** Red marks the inside of the housing, green the amber marker. */
function paintMaterial(context: CanvasRenderingContext2D) {
  context.scale(MATERIAL_SCALE, MATERIAL_SCALE)
  context.fillStyle = '#000'
  context.fillRect(0, 0, HEADLAMP.desktop.width, HEADLAMP.desktop.height)
  context.fillStyle = '#f00'
  context.fill(new Path2D(HEADLAMP.housing))
  context.globalCompositeOperation = 'lighter'
  context.fillStyle = '#0f0'
  context.fill(new Path2D(HEADLAMP.amberInsert))
}

function upload(gl: Gl, unit: number, source: HTMLCanvasElement) {
  gl.activeTexture(unit)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
}

type Loop = { gl: Gl; program: WebGLProgram; canvas: HTMLCanvasElement; hero: HTMLElement }

/** Draws while the lamp is on screen and the tab is visible; idles otherwise. */
function runLoop({ gl, program, canvas, hero }: Loop): () => void {
  const lightAt = gl.getUniformLocation(program, 'uLight')
  const levelAt = gl.getUniformLocation(program, 'uLevel')
  const pointer = trackPointer(hero, canvas)
  const isOnScreen = trackVisibility(canvas)
  const startedAt = performance.now()
  let light: Point = idleLightAt(0)
  let previous = startedAt
  let frame = 0

  const draw = (now: number) => {
    frame = requestAnimationFrame(draw)
    const elapsedSeconds = (now - previous) / 1000
    previous = now
    if (!isOnScreen() || document.hidden) return
    sizeToDisplay(gl, canvas)
    const target = pointer.current() ?? idleLightAt((now - startedAt) / 1000)
    light = followLight(light, target, elapsedSeconds)
    gl.uniform3f(lightAt, light.x, light.y, LIGHT_HEIGHT)
    gl.uniform1f(levelAt, warmUpLevel(now - startedAt))
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    canvas.dataset.ready = 'true'
  }
  frame = requestAnimationFrame(draw)
  return () => {
    cancelAnimationFrame(frame)
    pointer.stop()
    isOnScreen.stop()
  }
}

/** Matches the canvas's backing store to its size on screen, capped for fill rate. */
function sizeToDisplay(gl: Gl, canvas: HTMLCanvasElement) {
  const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO)
  const width = Math.round(canvas.clientWidth * ratio)
  const height = Math.round(canvas.clientHeight * ratio)
  if (canvas.width === width && canvas.height === height) return
  canvas.width = width
  canvas.height = height
  gl.viewport(0, 0, width, height)
}

/** The pointer's position in the drawing's view box while a mouse or pen is over the hero. */
function trackPointer(hero: HTMLElement, canvas: HTMLCanvasElement) {
  let position: Point | null = null
  const onMove = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return
    position = toArtPoint(event.clientX, event.clientY, canvas.getBoundingClientRect())
  }
  const onLeave = () => {
    position = null
  }
  hero.addEventListener('pointermove', onMove, { passive: true })
  hero.addEventListener('pointerleave', onLeave)
  return {
    current: () => position,
    stop: () => {
      hero.removeEventListener('pointermove', onMove)
      hero.removeEventListener('pointerleave', onLeave)
    },
  }
}

/** Whether any of the canvas is on screen, so scrolled-away frames cost nothing. */
function trackVisibility(canvas: HTMLCanvasElement) {
  let isVisible = true
  const observer = new IntersectionObserver(([entry]) => {
    isVisible = entry?.isIntersecting ?? true
  })
  observer.observe(canvas)
  return Object.assign(() => isVisible, { stop: () => observer.disconnect() })
}
