export function totalPrice(items: number[]): number {
  let sum = 0
  for (const item of items) {
    // add each price
    sum += item
  }
  return sum
}

export function neverCalled() {
  return 1
}

function alsoUnused() {}
