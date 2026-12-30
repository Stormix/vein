<?php
use Shop\Price\Money;

interface Store {}

class Cart {
    public function add($item) {
        money_of($item);
    }
}

function money_of($item) {}
