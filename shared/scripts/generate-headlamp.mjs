/**
 * Generates the ClaimDesk headlamp: an original vector lens study drawn for this
 * project (no photographs, renders or third-party artwork). It writes two crops of
 * one drawing, a desktop crop and a shallow phone crop, to shared/src/art.
 *
 * Run from the repo root: node shared/scripts/generate-headlamp.mjs
 *
 * The geometry the landing scene measures against (view box, reflector bowls, housing,
 * amber marker, flutes and the lens ridge) is mirrored in shared/src/art/headlamp.ts; a test checks they match.
 */
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ART = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'art')

const WIDTH = 1200
const HEIGHT = 960
const MAIN = { x: 760, y: 445, inner: 96, outer: 252, facets: 36 }
const SIDE = { x: 395, y: 488, inner: 52, outer: 150, facets: 24 }
export const RIDGE = 'M180 585C420 640 780 640 1150 520'

const HOUSING =
  'M150 330C330 190 760 140 1120 170C1170 175 1190 205 1188 250C1180 440 1120 620 990 740C780 850 430 830 230 720C120 660 80 470 150 330Z'
const AMBER_INSERT =
  'M1004 616C1076 546 1126 428 1146 306C1150 288 1172 290 1170 312C1154 452 1104 572 1032 646C1018 660 994 630 1004 616Z'

const round = (value) => Math.round(value * 10) / 10

function point(centre, radius, angle) {
  return `${round(centre.x + radius * Math.cos(angle))} ${round(centre.y + radius * Math.sin(angle))}`
}

/** One reflector bowl: two rings of brushed facets, offset like pressed metal, then shaded. */
function facets(centre, id) {
  const step = (Math.PI * 2) / centre.facets
  const middle = centre.inner + (centre.outer - centre.inner) * 0.46
  const rings = [
    [centre.inner, middle, 0],
    [middle, centre.outer, step / 2],
  ]
  const wedges = []
  const seams = []
  rings.forEach(([from, to, offset], ring) => {
    for (let index = 0; index < centre.facets; index += 1) {
      const start = index * step - Math.PI / 2 + offset
      const end = start + step
      const fill = (index + ring) % 2 === 0 ? `url(#${id}-light)` : `url(#${id}-dark)`
      wedges.push(
        `<path fill="${fill}" d="M${point(centre, from, start)}L${point(centre, to, start)}` +
          `A${to} ${to} 0 0 1 ${point(centre, to, end)}` +
          `L${point(centre, from, end)}A${from} ${from} 0 0 0 ${point(centre, from, start)}Z"/>`,
      )
      seams.push(`M${point(centre, from, start)}L${point(centre, to, start)}`)
    }
  })
  const ringLine = `<circle cx="${centre.x}" cy="${centre.y}" r="${round(middle)}" stroke="#f9fbfb" stroke-opacity=".6" stroke-width="1.4"/>`
  const shade = `<circle cx="${centre.x}" cy="${centre.y}" r="${centre.outer}" fill="url(#bowl-shade)"/>`
  return `<g>${wedges.join('')}<path d="${seams.join('')}" stroke="#f9fbfb" stroke-opacity=".4" stroke-width="1"/>${ringLine}${shade}</g>`
}

/** Vertical flutes moulded into the clear outer lens. */
function flutes() {
  const lines = []
  for (let x = 170; x <= 1190; x += 17) {
    lines.push(`M${x} 150C${x + 14} 380 ${x - 12} 610 ${x + 4} 860`)
  }
  return (
    `<path d="${lines.join('')}" stroke="#ffffff" stroke-opacity=".085" stroke-width="2"/>` +
    `<path d="${lines.join('')}" stroke="#02070b" stroke-opacity=".16" stroke-width="1" transform="translate(4 0)"/>`
  )
}

function lensStudy() {
  return `
  <defs>
    <linearGradient id="paint" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#1d394c"/>
      <stop offset=".55" stop-color="#112837"/>
      <stop offset="1" stop-color="#091620"/>
    </linearGradient>
    <linearGradient id="fade" x1="0" x2="1">
      <stop offset="0" stop-color="#fff" stop-opacity="0"/>
      <stop offset=".2" stop-color="#fff"/>
    </linearGradient>
    <mask id="blend"><rect width="${WIDTH}" height="${HEIGHT}" fill="url(#fade)"/></mask>
    <clipPath id="housing"><path d="${HOUSING}"/></clipPath>
    <linearGradient id="main-light" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f6f8f8"/><stop offset=".5" stop-color="#c1c9cb"/><stop offset="1" stop-color="#8d989c"/>
    </linearGradient>
    <linearGradient id="main-dark" x1="1" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#dfe4e5"/><stop offset=".6" stop-color="#97a2a6"/><stop offset="1" stop-color="#66737a"/>
    </linearGradient>
    <linearGradient id="side-light" x1="0" y1="1" x2="1" y2="0">
      <stop offset="0" stop-color="#eef2f2"/><stop offset="1" stop-color="#9ba6aa"/>
    </linearGradient>
    <linearGradient id="side-dark" x1="1" y1="1" x2="0" y2="0">
      <stop offset="0" stop-color="#c7cfd1"/><stop offset="1" stop-color="#5a666c"/>
    </linearGradient>
    <radialGradient id="projector" cx=".42" cy=".38" r=".7">
      <stop offset="0" stop-color="#e9f1f4"/>
      <stop offset=".22" stop-color="#7e93a0"/>
      <stop offset=".6" stop-color="#14283a"/>
      <stop offset="1" stop-color="#0b1823"/>
    </radialGradient>
    <radialGradient id="bulb" cx=".5" cy=".5" r=".5">
      <stop offset="0" stop-color="#fffaf0"/>
      <stop offset=".55" stop-color="#f4ead3"/>
      <stop offset="1" stop-color="#b9c2c5"/>
    </radialGradient>
    <radialGradient id="bowl-shade" cx=".46" cy=".42" r=".58">
      <stop offset=".55" stop-color="#0b1822" stop-opacity="0"/>
      <stop offset="1" stop-color="#0b1822" stop-opacity=".5"/>
    </radialGradient>
    <radialGradient id="cavity" cx=".6" cy=".45" r=".75">
      <stop offset="0" stop-color="#3a4d59"/>
      <stop offset="1" stop-color="#0c1922"/>
    </radialGradient>
    <linearGradient id="amber" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ffd88a"/>
      <stop offset=".45" stop-color="#f2ad43"/>
      <stop offset="1" stop-color="#a8650f"/>
    </linearGradient>
    <linearGradient id="bezel" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f4f7f7"/>
      <stop offset=".35" stop-color="#8f9ba0"/>
      <stop offset=".6" stop-color="#e3e8e9"/>
      <stop offset="1" stop-color="#56636a"/>
    </linearGradient>
    <linearGradient id="specular" x1="0" y1="0" x2=".6" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity=".5"/>
      <stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <g mask="url(#blend)">
    <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#paint)"/>
    <path d="M0 140C380 96 820 86 1200 112M0 880C360 900 840 902 1200 860" stroke="#36566b" stroke-width="2" fill="none" opacity=".6"/>
    <path d="M0 120C380 76 820 66 1200 92" stroke="#c1c9cb" stroke-width="1" fill="none" opacity=".22"/>
  </g>
  <path d="${HOUSING}" fill="none" stroke="#040b11" stroke-width="18"/>
  <g clip-path="url(#housing)">
    <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#cavity)"/>
    <circle cx="${MAIN.x}" cy="${MAIN.y}" r="${MAIN.outer + 16}" fill="#273944"/>
    ${facets(MAIN, 'main')}
    <circle cx="${MAIN.x}" cy="${MAIN.y}" r="${MAIN.outer}" fill="none" stroke="#eef2f2" stroke-width="3"/>
    <circle cx="${MAIN.x}" cy="${MAIN.y}" r="${MAIN.inner + 6}" fill="#9aa6ab"/>
    <circle cx="${MAIN.x}" cy="${MAIN.y}" r="${MAIN.inner}" fill="url(#projector)" stroke="#e1e7e8" stroke-width="7"/>
    <ellipse cx="${MAIN.x - 30}" cy="${MAIN.y - 34}" rx="34" ry="18" fill="#fff" opacity=".55" transform="rotate(-28 ${MAIN.x - 30} ${MAIN.y - 34})"/>
    <circle cx="${SIDE.x}" cy="${SIDE.y}" r="${SIDE.outer + 12}" fill="#22333d"/>
    ${facets(SIDE, 'side')}
    <circle cx="${SIDE.x}" cy="${SIDE.y}" r="${SIDE.outer}" fill="none" stroke="#e8eded" stroke-width="2.5"/>
    <circle cx="${SIDE.x}" cy="${SIDE.y}" r="${SIDE.inner}" fill="url(#bulb)" stroke="#d6dcdd" stroke-width="5"/>
    <path d="${AMBER_INSERT}" fill="url(#amber)"/>
    <path d="M1036 600C1090 532 1124 438 1140 344M1052 604L1124 548M1070 572L1134 500M1086 538L1142 452M1098 500L1148 404" stroke="#7a4706" stroke-opacity=".5" stroke-width="2" fill="none"/>
    ${flutes()}
    <path d="${RIDGE}" stroke="#02070b" stroke-opacity=".55" stroke-width="5" fill="none" transform="translate(0 4)"/>
    <path d="${RIDGE}" stroke="#ffffff" stroke-opacity=".5" stroke-width="2.5" fill="none"/>
    <path class="ridge-amber" d="M870 611C960 600 1060 566 1150 520" stroke="#f2ad43" stroke-width="3.5" stroke-linecap="round" fill="none"/>
    <path d="M230 330C420 230 760 196 1080 214C900 262 560 300 262 420Z" fill="url(#specular)"/>
    <path d="M206 316C400 200 760 168 1110 186" stroke="#fff" stroke-opacity=".7" stroke-width="2" fill="none"/>
  </g>
  <path d="${HOUSING}" fill="none" stroke="url(#bezel)" stroke-width="7"/>`
}

const PROVENANCE =
  '<!-- ClaimDesk headlamp: original vector lens study drawn for this project in 2026. No photographs or third-party artwork. Generated by shared/scripts/generate-headlamp.mjs. -->'

function svg(viewBox, width, height) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${width}" height="${height}" fill="none">${PROVENANCE}${lensStudy()}</svg>\n`
}

writeFileSync(join(ART, 'headlamp-desktop.svg'), svg(`0 0 ${WIDTH} ${HEIGHT}`, WIDTH, HEIGHT))
// The phone crop: a shallow band through both reflectors and the amber marker.
writeFileSync(join(ART, 'headlamp-phone.svg'), svg('120 300 1080 400', 1080, 400))
