// GoWelMart Scanner: shows the page qc/pc.html in a small window that stays on top, and types the IMEI the phone scanned into the program that is active, like a handheld scanner.
// The page decides what and when (see qc/pc.html). For a scan this program types nothing but an IMEI: 15 digits with a right check digit, then Enter, Tab or nothing. For things without an IMEI the serial number the phone scanned (letters, digits, / _ . -), and the same for the tab "Paste a list", only after the person pressed Start. With "Barcode only" switched on at the phone: the text of each barcode, at most 300 characters and never a control character. It reads nothing from other programs except the title of the active window, and the words of a message box that comes up right after a number was typed.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Management;
using System.Net;
using System.Net.WebSockets;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Win32;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("GoWelMart Scanner")]
[assembly: AssemblyProduct("GoWelMart Scanner")]
[assembly: AssemblyDescription("Shows and types the IMEI that the phone scanned")]
[assembly: AssemblyCompany("GoWelMart")]
[assembly: AssemblyVersion("1.9.0.0")]
[assembly: AssemblyFileVersion("1.9.0.0")]

static class Program {
  public const string Page = "https://gowelmart-factoryprice.github.io/gowelmart.github.io-gowelmart-smartphone-status-/qc/pc.html";
  public static string Folder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "GoWelMart Scanner");

  public static Mutex One; public static string News = null;          // News: this start comes from an update that worked ("updated") or did not ("failed")

  // ---- it never just vanishes ---- (juhain, 2 Jan 2027: on an older Windows 10 it closed at once, without a word). Whatever goes wrong at the start is written down and shown
  public static bool Shown = false; static bool said = false; public static int Crash = 0;          // Shown: the page was there once. Crash: how often the browser part has died at the start
  public static void Log(string t) { try { Directory.CreateDirectory(Folder); string f = Path.Combine(Folder, "log.txt"); if (File.Exists(f) && new FileInfo(f).Length > 200000) File.Delete(f); File.AppendAllText(f, DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + " " + Info() + " " + t + "\r\n"); } catch (Exception) {} }
  // how far this start got, kept in a file: a program that is ended from outside or by a broken driver can't say anything any more, so the next start does. At the second time in a row the window says where it stopped and what Windows wrote down about it
  static string StepFile { get { return Path.Combine(Folder, "start.txt"); } } static int fell = 0; static string fellAt = "";
  public static void Step(string t) { try { if (t == null) File.Delete(StepFile); else File.WriteAllText(StepFile, fell + "|" + t); } catch (Exception) {} }
  static void Before() {
    try { if (File.Exists(StepFile)) { string[] v = File.ReadAllText(StepFile).Split('|'); fell = int.Parse(v[0]) + 1; fellAt = v.Length > 1 ? v[1].Trim() : ""; } } catch (Exception) {}
    if (fell > 0) { Crash = Math.Max(Crash, 1); string e = Event(), av = Guards(); if (av != "") e += (e == "" ? "" : "\n") + "Antivirus on this PC: " + av; Log("the last start ended by itself at: " + fellAt + ", " + fell + " in a row. " + e); if (fell > 1 && fellAt != "start" && !InChrome && Chrome.Find() != null) UseChrome("closed " + fell + " times at " + fellAt); else if (fell > 1) MessageBox.Show("GoWelMart Scanner was closed by something on this PC " + fell + " times, at the step: " + fellAt + ".\n\nPlease send a picture of this message, then press OK to try again.\n\nIf there is no reason below, look in the antivirus (or Windows Security > Protection history) for GoWelMart and allow it.\n\n" + (e == "" ? "Windows wrote down no reason." : e) + "\n" + Info(), "GoWelMart Scanner", MessageBoxButtons.OK, MessageBoxIcon.Warning); }
    Step("start"); if (fell > 0) try { File.Delete(OkFile); } catch (Exception) {}
    if (!File.Exists(OkFile)) try { Process.Start(new ProcessStartInfo(Application.ExecutablePath, "--guard=" + Process.GetCurrentProcess().Id + Args) { UseShellExecute = false }); } catch (Exception e) { Log("guard: " + e.Message); }
  }
  // ---- the second way ---- the page in the Chrome or Edge of this PC, steered by this program, when the built-in browser part (WebView2) can't be used here. Once needed it stays: chrome.txt
  public static bool InChrome = false; static string ChromeFile { get { return Path.Combine(Folder, "chrome.txt"); } }
  public static void UseChrome(string why) { InChrome = true; Log("from now on in Chrome or Edge: " + why); try { File.WriteAllText(ChromeFile, why); } catch (Exception) {} }
  // ---- the guard ---- as long as the page has never been there on this PC, a second small start of this program looks on. If the first one is gone without a word, it starts it again, and that one takes the next way. It ends by itself as soon as the page is there
  public static string OkFile { get { return Path.Combine(Folder, "ok.txt"); } } public static string Args = "";
  static void Guard(int pid) {
    Process p; try { p = Process.GetProcessById(pid); } catch (ArgumentException) { p = null; }
    for (int i = 0; i < 1200; i++) { if (p == null || p.WaitForExit(500)) break; if (File.Exists(OkFile)) return; if (i == 1199) return; } Thread.Sleep(700);
    int n; try { if (!File.Exists(StepFile)) return; n = int.Parse(File.ReadAllText(StepFile).Split('|')[0]); } catch (Exception) { return; } if (n < 3) Process.Start(Application.ExecutablePath, "--again" + Args);
  }
  // what Windows wrote down about the last crash of this program, of any version, in the last day
  public static string Event() {
    try { using (EventLog l = new EventLog("Application")) { int n = l.Entries.Count; for (int i = n - 1; i >= 0 && i > n - 400; i--) { EventLogEntry e = l.Entries[i]; if (e.TimeGenerated < DateTime.Now.AddDays(-1)) break; if ((e.Source == ".NET Runtime" || e.Source == "Application Error") && e.Message.IndexOf("GoWelMart", StringComparison.OrdinalIgnoreCase) >= 0) { string m = Regex.Replace(e.Message, "\\s+", " "); return e.TimeGenerated.ToString("HH:mm") + " " + e.Source + ": " + (m.Length > 700 ? m.Substring(0, 700) : m); } } } } catch (Exception) {} return "";
  }
  static bool Same(byte[] a, byte[] b) { if (a.Length != b.Length) return false; for (int i = 0; i < a.Length; i++) if (a[i] != b[i]) return false; return true; }
  // the antivirus on this PC, for the message when something closed the program
  static string Guards() { string t = ""; try { using (ManagementObjectSearcher q = new ManagementObjectSearcher("root\\SecurityCenter2", "SELECT displayName FROM AntiVirusProduct")) foreach (ManagementBaseObject o in q.Get()) t += (t == "" ? "" : ", ") + o["displayName"]; } catch (Exception) {} return t; }
  static int Net() { try { using (RegistryKey k = Registry.LocalMachine.OpenSubKey("SOFTWARE\\Microsoft\\NET Framework Setup\\NDP\\v4\\Full")) return k == null ? 0 : Convert.ToInt32(k.GetValue("Release", 0)); } catch (Exception) { return 0; } }
  public static string Info() {
    string w = ""; try { using (RegistryKey k = Registry.LocalMachine.OpenSubKey("SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion")) w = k.GetValue("ProductName") + " " + (k.GetValue("DisplayVersion") ?? k.GetValue("ReleaseId")) + " (" + k.GetValue("CurrentBuild") + ")"; } catch (Exception) {}
    Version v = Assembly.GetExecutingAssembly().GetName().Version; return "Scanner " + v.Major + "." + v.Minor + ", " + w + (Environment.Is64BitOperatingSystem ? " 64" : " 32") + "-bit, .NET " + Net();
  }
  public static void Fail(Exception e) {
    Log(e.ToString()); if (Shown || said) return; said = true; Step(null); Exception i = e; while (i.InnerException != null) i = i.InnerException;
    bool part = i is MissingMemberException || i is TypeLoadException && !(i is DllNotFoundException) || i is FileNotFoundException || i is FileLoadException;
    if (part && Net() < 528040) { Old(); return; }
    MessageBox.Show("GoWelMart Scanner could not start on this PC.\n\nPlease send a picture of this message:\n\n" + i.GetType().Name + ": " + i.Message + "\n" + Info(), "GoWelMart Scanner", MessageBoxButtons.OK, MessageBoxIcon.Error);
  }
  static void Old() { if (Need.Ask(null, true, Info()) && !Need.Restart) Process.Start(Application.ExecutablePath, "--again"); }

  [STAThread] static void Main(string[] args) {
    AppDomain.CurrentDomain.UnhandledException += delegate(object s, UnhandledExceptionEventArgs e) { Exception x = e.ExceptionObject as Exception; if (x != null) Fail(x); };
    Application.ThreadException += delegate(object s, ThreadExceptionEventArgs e) { Fail(e.Exception); if (!Shown) Environment.Exit(1); };          // once it runs, a single fault is only written down, the scanning goes on
    try { Application.SetUnhandledExceptionMode(UnhandledExceptionMode.CatchException); if (Net() < 394802) { Log("too old"); Old(); return; } Start(args); } catch (Exception e) { Fail(e); Environment.Exit(1); }
  }
  [MethodImpl(MethodImplOptions.NoInlining)] static void Start(string[] args) {
    ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12;
    AppDomain.CurrentDomain.AssemblyResolve += delegate(object s, ResolveEventArgs e) {
      string d = new AssemblyName(e.Name).Name + ".dll"; using (Stream r = Assembly.GetExecutingAssembly().GetManifestResourceStream(d)) { if (r == null) return null; byte[] b = new byte[r.Length]; int n = 0; while (n < b.Length) n += r.Read(b, n, b.Length - n);
        // Microsoft's signed files lie in the program's folder as they are, where an antivirus can check them; from memory only when that is not possible
        try { Directory.CreateDirectory(Folder); string f = Path.Combine(Folder, d); if (!File.Exists(f) || !Same(File.ReadAllBytes(f), b)) File.WriteAllBytes(f, b); return Assembly.LoadFrom(f); } catch (Exception) { return Assembly.Load(b); } }
    };
    string page = Page; bool again = false; foreach (string a in args) { Match m = Regex.Match(a, "^--guard=(\\d{1,9})$"); if (m.Success) { foreach (string b in args) if (Regex.IsMatch(b, "^http://localhost:\\d+/")) Args = " " + b; Guard(int.Parse(m.Groups[1].Value)); return; } }
    foreach (string a in args) { Match m = Regex.Match(a, "^--(updated|failed)=([\\d.]{1,9})$"); if (m.Success) News = m.Groups[1].Value + "|" + m.Groups[2].Value; }
    foreach (string a in args) { Match m = Regex.Match(a, "^--crash=(\\d)$"); if (m.Success) Crash = int.Parse(m.Groups[1].Value); if (a == "--chrome") InChrome = true; if (a == "--again") again = true; if (Regex.IsMatch(a, "^http://localhost:\\d+/")) { page = a; Args = " " + a; } }          // another page only from this PC itself, for the test
    bool first; Mutex one; try { one = new Mutex(true, "GoWelMartScanner", out first); } catch (UnauthorizedAccessException) { Show(); return; }          // open already, as administrator
    One = one; using (Mutex m = one) {
      if (!first) { bool got = false; if (again) try { got = m.WaitOne(8000); } catch (AbandonedMutexException) { got = true; } if (!got) { Show(); return; } }
      if (!again && Asked()) return;
      Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false); Directory.CreateDirectory(Folder); if (File.Exists(ChromeFile)) { if (Chrome.Find() != null) InChrome = true; else File.Delete(ChromeFile); } Before(); Run(page);
    }
  }
  // every start asks Windows for administrator (juhain, 2 Jan 2027); after No it goes on without. Only for a person who is administrator of this PC: with the password of another account it would be that account's folder, without the private link
  static bool Asked() {
    IntPtr t; int v = 0, n; if (!OpenProcessToken(Process.GetCurrentProcess().Handle, 8, out t)) return false; try { if (!GetTokenInformation(t, 18, out v, 4, out n)) return false; } finally { CloseHandle(t); } if (v != 3) return false;          // 3 = could be administrator, is not now
    try { Process.Start(new ProcessStartInfo(Application.ExecutablePath, "--again" + Args) { Verb = "runas", UseShellExecute = true }); return true; } catch (Exception e) { Log("without administrator: " + e.Message); return false; }
  }
  [DllImport("advapi32.dll", SetLastError = true)] static extern bool OpenProcessToken(IntPtr p, uint a, out IntPtr t);
  [DllImport("advapi32.dll", SetLastError = true)] static extern bool GetTokenInformation(IntPtr t, int c, out int v, int l, out int n);
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
  // started a second time: the window that is open comes to the front
  static void Show() {
    IntPtr h = IntPtr.Zero; try { int w = int.Parse(File.ReadAllText(Path.Combine(Folder, "chrome-window.txt"))); if (Chrome.Is((IntPtr)w)) h = (IntPtr)w; } catch (Exception) {} if (h == IntPtr.Zero) foreach (Process p in Process.GetProcessesByName(Process.GetCurrentProcess().ProcessName)) try { if (p.MainWindowHandle != IntPtr.Zero) h = p.MainWindowHandle; } catch (Exception) {}
    if (h != IntPtr.Zero && ShowWindow(h, IsIconic(h) ? 9 : 5) && SetForegroundWindow(h)) return; if (h != IntPtr.Zero && SetForegroundWindow(h)) return;
    MessageBox.Show("GoWelMart Scanner is open already. Look for its small window or its icon in the taskbar.", "GoWelMart Scanner");
  }
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [MethodImpl(MethodImplOptions.NoInlining)] static void Run(string page) {
    string dll = Path.Combine(Folder, "WebView2Loader.dll"); if (InChrome) { Step("Chrome"); Application.Run(new Win(page)); return; }
    try { using (Stream r = Assembly.GetExecutingAssembly().GetManifestResourceStream("WebView2Loader.dll")) if (!File.Exists(dll) || new FileInfo(dll).Length != r.Length) using (FileStream f = File.Create(dll)) r.CopyTo(f); } catch (IOException) {}
    CoreWebView2Environment.SetLoaderDllFolderPath(Folder); Step("window"); Application.Run(new Win(page));
  }
}

// A part of Windows is missing: says which one, installs it from Microsoft with one press, and shows Microsoft's page too in case that fails. Without the part the program does not go on
class Need : Form {
  public static bool Restart = false; readonly bool net; readonly Label say = new Label(); readonly Button go = new Button(), no = new Button(); bool busy = false;
  const string NetPage = "https://dotnet.microsoft.com/download/dotnet-framework/net48", WebPage = "https://developer.microsoft.com/microsoft-edge/webview2/";
  public static bool Ask(IWin32Window w, bool net, string info) { Program.Log("missing: " + (net ? ".NET" : "WebView2")); using (Need f = new Need(net, info)) return f.ShowDialog(w) == DialogResult.OK; }
  Need(bool n, string info) {
    net = n; string part = net ? "Microsoft .NET Framework 4.8" : "Microsoft Edge WebView2", url = net ? NetPage : WebPage; float k; using (Graphics g = CreateGraphics()) k = g.DpiX / 96f; int w = (int)(420 * k), m = (int)(18 * k);
    Text = "GoWelMart Scanner"; TopMost = true; StartPosition = FormStartPosition.CenterScreen; FormBorderStyle = FormBorderStyle.FixedDialog; MaximizeBox = MinimizeBox = false; BackColor = Color.White; Font = new Font("Segoe UI", 10f); AutoSize = true; AutoSizeMode = AutoSizeMode.GrowAndShrink; try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch (Exception) {}
    FlowLayoutPanel p = new FlowLayoutPanel(); p.FlowDirection = FlowDirection.TopDown; p.WrapContents = false; p.AutoSize = true; p.Padding = new Padding(m); Controls.Add(p);
    Label a = new Label(); a.Text = "One Windows part is missing"; a.Font = new Font("Segoe UI", 14f, FontStyle.Bold); a.AutoSize = true; a.MaximumSize = new Size(w, 0); p.Controls.Add(a);
    say.Text = "This PC needs " + part + " before the scanner can start. It is free and comes from Microsoft.\n\nInstall it now? It takes a few minutes and needs internet." + (net ? " Windows will ask for permission: press Yes." : ""); say.AutoSize = true; say.MaximumSize = new Size(w, 0); say.Margin = new Padding(3, m / 2, 3, m / 2); p.Controls.Add(say);
    FlowLayoutPanel b = new FlowLayoutPanel(); b.AutoSize = true; p.Controls.Add(b); go.Text = "Install now"; no.Text = "Close"; foreach (Button q in new Button[] { go, no }) { q.AutoSize = true; q.Padding = new Padding(m / 2, m / 4, m / 2, m / 4); q.FlatStyle = FlatStyle.Flat; b.Controls.Add(q); } go.BackColor = Color.FromArgb(15, 118, 110); go.ForeColor = Color.White; AcceptButton = go;
    Label o = new Label(); o.Text = "If that does not work, install it yourself from this page" + (net ? " (choose \"Runtime\")" : " (\"Evergreen Bootstrapper\", Download)") + ", then start the scanner again:"; o.AutoSize = true; o.MaximumSize = new Size(w, 0); o.Margin = new Padding(3, m / 2, 3, 0); p.Controls.Add(o);
    LinkLabel l = new LinkLabel(); l.Text = url; l.AutoSize = true; l.MaximumSize = new Size(w, 0); l.LinkClicked += delegate { try { Process.Start(url); } catch (Exception) {} }; p.Controls.Add(l);
    Label i = new Label(); i.Text = info; i.ForeColor = Color.Gray; i.Font = new Font("Segoe UI", 8f); i.AutoSize = true; i.MaximumSize = new Size(w, 0); i.Margin = new Padding(3, m / 2, 3, 0); p.Controls.Add(i);
    no.Click += delegate { Close(); }; go.Click += delegate { Go(); }; if (!net) Shown += delegate { Go(); }; FormClosing += delegate(object s, FormClosingEventArgs e) { if (busy && e.CloseReason == CloseReason.UserClosing) e.Cancel = true; };
  }
  void Go() {
    if (Restart) { Close(); return; } busy = true; Program.Step(null); go.Enabled = no.Enabled = false; say.Text = "Downloading from Microsoft...";
    Thread t = new Thread(delegate() { string bad = null; try { bad = Get(); } catch (Exception e) { Program.Log("install: " + e); bad = e.Message; } try { BeginInvoke((Action)delegate { Done(bad); }); } catch (Exception) {} }); t.IsBackground = true; t.Start();
  }
  void Done(string bad) {
    busy = false; Program.Log("install: " + (bad ?? "done" + (Restart ? ", restart needed" : ""))); if (bad == null && !Restart) { DialogResult = DialogResult.OK; return; }
    go.Enabled = no.Enabled = true; if (bad == null) { say.Text = "Installed. Please restart this PC now, then start GoWelMart Scanner again."; no.Visible = false; go.Text = "OK"; } else { say.Text = "That did not work: " + bad + "\n\nCheck the internet and try again, or use the page below."; go.Text = "Try again"; }
  }
  string Get() {
    try { ServicePointManager.SecurityProtocol |= (SecurityProtocolType)3072; } catch (Exception) {}          // TLS 1.2, which an older .NET does not use by itself
    string d = Path.Combine(Path.GetTempPath(), "GoWelMart-" + Guid.NewGuid().ToString("N")); Directory.CreateDirectory(d); string f = Path.Combine(d, net ? "dotnet48.exe" : "WebView2Setup.exe");
    try {
      using (WebClient c = new WebClient()) c.DownloadFile(net ? "https://go.microsoft.com/fwlink/?LinkId=2085155" : "https://go.microsoft.com/fwlink/p/?LinkId=2124703", f);
      string who = FileVersionInfo.GetVersionInfo(f).CompanyName ?? ""; if (!who.StartsWith("Microsoft")) return "the download was not complete";
      BeginInvoke((Action)delegate { say.Text = "Installing. This can take a few minutes, please wait..."; });
      ProcessStartInfo i = new ProcessStartInfo(f, net ? "/passive /norestart" : "/silent /install"); i.UseShellExecute = true; int x; using (Process p = Process.Start(i)) { p.WaitForExit(); x = p.ExitCode; }
      if (net) { if (x == 3010 || x == 1641) { Restart = true; return null; } return x == 0 ? null : "Microsoft's installer stopped (" + x + ")"; }
      for (int n = 0; n < 10; n++) { if (There()) return null; Thread.Sleep(500); } return "Microsoft's installer stopped (0x" + x.ToString("X") + ")";
    } finally { try { Directory.Delete(d, true); } catch (Exception) {} }
  }
  [MethodImpl(MethodImplOptions.NoInlining)] static bool There() { try { return !string.IsNullOrEmpty(CoreWebView2Environment.GetAvailableBrowserVersionString()); } catch (Exception) { return false; } }
}

// The folder of the browser part (private link, settings, history). "The requested resource is in use" (0x800700AA, juhain's PC, 2 Jan 2027): a browser process that nobody sees any more still holds it, so neither WebView2 nor Chrome can open it.
// Then: first end what was left over from this program, and if that is not possible (started as administrator, or by another sign-in) go on in a new folder with a copy of the data. The number in <name>.txt says which folder counts
static class Room {
  static string Note(string k) { return Path.Combine(Program.Folder, k.ToLower() + "-folder.txt"); }
  public static int Now(string k) { int n; try { if (int.TryParse(File.ReadAllText(Note(k)).Trim(), out n) && n > 1 && n < 100000) return n; } catch (Exception) {} return 1; }
  public static string Dir(string k, int n) { return Path.Combine(Program.Folder, k + (n > 1 ? n.ToString() : "")); }
  static string Data(string k, int n) { return Path.Combine(Dir(k, n), k == "Browser" ? "EBWebView\\Default" : "Default"); }
  // ends the browser processes of this folder in this sign-in. Only one scanner runs at a time, so at the start of this one they belong to none
  public static Task Clear(string k, int n) { string d = Dir(k, n); return Task.Run(delegate {
    try { int s = Process.GetCurrentProcess().SessionId; using (ManagementObjectSearcher q = new ManagementObjectSearcher("SELECT ProcessId, SessionId, CommandLine FROM Win32_Process WHERE Name='msedgewebview2.exe' OR Name='chrome.exe' OR Name='msedge.exe'")) foreach (ManagementBaseObject o in q.Get()) {
      string c = o["CommandLine"] as string; if (c == null || Convert.ToInt32(o["SessionId"]) != s || c.IndexOf(d + "\\", StringComparison.OrdinalIgnoreCase) < 0 && c.IndexOf(d + "\"", StringComparison.OrdinalIgnoreCase) < 0) continue;
      try { using (Process p = Process.GetProcessById(Convert.ToInt32(o["ProcessId"]))) { p.Kill(); p.WaitForExit(2000); } Program.Log("left over, ended: " + o["ProcessId"]); } catch (Exception e) { Program.Log("left over, can't be ended: " + o["ProcessId"] + " " + e.Message); } } } catch (Exception e) { Program.Log("left over: " + e.Message); } }); }
  // the next free number, with the page's data from there. Files that are in use are read all the same
  public static Task<int> Fresh(string k, int n, string from, int of) { return Task.Run(delegate {
    int m = n + 1; while (Directory.Exists(Dir(k, m))) m++; Take(from, of, k, m); Program.Log("new folder: " + Path.GetFileName(Dir(k, m))); return m; }); }
  public static void Take(string from, int of, string k, int m) { foreach (string p in new string[] { "Local Storage", "IndexedDB" }) Copy(Path.Combine(Data(from, of), p), Path.Combine(Data(k, m), p)); }
  static void Copy(string a, string b) {
    if (!Directory.Exists(a)) return; Directory.CreateDirectory(b); foreach (string f in Directory.GetFiles(a)) { string n = Path.GetFileName(f); if (n == "LOCK") continue;
      try { using (FileStream i = new FileStream(f, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete)) using (FileStream o = File.Create(Path.Combine(b, n))) i.CopyTo(o); } catch (Exception e) { Program.Log("copy: " + e.Message); } }
    foreach (string d in Directory.GetDirectories(a)) Copy(d, Path.Combine(b, Path.GetFileName(d)));
  }
  // this folder works: it counts from now on, and the older ones go away as soon as nobody uses them
  public static void Keep(string k, int n) {
    try { if (Now(k) != n) File.WriteAllText(Note(k), n.ToString()); } catch (Exception) {} if (n < 2) return;
    Task.Run(delegate { try { foreach (string d in Directory.GetDirectories(Program.Folder, k + "*")) { int m; string t = Path.GetFileName(d).Substring(k.Length); if (t != "" && !int.TryParse(t, out m) || d == Dir(k, n)) continue;
      try { string l = Path.Combine(d, k == "Browser" ? "EBWebView\\lockfile" : "lockfile"); if (File.Exists(l)) File.Delete(l); if (!File.Exists(l)) Directory.Delete(d, true); } catch (Exception) {} } } catch (Exception) {} });
  }
}

// Chrome or Edge as the window: its own profile (so nobody's own Chrome is touched), one window without address bar, spoken to through the browser's own steering interface on this PC. In the page it looks exactly like WebView2 (chrome.webview)
class Chrome {
  public uint Pid; public IntPtr Window; public Action<string> Heard; public Action Gone; public Func<string, bool> Ours; ClientWebSocket ws; int id = 0; string at = "", home; bool over = false; Process proc; readonly SemaphoreSlim one = new SemaphoreSlim(1); readonly Dictionary<int, TaskCompletionSource<Dictionary<string, object>>> wait = new Dictionary<int, TaskCompletionSource<Dictionary<string, object>>>(); readonly JavaScriptSerializer js = new JavaScriptSerializer();
  const string Shim = "(function(){ if (window.top !== window) return; var L = []; window.chrome = window.chrome || {}; var w = { postMessage: function(m){ __gwm(String(m)); }, addEventListener: function(t, f){ if (t === 'message') L.push(f); }, removeEventListener: function(t, f){ L = L.filter(function(x){ return x !== f; }); } }; Object.defineProperty(window.chrome, 'webview', { value: w, configurable: true }); window.__gwmIn = function(d){ L.slice().forEach(function(f){ try { f({ data: d }); } catch(e) { console.error(e); } }); }; })();";
  public static string Find() {
    foreach (string n in new string[] { "chrome.exe", "msedge.exe" }) {
      foreach (RegistryKey k in new RegistryKey[] { Registry.CurrentUser, Registry.LocalMachine }) try { using (RegistryKey q = k.OpenSubKey("SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\" + n)) { string f = q == null ? null : (q.GetValue("") as string ?? "").Trim('"'); if (!string.IsNullOrEmpty(f) && File.Exists(f)) return f; } } catch (Exception) {}
      foreach (string v in new string[] { "ProgramW6432", "ProgramFiles(x86)", "ProgramFiles", "LocalAppData" }) { string d = Environment.GetEnvironmentVariable(v); if (string.IsNullOrEmpty(d)) continue; string f = Path.Combine(d, n == "chrome.exe" ? "Google\\Chrome\\Application\\chrome.exe" : "Microsoft\\Edge\\Application\\msedge.exe"); if (File.Exists(f)) return f; }
    }
    return null;
  }
  public async Task Open(string url, string folder, Rectangle r, string flags) {
    home = url; Directory.CreateDirectory(folder); string port = Path.Combine(folder, "DevToolsActivePort"), name = "GWM" + Guid.NewGuid().ToString("N").Substring(0, 12); Stopwatch t = Stopwatch.StartNew();
    for (int i = 0; File.Exists(port) && i < 20; i++) { try { File.Delete(port); } catch (Exception) {} if (File.Exists(port)) await Task.Delay(250); }
    proc = Process.Start(new ProcessStartInfo(Find(), "--app=\"data:text/html,<title>" + name + "</title><body bgcolor=%230b1220>\" --user-data-dir=\"" + folder + "\" --remote-debugging-port=0 --no-first-run --no-default-browser-check --disable-sync --hide-crash-restore-bubble --do-not-de-elevate --window-size=" + r.Width + "," + r.Height + " --window-position=" + r.X + "," + r.Y + " " + flags) { UseShellExecute = false });
    string u = null; while (u == null) {
      if (t.ElapsedMilliseconds > 30000) throw new TimeoutException("no answer from " + Path.GetFileName(Find())); if (t.ElapsedMilliseconds > 6000 && proc.HasExited && !File.Exists(port)) throw new IOException(Path.GetFileName(Find()) + " ended at once (" + proc.ExitCode + ")"); await Task.Delay(60);
      try { string[] v = File.ReadAllText(port).Split('\n'); int n = int.Parse(v[0]); string j; using (WebClient c = new WebClient()) { c.Proxy = null; j = await c.DownloadStringTaskAsync("http://127.0.0.1:" + n + "/json/list"); }
        foreach (object o in (object[])js.DeserializeObject(j)) { Dictionary<string, object> d = (Dictionary<string, object>)o; if ((string)d["type"] == "page" && ((string)d["url"]).Contains(name)) u = (string)d["webSocketDebuggerUrl"]; } } catch (Exception) {}
    }
    while (Window == IntPtr.Zero) { EnumWindows(delegate(IntPtr h, IntPtr x) { StringBuilder b = new StringBuilder(200); GetWindowText(h, b, 200); if (b.ToString().Contains(name) && IsWindowVisible(h)) Window = h; return Window == IntPtr.Zero; }, IntPtr.Zero); if (Window == IntPtr.Zero) { if (t.ElapsedMilliseconds > 30000) throw new TimeoutException("no window"); await Task.Delay(40); } }
    GetWindowThreadProcessId(Window, out Pid); SetWindowPos(Window, (IntPtr)(-1), r.X, r.Y, r.Width, r.Height, 0x40);          // on top of all, same place as before
    ws = new ClientWebSocket(); ws.Options.Proxy = new WebProxy(); ws.Options.KeepAliveInterval = TimeSpan.Zero; await ws.ConnectAsync(new Uri(u), CancellationToken.None); Task no = Read();
    await Call("Page.enable", null); await Call("Runtime.enable", null); await Call("Runtime.addBinding", new { name = "__gwm" }); await Call("Page.addScriptToEvaluateOnNewDocument", new { source = Shim }); no = Go();
  }
  async Task Go() { for (; !over; ) { try { Dictionary<string, object> a = await Call("Page.navigate", new { url = home }); if (a != null && !a.ContainsKey("errorText")) return; } catch (Exception) {} await Task.Delay(5000); } }          // no internet: again and again
  async Task<Dictionary<string, object>> Call(string m, object p) {
    int n = ++id; TaskCompletionSource<Dictionary<string, object>> c = new TaskCompletionSource<Dictionary<string, object>>(); wait[n] = c; await Send(js.Serialize(p == null ? (object)new { id = n, method = m } : new { id = n, method = m, @params = p }));
    if (await Task.WhenAny(c.Task, Task.Delay(30000)) != c.Task) { wait.Remove(n); throw new TimeoutException(m); } return await c.Task;
  }
  async Task Send(string t) { byte[] b = Encoding.UTF8.GetBytes(t); await one.WaitAsync(); try { await ws.SendAsync(new ArraySegment<byte>(b), WebSocketMessageType.Text, true, CancellationToken.None); } finally { one.Release(); } }
  public async void Say(string t) { if (over || ws == null) return; try { await Send(js.Serialize(new { id = ++id, method = "Runtime.evaluate", @params = new { expression = "window.__gwmIn && __gwmIn(" + js.Serialize(t) + ")" } })); } catch (Exception) {} }
  async Task Read() {
    byte[] b = new byte[65536]; try { for (;;) { MemoryStream m = new MemoryStream(); WebSocketReceiveResult r; do { r = await ws.ReceiveAsync(new ArraySegment<byte>(b), CancellationToken.None); if (r.MessageType == WebSocketMessageType.Close) throw new EndOfStreamException(); m.Write(b, 0, r.Count); } while (!r.EndOfMessage);
      Dictionary<string, object> d = js.DeserializeObject(Encoding.UTF8.GetString(m.ToArray())) as Dictionary<string, object>; object o; if (d == null) continue;
      if (d.TryGetValue("id", out o)) { TaskCompletionSource<Dictionary<string, object>> c; if (wait.TryGetValue((int)o, out c)) { wait.Remove((int)o); c.TrySetResult(d.TryGetValue("result", out o) ? o as Dictionary<string, object> : null); } continue; }
      string e = d.TryGetValue("method", out o) ? (string)o : ""; Dictionary<string, object> p = d.TryGetValue("params", out o) ? o as Dictionary<string, object> : null;
      if (e == "Page.frameNavigated") { Dictionary<string, object> f = (Dictionary<string, object>)p["frame"]; if (!f.ContainsKey("parentId")) { at = (string)f["url"]; if (!Ours(at) && !at.StartsWith("data:") && !f.ContainsKey("unreachableUrl")) { Task no = Go(); } } }          // never another website in here
      else if (e == "Runtime.bindingCalled" && (string)p["name"] == "__gwm" && Ours(at)) { if (Heard != null) Heard((string)p["payload"]); }
      else if (e == "Inspector.targetCrashed") { Program.Log("page crashed in Chrome"); Task no = Go(); }
    } } catch (Exception) {} bool was = over; over = true; if (!was && Gone != null) Gone();
  }
  public Rectangle Place() { RECT r; return over || IsIconic(Window) || !GetWindowRect(Window, out r) ? Rectangle.Empty : Rectangle.FromLTRB(r.l, r.t, r.r, r.b); }
  public void Close() { over = true; if (Window != IntPtr.Zero && IsWindow(Window)) PostMessage(Window, 0x10, IntPtr.Zero, IntPtr.Zero); else try { if (proc != null && !proc.HasExited) proc.Kill(); } catch (Exception) {} }
  public async Task CloseWait() { Close(); for (int i = 0; i < 40; i++) { try { if (Process.GetProcessById((int)Pid).HasExited) break; } catch (Exception) { break; } await Task.Delay(100); } }
  public static bool Is(IntPtr h) { StringBuilder b = new StringBuilder(200); GetWindowText(h, b, 200); return IsWindow(h) && b.ToString().Contains("GoWelMart"); }
  [StructLayout(LayoutKind.Sequential)] struct RECT { public int l, t, r, b; } delegate bool Each(IntPtr h, IntPtr x);
  [DllImport("user32.dll")] static extern bool EnumWindows(Each f, IntPtr x);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr a, int x, int y, int w, int t, uint f);
  [DllImport("user32.dll")] static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder b, int n);
}

class Win : Form {
  WebView2 web = null; Chrome ch = null; readonly string page; readonly System.Windows.Forms.Timer clock = new System.Windows.Forms.Timer(); IntPtr last = IntPtr.Zero; string told = null; bool typing = false; readonly int born = Environment.TickCount;
  static readonly uint Me = (uint)Process.GetCurrentProcess().Id;
  string PosFile { get { return Path.Combine(Program.Folder, "window.txt"); } }

  public Win(string p) {
    page = p; Text = "GoWelMart Scanner"; TopMost = true; StartPosition = FormStartPosition.Manual; BackColor = Color.FromArgb(11, 18, 32); try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch (Exception) {}
    float k; using (Graphics g = CreateGraphics()) k = g.DpiX / 96f; MinimumSize = new Size((int)(340 * k), (int)(300 * k)); Size = new Size((int)(460 * k), (int)(470 * k)); Rectangle s = Screen.PrimaryScreen.WorkingArea; Location = new Point(s.Right - Width - 12, s.Bottom - Height - 12);
    try { string[] v = File.ReadAllText(PosFile).Split(','); Rectangle r = new Rectangle(int.Parse(v[0]), int.Parse(v[1]), int.Parse(v[2]), int.Parse(v[3])); foreach (Screen c in Screen.AllScreens) if (c.WorkingArea.Contains(new Point(r.X + r.Width / 2, r.Y + 20))) { r.Width = Math.Min(r.Width, c.WorkingArea.Width); r.Height = Math.Min(r.Height, c.WorkingArea.Height); Bounds = r; } } catch (Exception) {}
    if (Program.InChrome) { Opacity = 0; ShowInTaskbar = false; } else { web = new WebView2(); web.Dock = DockStyle.Fill; Controls.Add(web); } Load += async delegate { await Begin(); };
    FormClosing += delegate { Program.Step(null); if (ch != null) ch.Close(); else if (WindowState == FormWindowState.Normal && Visible) Place(); };
    PowerModeChangedEventHandler woke = delegate(object o, PowerModeChangedEventArgs e) { if (e.Mode == PowerModes.Resume && IsHandleCreated) BeginInvoke((Action)delegate { Say("wake"); }); }; SystemEvents.PowerModeChanged += woke; FormClosed += delegate { SystemEvents.PowerModeChanged -= woke; };
    clock.Interval = 200; clock.Tick += delegate { Watch(); }; clock.Start();
  }
  // another screen with another scaling: the window takes the size Windows proposes, so everything keeps its size
  protected override void WndProc(ref Message m) {
    if (m.Msg == 0x02E0) { int[] r = new int[4]; Marshal.Copy(m.LParam, r, 0, 4); float k = ((int)((long)m.WParam & 0xFFFF)) / 96f; MinimumSize = new Size((int)(340 * k), (int)(300 * k)); Bounds = new Rectangle(r[0], r[1], r[2] - r[0], r[3] - r[1]); return; }
    if (m.Msg == 0x0312) { Say("hot"); return; }
    if (m.Msg == 0xFF && run != IntPtr.Zero) Used(m.LParam);
    base.WndProc(ref m);
  }
  const string Flags = "--disable-features=WebRtcHideLocalIpsWithMdns --disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows --autoplay-policy=no-user-gesture-required";
  // the page in the Chrome or Edge of this PC. This window stays, but invisible; everything else (typing, list, update) works as always
  string why = "";          // why Chrome could not be used, for the message
  async Task<bool> InChrome() {
    if (Chrome.Find() == null) return false; Program.Step("Chrome"); Text = "GoWelMart Scanner "; if (web != null) { Controls.Remove(web); try { web.Dispose(); } catch (Exception) {} web = null; }
    int f = Room.Now("Chrome"); if (!Directory.Exists(Room.Dir("Chrome", f))) await Task.Run(delegate { Room.Take("Browser", Room.Now("Browser"), "Chrome", f); });          // the link and the settings come along from the first way
    Chrome c; for (int i = 0; ; i++) {
      c = new Chrome(); c.Heard += delegate(string t) { Do(t); }; c.Gone += delegate { if (!IsDisposed) Close(); }; c.Ours = Ours;
      try { await c.Open(Url(), Room.Dir("Chrome", f), Bounds, Flags); break; } catch (Exception e) { Program.Log("Chrome: " + e); c.Close(); why = e.Message; } if (i == 1 || IsDisposed) return false;
      await Room.Clear("Chrome", f); f = await Room.Fresh("Chrome", f, "Chrome", f);
    }
    Room.Keep("Chrome", f);
    ch = c; if (IsDisposed) { c.Close(); return true; } Hide(); told = null; try { File.WriteAllText(Path.Combine(Program.Folder, "chrome-window.txt"), ((int)c.Window).ToString()); } catch (Exception) {} return true;
  }
  async Task Begin() {
    if (Program.InChrome) { if (!await InChrome()) { MessageBox.Show("GoWelMart Scanner could not open its window in Chrome or Edge.\n\nClose Chrome, restart the PC and try again.\n\nPlease send a picture of this message:\n" + why + "\n" + Program.Info(), "GoWelMart Scanner", MessageBoxButtons.OK, MessageBoxIcon.Error); Close(); } return; }
    Program.Step("browser part"); int f = Room.Now("Browser"); bool fresh = false;
    for (int n = 1; ; n++) try {
      // a window behind others or minimised must go on hearing the phone at full speed; and the phone has to find this PC in the same Wi-Fi without the detour over names
      CoreWebView2EnvironmentOptions o = new CoreWebView2EnvironmentOptions(Flags + (Program.Crash > 0 ? " --disable-gpu" : ""));
      CoreWebView2Environment env = await CoreWebView2Environment.CreateAsync(null, Room.Dir("Browser", f), o); await web.EnsureCoreWebView2Async(env); Room.Keep("Browser", f); break;
    } catch (Exception e) {
      if (IsDisposed) return; Program.Log("browser part: " + e);
      if (!(e is WebView2RuntimeNotFoundException)) {          // the browser part of the program that was just closed (perhaps as administrator) needs a few seconds to go away
        if (n < (File.Exists(Program.OkFile) ? 8 : 5)) { Text = "GoWelMart Scanner: starting...";
          if (n == 2) await Room.Clear("Browser", f); else if (n >= 4 && !fresh) { fresh = true; f = await Room.Fresh("Browser", f, "Browser", f); } if (IsDisposed) return;
          Controls.Remove(web); try { web.Dispose(); } catch (Exception) {} web = new WebView2(); web.Dock = DockStyle.Fill; Controls.Add(web); await Task.Delay(1500); if (IsDisposed) return; continue; }
        if (await InChrome()) { Program.UseChrome("WebView2 does not start: " + e.Message); return; }
        MessageBox.Show("GoWelMart Scanner could not start its window.\n\nRestart this PC, then start the scanner once.\n\nIf this message comes again, please send a picture of it:\n" + e.Message + (why == "" ? "" : "\n" + why) + "\n" + Program.Info(), "GoWelMart Scanner", MessageBoxButtons.OK, MessageBoxIcon.Error); Close(); return;
      }
      if (Need.Ask(this, false, e.Message + "\n" + Program.Info())) { n = 0; Controls.Remove(web); try { web.Dispose(); } catch (Exception) {} web = new WebView2(); web.Dock = DockStyle.Fill; Controls.Add(web); continue; }
      if (await InChrome()) return;          // not installed: for this time in Chrome, the next start tries again to fetch it
      Close(); return;
    }
    Program.Step("page"); CoreWebView2 c = web.CoreWebView2; c.Settings.AreDevToolsEnabled = false; c.Settings.IsStatusBarEnabled = false; c.Settings.IsZoomControlEnabled = false; c.Settings.AreDefaultContextMenusEnabled = true;
    c.PermissionRequested += delegate(object s, CoreWebView2PermissionRequestedEventArgs e) { if (Ours(e.Uri)) e.State = CoreWebView2PermissionState.Allow; };
    c.NewWindowRequested += delegate(object s, CoreWebView2NewWindowRequestedEventArgs e) { e.Handled = true; if (e.Uri.StartsWith("https://")) Process.Start(e.Uri); };
    c.NavigationStarting += delegate(object s, CoreWebView2NavigationStartingEventArgs e) { if (!Ours(e.Uri)) e.Cancel = true; };                     // never another website in here
    c.NavigationCompleted += async delegate(object s, CoreWebView2NavigationCompletedEventArgs e) { if (!e.IsSuccess && !IsDisposed){ Text = "GoWelMart Scanner: no internet, trying again"; await Task.Delay(5000); if (!IsDisposed) c.Navigate(Url()); } else Text = "GoWelMart Scanner"; told = null; };
    c.ProcessFailed += delegate(object s, CoreWebView2ProcessFailedEventArgs e) { Program.Log("browser part ended: " + e.ProcessFailedKind);
      if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.BrowserProcessExited) {                                                                     // dies again and again right after the start: first without the graphics card, then a message instead of opening and closing for ever
        int n = Environment.TickCount - born < 60000 ? Program.Crash + 1 : Program.Crash > 0 ? 1 : 0; if (n > 1 && Chrome.Find() != null) Program.UseChrome("the browser part ends at once"); if (n > 3) { MessageBox.Show("Microsoft Edge WebView2, which shows this program's window, stops at once on this PC.\n\nRestart the PC. If that does not help, install the Windows updates and WebView2 again.\n\nPlease send a picture of this message:\n" + Program.Info(), "GoWelMart Scanner", MessageBoxButtons.OK, MessageBoxIcon.Error); Close(); return; }
        Process.Start(Application.ExecutablePath, "--again" + (n > 0 ? " --crash=" + n : "") + Extra()); Close(); } else try { c.Reload(); } catch (Exception) {} };
    c.WebMessageReceived += Heard; c.Navigate(Url());
  }
  string Extra() { return page == Program.Page ? "" : " " + page; }
  string Url() { Version v = Assembly.GetExecutingAssembly().GetName().Version; return page + "?exe=" + v.Major + "." + v.Minor; }
  bool Ours(string u) { Uri a, b = new Uri(page); return Uri.TryCreate(u, UriKind.Absolute, out a) && a.Scheme == b.Scheme && a.Authority == b.Authority && a.AbsolutePath.StartsWith(b.AbsolutePath.Substring(0, b.AbsolutePath.LastIndexOf('/') + 1)); }

  // ---- the page's wishes ---- type|number|enter, tab or none|how slow (ms between two digits); back = the work in this window is done; admin; link
  void Heard(object s, CoreWebView2WebMessageReceivedEventArgs e) {
    string t; if (!Ours(e.Source)) return; try { t = e.TryGetWebMessageAsString(); } catch (Exception) { return; } Do(t);
  }
  async void Do(string t) {
    string[] a = (t ?? "").Split('|');
    if (a[0] == "type" && (a.Length == 4 || a.Length == 5 && a[4] == "sn")) { string r; for (int i = 0; i < 300 && typing; i++) await Task.Delay(20); if (typing) r = "busy"; else { typing = true; try { r = await Type(a[1], a[2], a[3], a.Length == 5); } catch (Exception) { r = "fail"; } typing = false; } Say("typed|" + a[1] + "|" + r + "|" + Title(last)); }
    // any barcode, as it is (the phone as a plain scanner). It comes and goes back in %-writing, because a barcode may hold a |
    else if (a[0] == "raw" && a.Length == 4) { string r, v = ""; try { v = Uri.UnescapeDataString(a[1]); } catch (Exception) {} for (int i = 0; i < 300 && typing; i++) await Task.Delay(20); if (typing) r = "busy"; else { typing = true; try { r = await Type(v, a[2], a[3], false, a[1]); } catch (Exception) { r = "fail"; } typing = false; } Say("typed|" + a[1] + "|" + r + "|" + Title(last)); }
    else if (a[0] == "back") Back();
    else if (a[0] == "theme") { int d = a.Length > 1 && a[1] == "dark" ? 1 : 0; try { DwmSetWindowAttribute(Handle, 20, ref d, 4); } catch (Exception) {} }   // the title bar as dark or light as the page
    else if (a[0] == "hello") { if (!Program.Shown) { Program.Shown = true; Program.Step(null); try { File.WriteAllText(Program.OkFile, "1"); } catch (Exception) {} Task no = Task.Run(delegate { string q = Program.Event(); if (q != "") Program.Log("Windows wrote: " + q); }); } told = null; run = IntPtr.Zero; Listen(false); Started(); }
    else if (a[0] == "auto" && a.Length == 2) Say("auto|" + (Auto(a[1]) ? "on" : "off"));
    else if (a[0] == "key" && a.Length == 2) { UnregisterHotKey(Handle, 1); Say("key|" + (a[1] == "none" || (a[1] == "ctrlaltp" ? RegisterHotKey(Handle, 1, 0x4003, 0x50) : RegisterHotKey(Handle, 1, 0x4000, 0x13)) ? "ok" : "busy")); }
    else if (a[0] == "update") await Update_();
    else if (a[0] == "run" && a.Length == 2) { if (a[1] == "on") Say(await RunOn()); else { halt = true; if (a[1] == "off") { run = IntPtr.Zero; Listen(false); } } }
    else if (a[0] == "item" && a.Length == 4) { string[] r; try { r = await Item(a[1], a[2], a[3]); } catch (Exception) { r = new string[] { "blocked", "" }; } Say("item|" + a[1] + "|" + r[0] + "|" + r[1]); }
    else if (a[0] == "admin") { ProcessStartInfo p = new ProcessStartInfo(Application.ExecutablePath, "--again" + Extra()); p.Verb = "runas"; p.UseShellExecute = true; try { Process.Start(p); Close(); } catch (Exception) {} }
  }
  // starts with Windows, only for this Windows user, and only when the person switched it on (the same place where other programs put it, seen in the Task Manager under Startup)
  static bool Auto(string w) {
    try { using (RegistryKey k = Registry.CurrentUser.CreateSubKey("Software\\Microsoft\\Windows\\CurrentVersion\\Run")) {
      if (w == "on") k.SetValue("GoWelMart Scanner", "\"" + Exe + "\""); else if (w == "off") k.DeleteValue("GoWelMart Scanner", false); object v = k.GetValue("GoWelMart Scanner"); return v != null && v.ToString().IndexOf(Exe, StringComparison.OrdinalIgnoreCase) >= 0; } } catch (Exception) { return false; }
  }
  // ---- new versions ---- scanner/version.json of our own site names the version, the file's SHA-256 and a signature. The private key is in no repository, so nobody who can only change the site can put another program on this PC
  const string Key = "<RSAKeyValue><Modulus>nK6M1h1Ab4u80U9pioqbVHBNUGowfBw0lxOG73+Vc3mk7mykrKpBcBER28ZnfueIYoGB0OUnejZmXf3iYX5shv8Mb0pKxax0KaqYPh+MdcWGw/Mac9Y41ZTX6GMkkPjknqkoaCVGvcGnXbgCitaiIxziwz5w4C8HzMfsWx7zzHZT7ha7MzxSeh9RzP5OeBSVEMxQk1uf3aOiqn+oOYdh+q7Ff0/FPwX9Z8Jo+PHekbts0z2EoRO/Reh1LM6W6bOocEATuw6wMv29AAxHTWoocDfLf9fS85SJDbXHCtnMOCYSEpUEYlr3Qs86L89MdVKU+WzzBOwel7vaqz9wAsfiQ1yXxY8cvM6h52L5JT6zX7DJefy4MxUn+5zEhN6pfywvmjEauT8hYyo06umguwtNIbjacGQ80wBrcINEmNlNau/A5YJ3pYj2MWkUr+jjeVMjL0tFkS1Ov7SSk1Zx8FGL73WTDLuobxTpVYZjX5KhtJdv8LzKwP2+v9jlrFoatoqL</Modulus><Exponent>AQAB</Exponent></RSAKeyValue>"; const string Up = "GoWelMartScannerUp";
  DateTime looked = DateTime.MinValue; static string Exe { get { return Application.ExecutablePath; } } string BadFile { get { return Path.Combine(Program.Folder, "bad.txt"); } }
  async void Started() {
    EventWaitHandle up; if (EventWaitHandle.TryOpenExisting(Up, out up)) using (up) up.Set();                                                                            // tells the old version that the new one works
    if (Program.News != null) { Say(Program.News); Program.News = null; }
    await Look(); for (int i = 0; i < 20 && File.Exists(Exe + ".old"); i++) { try { File.Delete(Exe + ".old"); } catch (Exception) {} await Task.Delay(1000); }
  }
  static async Task<byte[]> Get(string u, int seconds) { using (WebClient w = new WebClient()) { w.Headers["Cache-Control"] = "no-cache"; Task<byte[]> t = w.DownloadDataTaskAsync(u); if (await Task.WhenAny(t, Task.Delay(seconds * 1000)) != t) { w.CancelAsync(); Task no = t.ContinueWith(x => x.Exception); throw new TimeoutException(); } return await t; } }
  string From(string f) { return new Uri(new Uri(page), "../scanner/" + f).ToString(); }
  async Task<string[]> Newest() {
    string j = Encoding.UTF8.GetString(await Get(From("version.json?t=" + DateTime.UtcNow.Ticks), 20)); Match v = Regex.Match(j, "\"v\": ?\"(\\d{1,3}\\.\\d{1,3})\""), h = Regex.Match(j, "\"sha\": ?\"([0-9a-f]{64})\""), s = Regex.Match(j, "\"sig\": ?\"([0-9A-Za-z+/=]{100,1000})\"");
    if (!v.Success || !h.Success || !s.Success) return null; Version o = Assembly.GetExecutingAssembly().GetName().Version; return new Version(v.Groups[1].Value) > new Version(o.Major, o.Minor) ? new string[] { v.Groups[1].Value, h.Groups[1].Value, s.Groups[1].Value } : null;
  }
  async Task Look() { looked = DateTime.UtcNow; try { string[] n = await Newest(); if (n == null) return; string bad = ""; try { bad = File.ReadAllText(BadFile); } catch (Exception) {} Say("update|" + n[0] + "|" + (bad == n[0] ? "hand" : "")); } catch (Exception) {} }
  async Task Update_() {
    if (typing || run != IntPtr.Zero) { Say("updating|busy"); return; } typing = true; string old = Exe + ".old", fresh = Exe + ".new", r = "net";          // typing = true: nothing is typed while the program is exchanged
    try {
      Say("updating|load"); string[] n = await Newest(); if (n == null) { r = "none"; throw new InvalidOperationException(); }
      byte[] b = await Get(From("GoWelMart-Scanner.exe?v=" + n[0]), 180); r = "check"; string sha; using (SHA256 h = SHA256.Create()) sha = BitConverter.ToString(h.ComputeHash(b)).Replace("-", "").ToLowerInvariant();
      string key = page == Program.Page ? Key : File.ReadAllText(Path.Combine(Program.Folder, "testkey.xml"));                                                                          // another key only for the test with a page of this PC itself
      using (RSACryptoServiceProvider k = new RSACryptoServiceProvider()) { k.PersistKeyInCsp = false; k.FromXmlString(key); if (sha != n[1] || !k.VerifyData(Encoding.UTF8.GetBytes(n[0] + "|" + sha), "SHA256", Convert.FromBase64String(n[2]))) throw new InvalidDataException(); }
      r = "folder"; File.WriteAllBytes(fresh, b); FileVersionInfo i = FileVersionInfo.GetVersionInfo(fresh); if (i.FileMajorPart + "." + i.FileMinorPart != n[0]) { r = "check"; throw new InvalidDataException(); }
      if (File.Exists(old)) File.Delete(old); File.Move(Exe, old); try { File.Move(fresh, Exe); } catch (Exception) { File.Move(old, Exe); throw; }
      await Swap(n[0], old); return;
    } catch (Exception) { try { File.Delete(fresh); } catch (Exception) {} }
    typing = false; Say("updating|" + r);
  }
  // the new file is in its place. This old version waits, invisible, until the new one shows its page; if that does not happen, the old file comes back and is started again
  async Task Swap(string v, string old) {
    string exe = Exe; bool ok = false; Process p = null; clock.Stop(); if (ch == null && WindowState == FormWindowState.Normal) Place();
    using (EventWaitHandle up = new EventWaitHandle(false, EventResetMode.ManualReset, Up)) {
      Hide(); if (ch != null) { Chrome c = ch; c.Gone = null; await c.CloseWait(); } else { Controls.Remove(web); web.Dispose(); } try { Program.One.ReleaseMutex(); } catch (ApplicationException) {}
      try { p = Process.Start(exe, "--again --updated=" + v + Extra()); for (int i = 0; i < 300 && !ok && !p.HasExited; i++) ok = await Task.Run(delegate { return up.WaitOne(200); }); } catch (Exception) {}
    }
    if (!ok) {
      try { if (p != null && !p.HasExited) { p.Kill(); p.WaitForExit(5000); } } catch (Exception) {}
      try { File.WriteAllText(BadFile, v); } catch (Exception) {}
      for (int i = 0; i < 20; i++) { try { if (File.Exists(old)) { File.Delete(exe); File.Move(old, exe); } break; } catch (Exception) {} await Task.Delay(500); }
      try { Process.Start(File.Exists(exe) ? exe : old, "--again --failed=" + v + Extra()); } catch (Exception) {}
    }
    Application.Exit();
  }
  void Place() { Rectangle b = Bounds; try { File.WriteAllText(PosFile, b.X + "," + b.Y + "," + b.Width + "," + b.Height); } catch (Exception) {} }
  void Say(string t) { if (ch != null) { ch.Say(t); return; } try { if (web != null && web.CoreWebView2 != null) web.CoreWebView2.PostWebMessageAsString(t); } catch (Exception) {} }

  // ---- the program that gets the number ---- the last active window that is not this one
  void Watch() {
    if (ch != null) { Rectangle b = ch.Place(); if (b.Width > 0 && b != Bounds) { MinimumSize = Size.Empty; Bounds = b; Place(); } }
    if (looked != DateTime.MinValue && (DateTime.UtcNow - looked).TotalHours > 3 && run == IntPtr.Zero) { Task no = Look(); }
    IntPtr h = GetForegroundWindow(); uint pid; if (h != IntPtr.Zero) { GetWindowThreadProcessId(h, out pid); if (pid != Me && !(ch != null && pid == ch.Pid) && !Shell(h)) last = h; }
    if (last != IntPtr.Zero && !IsWindow(last)) last = IntPtr.Zero; string t = "win|" + Title(last) + "|" + (last != IntPtr.Zero && Higher(last) ? "admin" : ""); if (t != told && (ch != null || web != null && web.CoreWebView2 != null)) { told = t; Say(t); }
  }
  static bool Shell(IntPtr h) { StringBuilder b = new StringBuilder(64); GetClassName(h, b, 64); string c = b.ToString(); return c == "Shell_TrayWnd" || c == "Shell_SecondaryTrayWnd" || c == "Progman" || c == "WorkerW" || c == "MultitaskingViewFrame" || c == "XamlExplorerHostIslandWindow" || c == "ForegroundStaging" || c == "NotifyIconOverflowWindow"; }
  static string Title(IntPtr h) { if (h == IntPtr.Zero) return ""; StringBuilder b = new StringBuilder(200); GetWindowText(h, b, 200); return b.ToString().Replace('|', ' '); }
  bool Mine() { uint pid; GetWindowThreadProcessId(GetForegroundWindow(), out pid); return pid == Me || ch != null && pid == ch.Pid; }
  // Windows sometimes refuses to hand the front to another window (its icon only blinks), unless the last key came from this program: then a key without any meaning is sent first
  void Back() { if (last == IntPtr.Zero || !IsWindow(last) || !Mine()) return; SetForegroundWindow(last); if (!Mine()) return; INPUT[] a = { One(0xE8, false, '\0'), One(0xE8, true, '\0') }; SendInput(2, a, Marshal.SizeOf(typeof(INPUT))); SetForegroundWindow(last); }

  async Task<string> Type(string n, string end, string slow, bool sn, string raw = null) {
    string id = raw ?? n; if (!(raw != null ? Regex.IsMatch(n, "^[^\\x00-\\x1f\\x7f-\\x9f\\u2028\\u2029]{1,300}\\z") : sn ? Regex.IsMatch(n, "^[0-9A-Za-z][0-9A-Za-z/_.\\-]{3,39}$") : Imei(n))) return "bad"; if (Mine()) { Back(); for (int i = 0; i < 20 && Mine(); i++) await Task.Delay(25); await Task.Delay(60); }
    Watch(); IntPtr to = last; if (to == IntPtr.Zero || GetForegroundWindow() != to) return "nowin"; if (Higher(to)) return "admin";
    if (Box(to)) { Guard(IntPtr.Zero, to, id); return "box"; }                                                                                         // a message is open: the digits would be lost in it
    if ((DateTime.UtcNow - typed).TotalMilliseconds < 1500) for (int i = 0; i < 40 && !await Quick(to); i++) await Task.Delay(20);                     // two numbers close together: the second one only when the program has worked off the first
    if (Box(GetForegroundWindow())) { Guard(to, GetForegroundWindow(), id); return "box"; }
    for (int i = 0; i < 60 && Held(); i++) await Task.Delay(25); if (Held()) return "held";                                                          // somebody holds Ctrl, Alt, Shift or Windows: digits would be commands
    int ms; if (!int.TryParse(slow, out ms) || ms < 0 || ms > 200) ms = 0; string k = n + (end == "enter" ? "\r" : end == "tab" ? "\t" : "");
    uint pid; IntPtr lay = GetKeyboardLayout(GetWindowThreadProcessId(to, out pid));
    if (ms == 0) { if (GetForegroundWindow() != to) return "left"; if (!Keys(k, lay)) return "blocked"; typed = DateTime.UtcNow; Guard(to, IntPtr.Zero, id); return "ok"; }                                                       // all in one go: what the person types meanwhile can't get between the digits
    foreach (char c in k) { for (int i = 0; i < 60 && Held(); i++) await Task.Delay(25); if (Held() || GetForegroundWindow() != to) return "left"; if (!Keys(c.ToString(), lay)) return "blocked"; await Task.Delay(ms); }
    typed = DateTime.UtcNow; Guard(to, IntPtr.Zero, id); return "ok";
  }
  // ---- a message of Gofrugal ---- (juhain, 2 Jan 2027: the same IMEI again shows an error, and somebody has to press OK). Looked for after the typing, for 2.5 seconds, so it costs no scan any time. While it is open nothing is typed
  DateTime typed = DateTime.MinValue; int round = 0;
  async void Guard(IntPtr to, IntPtr open, string n) {
    int me = ++round; IntPtr h = open;
    try {
      if (h == IntPtr.Zero) for (int i = 0; i < 60 && h == IntPtr.Zero; i++) { await Task.Delay(40); if (me != round) return; IntPtr f = GetForegroundWindow(); if (f != to && f != IntPtr.Zero && Same(f, to) && Box(f)) h = f; }
      if (h == IntPtr.Zero) return; if (open == IntPtr.Zero) Say("box|" + n + "|" + Title(h) + "|" + await Task.Run(delegate { return Words(h); }));
      while (IsWindow(h) && IsWindowVisible(h)) { await Task.Delay(50); if (me != round) return; }
      bool back = false; for (int i = 0; i < 1200 && !back; i++) { IntPtr f = GetForegroundWindow(); if (to == IntPtr.Zero ? f != IntPtr.Zero && !Mine() && !Box(f) : f == to) { back = true; break; } await Task.Delay(50); if (me != round) return; }
      await Task.Delay(150); if (me == round && back) { Watch(); Say("boxgone"); }          // the person went to another program meanwhile: then only a press on Type goes on
    } catch (Exception) {}
  }
  static bool Same(IntPtr a, IntPtr b) { uint p, q; GetWindowThreadProcessId(a, out p); GetWindowThreadProcessId(b, out q); return p == q; }
  static Task<bool> Quick(IntPtr h) { return Task.Run(delegate { IntPtr q; return SendMessageTimeout(h, 0, IntPtr.Zero, IntPtr.Zero, 0, 60, out q) != IntPtr.Zero; }); }
  // a message box: Windows' own one, or a small window of the program that belongs to another one and has a button and no field under the cursor
  static bool Box(IntPtr h) {
    if (h == IntPtr.Zero) return false; StringBuilder b = new StringBuilder(64); GetClassName(h, b, 64); bool own = b.ToString() == "#32770"; if (!own && GetWindow(h, 4) == IntPtr.Zero) return false;
    uint pid; GUI g = new GUI(); g.size = Marshal.SizeOf(typeof(GUI)); if (!GetGUIThreadInfo(GetWindowThreadProcessId(h, out pid), ref g) || g.focus == IntPtr.Zero) return false; b = new StringBuilder(64); GetClassName(g.focus, b, 64); return b.ToString().IndexOf("button", StringComparison.OrdinalIgnoreCase) >= 0 || b.ToString().IndexOf("btn", StringComparison.OrdinalIgnoreCase) >= 0;
  }
  static string Words(IntPtr h) {
    string best = ""; EnumChildWindows(h, delegate(IntPtr c, IntPtr l) { StringBuilder k = new StringBuilder(64); GetClassName(c, k, 64); if (k.ToString().IndexOf("static", StringComparison.OrdinalIgnoreCase) < 0 && k.ToString().IndexOf("label", StringComparison.OrdinalIgnoreCase) < 0) return true;
      StringBuilder t = new StringBuilder(300); IntPtr q; if (SendMessageTimeout(c, 0x0D, (IntPtr)300, t, 2, 200, out q) != IntPtr.Zero && t.Length > best.Length) best = t.ToString(); return true; }, IntPtr.Zero);
    return Regex.Replace(best, "[\\s|]+", " ").Trim();
  }
  // ---- a list, one number after another ---- only into the window that was active at the start. It stops when another window comes up (a message of Gofrugal), or when the person uses the keyboard or a mouse button
  IntPtr run = IntPtr.Zero; bool used = false, halt = false;
  async Task<string> RunOn() {
    Back(); for (int i = 0; i < 20 && Mine(); i++) await Task.Delay(25); Watch(); IntPtr to = last; if (to == IntPtr.Zero || Mine() || GetForegroundWindow() != to) return "run|no|";
    if (Higher(to)) return "run|admin|" + Title(to); Listen(true); await Task.Delay(250); run = to; used = halt = false; return "run|ok|" + Title(to);
  }
  async Task<string[]> Item(string v, string end, string pause) {
    if (run == IntPtr.Zero || !Regex.IsMatch(v, "^[0-9A-Za-z][0-9A-Za-z/_.\\-]{3,39}$")) return new string[] { "bad", "" }; if (halt) return new string[] { "you", "" }; if (GetForegroundWindow() != run) return Other("prewin"); if (used) return new string[] { "prekey", "" }; if (Held()) return new string[] { "held", "" };
    int ms; if (!int.TryParse(pause, out ms) || ms < 50 || ms > 10000) ms = 1000; uint pid; if (!Keys(v + (end == "enter" ? "\r" : end == "tab" ? "\t" : ""), GetKeyboardLayout(GetWindowThreadProcessId(run, out pid)))) return new string[] { "blocked", "" };
    // the next number only when the program has worked off this one: it has to answer quickly for 250 ms without a break, and then the pause. A busy Gofrugal that gets numbers in advance can lose one, or an error message would swallow them
    Stopwatch all = Stopwatch.StartNew(), calm = Stopwatch.StartNew(); IntPtr to = run;
    while (calm.ElapsedMilliseconds < ms + 250) {
      await Task.Delay(20); IntPtr q; bool quick = await Task.Run(delegate { return SendMessageTimeout(to, 0, IntPtr.Zero, IntPtr.Zero, 0, 60, out q) != IntPtr.Zero; });
      if (GetForegroundWindow() != to) return Other("win"); if (used) return new string[] { "key", "" }; if (!quick) { calm.Restart(); if (all.ElapsedMilliseconds > 30000) return new string[] { "slow", "" }; }
    }
    return new string[] { "ok", "" };
  }
  string[] Other(string r) { IntPtr h = GetForegroundWindow(); return new string[] { used && Mine() ? r.Replace("win", "key") : r, Mine() ? "" : Title(h) }; }
  // the keyboard and mouse of the person, heard only while a list is typed. Nothing is kept: only "a key was used"
  void Listen(bool on) { RAWDEV[] d = new RAWDEV[2]; for (int i = 0; i < 2; i++) { d[i].page = 1; d[i].usage = (ushort)(i == 0 ? 6 : 2); d[i].flags = on ? 0x100u : 1u; d[i].h = on ? Handle : IntPtr.Zero; } RegisterRawInputDevices(d, 2, (uint)Marshal.SizeOf(typeof(RAWDEV))); }
  void Used(IntPtr l) {
    uint n = 128; IntPtr b = Marshal.AllocHGlobal(128); try { if ((int)GetRawInputData(l, 0x10000003, b, ref n, 16) <= 0) return; int t = Marshal.ReadInt32(b);          // 32-bit program: the head is 16 bytes
      if (t == 1) { int m = Marshal.ReadInt32(b, 24); if ((m == 0x100 || m == 0x104) && Marshal.ReadInt32(b, 28) != Mark) used = true; } else if (t == 0 && Marshal.ReadInt16(b, 20) != 0) used = true; } finally { Marshal.FreeHGlobal(b); }
  }
  const int Mark = 0x47574D;                                                                                                                                                // on every key this program types, to tell them from the person's
  static bool Imei(string s) { if (!Regex.IsMatch(s, "^[0-9]{15}$")) return false; int a = 0; for (int i = 0; i < 15; i++) { int d = s[14 - i] - '0'; if (i % 2 == 1) { d *= 2; if (d > 9) d -= 9; } a += d; } return a % 10 == 0; }
  static bool Held() { foreach (int k in new int[] { 0x10, 0x11, 0x12, 0x5B, 0x5C }) if ((GetAsyncKeyState(k) & 0x8000) != 0) return true; return false; }
  // each key down and up, with the scan code of a real keyboard. A keyboard layout that has no plain digits on those keys (French, some Indian ones) gets the digit itself
  static bool Keys(string k, IntPtr lay) {
    List<INPUT> a = new List<INPUT>(); bool caps = (GetKeyState(0x14) & 1) != 0;
    foreach (char c in k) { short s = VkKeyScanEx(c, lay); bool letter = char.IsLetter(c), plain = c == '\r' || c == '\t' || (c >= '0' && c <= '9' && s == c) || (!letter && s > 0 && s < 256 && (MapVirtualKeyEx((uint)(s & 255), 2, lay) & 0x80000000) == 0) || (letter && !caps && s > 0 && s < 512), shift = plain && c != '\r' && c != '\t' && s > 255; ushort v = plain ? (ushort)(c == '\r' || c == '\t' ? c : s & 255) : (ushort)0;
      if (shift) a.Add(One(0x10, false, '\0')); a.Add(One(v, false, c)); a.Add(One(v, true, c)); if (shift) a.Add(One(0x10, true, '\0')); }
    return SendInput((uint)a.Count, a.ToArray(), Marshal.SizeOf(typeof(INPUT))) == a.Count;
  }
  static INPUT One(ushort v, bool up, char c) { INPUT i = new INPUT(); i.type = 1; i.k.wVk = v; i.k.wScan = v != 0 ? (ushort)MapVirtualKey(v, 0) : c; i.k.dwFlags = (up ? 2u : 0u) | (v != 0 ? 0u : 4u); i.k.extra = (IntPtr)Mark; return i; }
  // does that window belong to a program that was started as administrator, and this one was not? Windows swallows typed keys then
  static readonly Dictionary<uint, bool> high = new Dictionary<uint, bool>();
  static bool Higher(IntPtr h) { uint pid; GetWindowThreadProcessId(h, out pid); bool r; if (high.TryGetValue(pid, out r)) return r; r = Level(pid) > Level(Me); if (high.Count > 200) high.Clear(); high[pid] = r; return r; }
  static int Level(uint pid) {
    IntPtr p = OpenProcess(0x1000, false, pid), t; if (p == IntPtr.Zero) return 0;
    try { if (!OpenProcessToken(p, 8, out t)) return Marshal.GetLastWin32Error() == 5 ? 0x3000 : 0; IntPtr b = Marshal.AllocHGlobal(256); try { uint n; if (!GetTokenInformation(t, 25, b, 256, out n)) return 0; IntPtr sid = Marshal.ReadIntPtr(b); return Marshal.ReadInt32(sid, 8); } finally { CloseHandle(t); Marshal.FreeHGlobal(b); } } finally { CloseHandle(p); }
  }

  [StructLayout(LayoutKind.Sequential)] struct KEYS { public ushort wVk, wScan; public uint dwFlags, time; public IntPtr extra; public uint pad1, pad2; }
  [StructLayout(LayoutKind.Sequential)] struct INPUT { public uint type; public KEYS k; }
  [DllImport("user32.dll", SetLastError = true)] static extern uint SendInput(uint n, INPUT[] a, int size);
  [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr h, int a, ref int v, int n);
  [StructLayout(LayoutKind.Sequential)] struct RAWDEV { public ushort page, usage; public uint flags; public IntPtr h; }
  [DllImport("user32.dll", SetLastError = true)] static extern bool RegisterRawInputDevices(RAWDEV[] d, uint n, uint size);
  [DllImport("user32.dll")] static extern uint GetRawInputData(IntPtr h, uint c, IntPtr b, ref uint size, uint head);
  [DllImport("user32.dll")] static extern IntPtr SendMessageTimeout(IntPtr h, uint m, IntPtr w, IntPtr l, uint f, uint ms, out IntPtr r);
  delegate bool Each(IntPtr h, IntPtr l);
  [StructLayout(LayoutKind.Sequential)] struct GUI { public int size, flags; public IntPtr active, focus, capture, menu, move, caret; public int l, t, r, b; }
  [DllImport("user32.dll")] static extern bool GetGUIThreadInfo(uint thread, ref GUI g);
  [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint c);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool EnumChildWindows(IntPtr h, Each e, IntPtr l);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr SendMessageTimeout(IntPtr h, uint m, IntPtr w, StringBuilder l, uint f, uint ms, out IntPtr r);
  [DllImport("user32.dll", SetLastError = true)] static extern bool RegisterHotKey(IntPtr h, int id, uint mods, uint key);
  [DllImport("user32.dll")] static extern bool UnregisterHotKey(IntPtr h, int id);
  [DllImport("user32.dll")] static extern short GetKeyState(int k);
  [DllImport("user32.dll")] static extern IntPtr GetKeyboardLayout(uint thread);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern short VkKeyScanEx(char c, IntPtr lay);
  [DllImport("user32.dll")] static extern uint MapVirtualKey(uint c, uint t);
  [DllImport("user32.dll")] static extern uint MapVirtualKeyEx(uint c, uint t, IntPtr lay);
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
  [DllImport("advapi32.dll", SetLastError = true)] static extern bool GetTokenInformation(IntPtr t, int c, IntPtr v, uint n, out uint r);
}
