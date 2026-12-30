using System.Text;

namespace Shop
{
    public class Cart
    {
        public void Add(string item) { Log(item); }
        private void Log(string item) { }
    }

    public interface IStore { }
}
