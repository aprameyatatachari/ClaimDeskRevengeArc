import { Camera, Car, Clock, ShieldCheck, type LucideIcon } from 'lucide-react'

export type FirstStep = { icon: LucideIcon; title: string; text: string }

/** What to do in the first minutes after an accident, before opening a claim. */
export const FIRST_STEPS: FirstStep[] = [
  {
    icon: ShieldCheck,
    title: 'Make everyone safe',
    text: 'Hazard lights on. Move away from traffic. Call 112 if anyone is hurt.',
  },
  {
    icon: Camera,
    title: 'Take photos',
    text: 'The damage up close, the whole vehicle, and the scene. You upload them when you file.',
  },
  {
    icon: Car,
    title: 'Note the details',
    text: "The other vehicle's number, the place and the time. Don't admit fault on the spot.",
  },
  {
    icon: Clock,
    title: 'Tell us within 7 days',
    text: 'Claims reported later need an extra check and take longer.',
  },
]
