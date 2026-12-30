import com.shop.price.Price;

public class App {
    public void add(String item) {
        Price.of(item);
    }

    private enum Kind { A, B }
}
