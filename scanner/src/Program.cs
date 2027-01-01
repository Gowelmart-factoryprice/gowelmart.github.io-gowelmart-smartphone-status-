// GoWelMart Scanner: shows the page qc/pc.html in a small window that stays on top, and types the IMEI the phone scanned into the program that is active, like a handheld scanner.
// The page decides what and when (see qc/pc.html). This program types nothing but an IMEI: 15 digits with a right check digit, then Enter, Tab or nothing. It reads nothing from other programs except the title of the active window.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("GoWelMart Scanner")]
[assembly: AssemblyProduct("GoWelMart Scanner")]
[assembly: AssemblyDescription("Shows and types the IMEI that the phone scanned")]
[assembly: AssemblyCompany("GoWelMart")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.0")]

static class Program {
  public const string Page = "https://gowelmart-factoryprice.github.io/gowelmart.github.io-gowelmart-smartphone-status-/qc/pc.html";
  public static string Folder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "GoWelMart Scanner");

  [STAThread] static void Main(string[] args) {
    AppDomain.CurrentDomain.AssemblyResolve += delegate(object s, ResolveEventArgs e) {
      using (Stream r = Assembly.GetExecutingAssembly().GetManifestResourceStream(new AssemblyName(e.Name).Name + ".dll")) { if (r == null) return null; byte[] b = new byte[r.Length]; int n = 0; while (n < b.Length) n += r.Read(b, n, b.Length - n); return Assembly.Load(b); }
    };
    string page = Page; bool again = false;
    foreach (string a in args) { if (a == "--again") again = true; if (Regex.IsMatch(a, "^http://localhost:\\d+/")) page = a; }          // another page only from this PC itself, for the test
    bool first; using (Mutex m = new Mutex(true, "GoWelMartScanner", out first)) {
      if (!first) { bool got = false; if (again) try { got = m.WaitOne(8000); } catch (AbandonedMutexException) { got = true; } if (!got) { MessageBox.Show("GoWelMart Scanner is open already. Look for its small window or its icon in the taskbar.", "GoWelMart Scanner"); return; } }
      Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false); Directory.CreateDirectory(Folder); Run(page);
    }
  }
  [MethodImpl(MethodImplOptions.NoInlining)] static void Run(string page) {
    string dll = Path.Combine(Folder, "WebView2Loader.dll");
    try { using (Stream r = Assembly.GetExecutingAssembly().GetManifestResourceStream("WebView2Loader.dll")) if (!File.Exists(dll) || new FileInfo(dll).Length != r.Length) using (FileStream f = File.Create(dll)) r.CopyTo(f); } catch (IOException) {}
    CoreWebView2Environment.SetLoaderDllFolderPath(Folder); Application.Run(new Win(page));
  }
}

class Win : Form {
  readonly WebView2 web = new WebView2(); readonly string page; readonly System.Windows.Forms.Timer clock = new System.Windows.Forms.Timer(); IntPtr last = IntPtr.Zero; string told = null; bool typing = false;
  static readonly uint Me = (uint)Process.GetCurrentProcess().Id;
  string PosFile { get { return Path.Combine(Program.Folder, "window.txt"); } }

  public Win(string p) {
    page = p; Text = "GoWelMart Scanner"; TopMost = true; StartPosition = FormStartPosition.Manual; BackColor = Color.FromArgb(11, 18, 32); MinimumSize = new Size(340, 300); try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch (Exception) {}
    float k = DeviceDpi / 96f; Size = new Size((int)(460 * k), (int)(430 * k)); Rectangle s = Screen.PrimaryScreen.WorkingArea; Location = new Point(s.Right - Width - 12, s.Bottom - Height - 12);
    try { string[] v = File.ReadAllText(PosFile).Split(','); Rectangle r = new Rectangle(int.Parse(v[0]), int.Parse(v[1]), int.Parse(v[2]), int.Parse(v[3])); if (SystemInformation.VirtualScreen.Contains(new Point(r.X + r.Width / 2, r.Y + 20))) Bounds = r; } catch (Exception) {}
    web.Dock = DockStyle.Fill; Controls.Add(web); Load += async delegate { await Begin(); };
    FormClosing += delegate { if (WindowState == FormWindowState.Normal) try { File.WriteAllText(PosFile, Left + "," + Top + "," + Width + "," + Height); } catch (Exception) {} };
    clock.Interval = 200; clock.Tick += delegate { Watch(); }; clock.Start();
  }
  async Task Begin() {
    try {
      // a window behind others or minimised must go on hearing the phone at full speed
      CoreWebView2EnvironmentOptions o = new CoreWebView2EnvironmentOptions("--disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows --autoplay-policy=no-user-gesture-required");
      CoreWebView2Environment env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Program.Folder, "Browser"), o); await web.EnsureCoreWebView2Async(env);
    } catch (Exception e) {
      if (MessageBox.Show("Windows is missing a part that this program needs: Microsoft Edge WebView2.\n\nPress OK to open Microsoft's download page. Install it, then start GoWelMart Scanner again.\n\n(" + e.Message + ")", "GoWelMart Scanner", MessageBoxButtons.OKCancel) == DialogResult.OK) Process.Start("https://go.microsoft.com/fwlink/p/?LinkId=2124703");
      Close(); return;
    }
    CoreWebView2 c = web.CoreWebView2; c.Settings.AreDevToolsEnabled = false; c.Settings.IsStatusBarEnabled = false; c.Settings.IsZoomControlEnabled = false; c.Settings.AreDefaultContextMenusEnabled = true;
    c.PermissionRequested += delegate(object s, CoreWebView2PermissionRequestedEventArgs e) { if (Ours(e.Uri)) e.State = CoreWebView2PermissionState.Allow; };
    c.NewWindowRequested += delegate(object s, CoreWebView2NewWindowRequestedEventArgs e) { e.Handled = true; if (e.Uri.StartsWith("https://")) Process.Start(e.Uri); };
    c.NavigationStarting += delegate(object s, CoreWebView2NavigationStartingEventArgs e) { if (!Ours(e.Uri)) e.Cancel = true; };                     // never another website in here
    c.NavigationCompleted += async delegate(object s, CoreWebView2NavigationCompletedEventArgs e) { if (!e.IsSuccess && !IsDisposed){ Text = "GoWelMart Scanner: no internet, trying again"; await Task.Delay(5000); if (!IsDisposed) c.Navigate(Url()); } else Text = "GoWelMart Scanner"; told = null; };
    c.ProcessFailed += delegate { try { c.Reload(); } catch (Exception) {} };
    c.WebMessageReceived += Heard; c.Navigate(Url());
  }
  string Url() { Version v = Assembly.GetExecutingAssembly().GetName().Version; return page + "?exe=" + v.Major + "." + v.Minor; }
  bool Ours(string u) { Uri a, b = new Uri(page); return Uri.TryCreate(u, UriKind.Absolute, out a) && a.Scheme == b.Scheme && a.Authority == b.Authority && a.AbsolutePath.StartsWith(b.AbsolutePath.Substring(0, b.AbsolutePath.LastIndexOf('/') + 1)); }

  // ---- the page's wishes ---- type|number|enter, tab or none|how slow (ms between two digits); back = the work in this window is done; admin; link
  async void Heard(object s, CoreWebView2WebMessageReceivedEventArgs e) {
    string t; if (!Ours(e.Source)) return; try { t = e.TryGetWebMessageAsString(); } catch (Exception) { return; } string[] a = (t ?? "").Split('|');
    if (a[0] == "type" && a.Length == 4) { string r; if (typing) r = "busy"; else { typing = true; try { r = await Type(a[1], a[2], a[3]); } catch (Exception) { r = "fail"; } typing = false; } Say("typed|" + a[1] + "|" + r + "|" + Title(last)); }
    else if (a[0] == "back") Back();
    else if (a[0] == "theme") { int d = a.Length > 1 && a[1] == "dark" ? 1 : 0; try { DwmSetWindowAttribute(Handle, 20, ref d, 4); } catch (Exception) {} }   // the title bar as dark or light as the page
    else if (a[0] == "hello") told = null;
    else if (a[0] == "admin") { ProcessStartInfo p = new ProcessStartInfo(Application.ExecutablePath, "--again" + (page == Program.Page ? "" : " " + page)); p.Verb = "runas"; p.UseShellExecute = true; try { Process.Start(p); Close(); } catch (Exception) {} }
  }
  void Say(string t) { try { if (web.CoreWebView2 != null) web.CoreWebView2.PostWebMessageAsString(t); } catch (Exception) {} }

  // ---- the program that gets the number ---- the last active window that is not this one
  void Watch() {
    IntPtr h = GetForegroundWindow(); uint pid; if (h != IntPtr.Zero) { GetWindowThreadProcessId(h, out pid); if (pid != Me && !Shell(h)) last = h; }
    if (last != IntPtr.Zero && !IsWindow(last)) last = IntPtr.Zero; string t = "win|" + Title(last) + "|" + (last != IntPtr.Zero && Higher(last) ? "admin" : ""); if (t != told && web.CoreWebView2 != null) { told = t; Say(t); }
  }
  static bool Shell(IntPtr h) { StringBuilder b = new StringBuilder(64); GetClassName(h, b, 64); string c = b.ToString(); return c == "Shell_TrayWnd" || c == "Shell_SecondaryTrayWnd" || c == "Progman" || c == "WorkerW" || c == "MultitaskingViewFrame" || c == "XamlExplorerHostIslandWindow" || c == "ForegroundStaging" || c == "NotifyIconOverflowWindow"; }
  static string Title(IntPtr h) { if (h == IntPtr.Zero) return ""; StringBuilder b = new StringBuilder(200); GetWindowText(h, b, 200); return b.ToString().Replace('|', ' '); }
  bool Mine() { uint pid; GetWindowThreadProcessId(GetForegroundWindow(), out pid); return pid == Me; }
  void Back() { if (last != IntPtr.Zero && IsWindow(last) && Mine()) SetForegroundWindow(last); }

  async Task<string> Type(string n, string end, string slow) {
    if (!Imei(n)) return "bad"; if (Mine()) { Back(); for (int i = 0; i < 20 && Mine(); i++) await Task.Delay(25); await Task.Delay(60); }
    Watch(); IntPtr to = last; if (to == IntPtr.Zero || GetForegroundWindow() != to) return "nowin"; if (Higher(to)) return "admin";
    for (int i = 0; i < 60 && Held(); i++) await Task.Delay(25); if (Held()) return "held";                                                          // somebody holds Ctrl, Alt, Shift or Windows: digits would be commands
    int ms; if (!int.TryParse(slow, out ms) || ms < 0 || ms > 200) ms = 8; string k = n + (end == "enter" ? "\r" : end == "tab" ? "\t" : "");
    foreach (char c in k) { if (GetForegroundWindow() != to) return "left"; ushort v = (ushort)(c == '\r' ? 0x0D : c == '\t' ? 0x09 : c); if (!Key(v)) return "blocked"; if (ms > 0) await Task.Delay(ms); }
    return "ok";
  }
  static bool Imei(string s) { if (!Regex.IsMatch(s, "^[0-9]{15}$")) return false; int a = 0; for (int i = 0; i < 15; i++) { int d = s[14 - i] - '0'; if (i % 2 == 1) { d *= 2; if (d > 9) d -= 9; } a += d; } return a % 10 == 0; }
  static bool Held() { foreach (int k in new int[] { 0x10, 0x11, 0x12, 0x5B, 0x5C }) if ((GetAsyncKeyState(k) & 0x8000) != 0) return true; return false; }
  // one key down and up, with the scan code of a real keyboard
  static bool Key(ushort v) { INPUT[] a = new INPUT[2]; for (int i = 0; i < 2; i++) { a[i].type = 1; a[i].k.wVk = v; a[i].k.wScan = (ushort)MapVirtualKey(v, 0); a[i].k.dwFlags = i == 1 ? 2u : 0u; } return SendInput(2, a, Marshal.SizeOf(typeof(INPUT))) == 2; }
  // does that window belong to a program that was started as administrator, and this one was not? Windows swallows typed keys then
  static readonly Dictionary<uint, bool> high = new Dictionary<uint, bool>();
  static bool Higher(IntPtr h) { uint pid; GetWindowThreadProcessId(h, out pid); bool r; if (high.TryGetValue(pid, out r)) return r; r = Elevated(pid) == 1 && Elevated(Me) != 1; if (high.Count > 200) high.Clear(); high[pid] = r; return r; }
  static int Elevated(uint pid) {
    IntPtr p = OpenProcess(0x1000, false, pid), t; if (p == IntPtr.Zero) return 0;
    try { if (!OpenProcessToken(p, 8, out t)) return Marshal.GetLastWin32Error() == 5 ? 1 : 0; try { uint e, n; return GetTokenInformation(t, 20, out e, 4, out n) && e != 0 ? 1 : 0; } finally { CloseHandle(t); } } finally { CloseHandle(p); }
  }

  [StructLayout(LayoutKind.Sequential)] struct KEYS { public ushort wVk, wScan; public uint dwFlags, time; public IntPtr extra; public uint pad1, pad2; }
  [StructLayout(LayoutKind.Sequential)] struct INPUT { public uint type; public KEYS k; }
  [DllImport("user32.dll", SetLastError = true)] static extern uint SendInput(uint n, INPUT[] a, int size);
  [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr h, int a, ref int v, int n);
  [DllImport("user32.dll")] static extern uint MapVirtualKey(uint c, uint t);
  [DllImport("user32.dll")] static extern short GetAsyncKeyState(int k);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsWindow(IntPtr h);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder b, int n);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder b, int n);
  [DllImport("kernel32.dll", SetLastError = true)] static extern IntPtr OpenProcess(uint a, bool i, uint pid);
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
  [DllImport("advapi32.dll", SetLastError = true)] static extern bool OpenProcessToken(IntPtr p, uint a, out IntPtr t);
  [DllImport("advapi32.dll", SetLastError = true)] static extern bool GetTokenInformation(IntPtr t, int c, out uint v, uint n, out uint r);
}
