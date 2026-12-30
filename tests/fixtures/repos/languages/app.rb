require_relative "price"

module Shop
  LIMIT = 3

  class Cart
    def add(item)
      price_of(item)
    end
  end
end
