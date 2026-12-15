import { expect, it } from 'vitest'
import { fitWithin } from './image'

it.each([
  [4000, 3000, { width: 1600, height: 1200 }],
  [3000, 4000, { width: 1200, height: 1600 }],
  [800, 600, { width: 800, height: 600 }], // tidak diperbesar
  [1600, 1600, { width: 1600, height: 1600 }],
])('fitWithin(%i, %i)', (w, h, expected) => expect(fitWithin(w, h)).toEqual(expected))
