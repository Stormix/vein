#include <vector>

namespace shop {

class Cart {
 public:
  void add(int item) { items.push_back(item); }
  std::vector<int> items;
};

}
