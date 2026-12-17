// Vite resolves imported images to their URL. The apps get this from vite/client.
declare module '*.svg' {
  const src: string
  export default src
}
declare module '*.jpg' {
  const src: string
  export default src
}
declare module '*.svg?raw' {
  const markup: string
  export default markup
}
