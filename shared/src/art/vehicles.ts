const motorcycles = new Set([
  'bajaj pulsar ns200',
  'harley-davidson fat boy',
  'honda activa 6g',
  'kawasaki ninja zx-10r',
  'ola s1 pro',
  'royal enfield classic 350',
  'tvs jupiter',
])
const cars = new Set([
  'audi q3',
  'bmw x5',
  'honda amaze',
  'honda city',
  'hyundai creta',
  'hyundai i20',
  'kia seltos',
  'land rover defender',
  'mahindra scorpio-n',
  'mahindra xuv700',
  'maruti alto k10',
  'maruti baleno',
  'maruti dzire',
  'maruti swift',
  'mercedes-benz e-class',
  'mg zs ev',
  'porsche 911 carrera',
  'renault kwid',
  'tata nexon',
  'tata tiago',
  'toyota fortuner',
  'toyota innova crysta',
])

/** Return the vehicle category for a known catalogue model. Custom policies may have only a plate. */
export function vehicleDrawing(model: string): 'motor-car' | 'two-wheeler' | undefined {
  const name = model.trim().toLowerCase()
  if (motorcycles.has(name)) return 'two-wheeler'
  if (cars.has(name)) return 'motor-car'
}
