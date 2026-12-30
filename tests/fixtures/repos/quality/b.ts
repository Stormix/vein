import { totalPrice } from './a'

export function totalWeight(items: number[]): number {
  let sum = 0

  for (const item of items) {
    sum += item
  }
  return sum
}

export function tiny() {
  return 1
}

export function main() {
  totalPrice([])
  totalWeight([])
  tiny()
}
