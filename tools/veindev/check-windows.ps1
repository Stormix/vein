# Exit 0 when the service processes show nothing: each has a console for its children, none has a
# visible window, and no window is named after the service.
param([int]$Worker)
Add-Type @'
using System; using System.Text; using System.Runtime.InteropServices; using System.Collections.Generic;
public static class Win {
  delegate bool Each(IntPtr w, IntPtr p);
  [DllImport("user32.dll")] static extern bool EnumWindows(Each f, IntPtr p);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr w);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr w, out uint pid);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr w, StringBuilder s, int n);
  [DllImport("kernel32.dll")] public static extern bool FreeConsole();
  [DllImport("kernel32.dll")] public static extern bool AttachConsole(uint pid);
  [DllImport("kernel32.dll")] public static extern IntPtr GetConsoleWindow();
  public static bool Visible(IntPtr w) { return w != IntPtr.Zero && IsWindowVisible(w); }
  public static int Count(uint[] pids) {
    int found = 0;
    EnumWindows((w, p) => {
      if (!IsWindowVisible(w)) return true;
      uint pid; GetWindowThreadProcessId(w, out pid);
      var title = new StringBuilder(512); GetWindowText(w, title, 512);
      if (Array.IndexOf(pids, pid) >= 0 || title.ToString().Contains("vein-service")) found++;
      return true;
    }, IntPtr.Zero);
    return found;
  }
}
'@
$parent = (Get-CimInstance Win32_Process -Filter "ProcessId=$Worker").ParentProcessId
$pids = @($Worker, $parent)
if ([Win]::Count([uint32[]]$pids) -ne 0) { exit 2 }
foreach ($id in $pids) {
  [void][Win]::FreeConsole()
  if (-not [Win]::AttachConsole($id)) { exit 3 }
  if ([Win]::Visible([Win]::GetConsoleWindow())) { exit 4 }
}
exit 0
