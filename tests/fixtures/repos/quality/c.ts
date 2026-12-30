export function totalDifferent(items: number[]): number {
  let product = 1
  for (const item of items) {
    product *= item
  }
  return product
}
totalDifferent([])
