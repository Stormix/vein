import { helper } from './helper'
export class Cart {
  add(item) { helper(item) }
}
export const total = (cart) => cart.size
function hidden() {}
