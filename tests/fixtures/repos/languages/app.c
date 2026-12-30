#include "shop.h"
#define LIMIT 3

struct cart {
  int size;
};

typedef unsigned long item_id;

static int hidden(void) { return 0; }

int cart_add(struct cart *c) {
  return hidden();
}
