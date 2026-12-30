local price = require("price")

local function hidden() end

function Cart.add(item)
  price.of(item)
end
