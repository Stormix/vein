package shop

import "example.com/shop/price"

type Cart struct {
	items []string
}

type Store interface {
	Load() error
}

const Limit = 3

func (c *Cart) Add(item string) {
	price.Of(item)
}

func helper() {}
