# Types into real windows, a made-up IMEI window and Notepad, with the program on top. Made-up numbers. Anything wrong ends with an error
param([string]$exe, [string]$site, [string]$next, [string]$broken)
$ErrorActionPreference = 'Stop'; $D = Join-Path $env:TEMP 'gwtest'; New-Item -ItemType Directory -Force $D | Out-Null
Add-Type -AssemblyName System.Windows.Forms, System.Drawing, UIAutomationClient, UIAutomationTypes
Add-Type @'
using System; using System.Text; using System.Runtime.InteropServices;
public static class U {
 [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow(); [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h); [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr h, int i); [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
 [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder b, int n); [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern IntPtr FindWindow(string c, string t); [DllImport("user32.dll")] static extern void keybd_event(byte v, byte s, uint f, UIntPtr e);
 [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern IntPtr FindWindowEx(IntPtr p, IntPtr a, string c, string t); [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern IntPtr SendMessage(IntPtr h, uint m, IntPtr w, StringBuilder l);
 public static string Edit(IntPtr p){ var b = new StringBuilder(2000); IntPtr h = FindWindowEx(p, IntPtr.Zero, "Edit", null); if (h != IntPtr.Zero) SendMessage(h, 0x0D, (IntPtr)2000, b); return b.ToString(); }   // the text of the older Notepad
 [DllImport("user32.dll")] public static extern IntPtr LoadKeyboardLayout(string n, uint f); [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l); [DllImport("user32.dll")] public static extern bool SystemParametersInfo(uint a, int b, IntPtr c, uint d); [DllImport("ntdll.dll")] public static extern int NtSuspendProcess(IntPtr h); [DllImport("ntdll.dll")] public static extern int NtResumeProcess(IntPtr h); [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
 [StructLayout(LayoutKind.Sequential)] public struct R { public int l, t, r, b; } [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out R r); public static string Rect(IntPtr h){ R r; GetWindowRect(h, out r); return r.l + "," + r.t + " " + (r.r - r.l) + "x" + (r.b - r.t); }
 [DllImport("user32.dll")] static extern void mouse_event(uint f, int x, int y, uint d, UIntPtr e); [DllImport("user32.dll")] static extern bool SetCursorPos(int x, int y); public static void Click(int x, int y){ SetCursorPos(x, y); System.Threading.Thread.Sleep(30); mouse_event(2,0,0,0,UIntPtr.Zero); System.Threading.Thread.Sleep(40); mouse_event(4,0,0,0,UIntPtr.Zero); }
 public static void K(byte v, bool up){ keybd_event(v, 0, up ? 2u : 0u, UIntPtr.Zero); }
 public static IntPtr Find(string t){ return FindWindow(null, t); } public static string Title(){ var b = new StringBuilder(300); GetWindowText(GetForegroundWindow(), b, 300); return b.ToString(); }
 public static void Front(IntPtr h){ keybd_event(0x87,0,0,UIntPtr.Zero); keybd_event(0x87,0,2,UIntPtr.Zero); SetForegroundWindow(h); }   // a key press first, so that Windows lets another window come to the front
}
'@
$script:bad = 0; function Ok($t, $c, $x) { if ($c) { Write-Host "ok   $t" } else { Write-Host "FAIL $t : $x"; $script:bad++ } }
function Wait($f, $s = 10) { $e = (Get-Date).AddSeconds($s); while ((Get-Date) -lt $e) { if (& $f) { return $true }; Start-Sleep -Milliseconds 50 }; return $false }
function Shot($n) { try { $r = [Windows.Forms.Screen]::PrimaryScreen.Bounds; $b = New-Object Drawing.Bitmap $r.Width, $r.Height; $g = [Drawing.Graphics]::FromImage($b); $g.CopyFromScreen(0, 0, 0, 0, $b.Size); $b.Save("$D\$n.png"); $g.Dispose(); $b.Dispose() } catch { Write-Host "no picture $n" } }
function Im($n) { $s = '86990001' + ([int]$n).ToString('000000'); $a = 0; for ($i = 0; $i -lt 14; $i++) { $q = [int][string]$s[13 - $i]; if ($i % 2 -eq 0) { $q *= 2; if ($q -gt 9) { $q -= 9 } }; $a += $q }; "$s$((10 - $a % 10) % 10)" }
function Send($o) { [IO.File]::AppendAllText("$D\say.txt", (ConvertTo-Json -Compress $o) + "`n") }
function Box($b, $im, $w, $r) { Send ([ordered]@{ t = 'box'; b = $b; s = 1; nm = 'TESTPHONE A7 5G'; v = '4/64'; c = 'MIST BLUE'; im = $im; w = $w; d = 0; r = @($r) }) }
function List { ,@([IO.File]::ReadAllLines("$D\list.txt") | Where-Object { $_ }) }
function Front($h) { for ($i = 0; $i -lt 20 -and [U]::GetForegroundWindow() -ne $h; $i++) { [U]::Front($h); Start-Sleep -Milliseconds 150 }; Start-Sleep -Milliseconds 500 }
'say', 'list' | ForEach-Object { [IO.File]::WriteAllText("$D\$_.txt", '') }
# a field that Enter empties into a list, as an IMEI window does
Set-Content "$D\field.ps1" @"
Add-Type -AssemblyName System.Windows.Forms; `$f = New-Object Windows.Forms.Form; `$f.Text = 'Made-up IMEI window'; `$f.Left = 40; `$f.Top = 40; `$f.StartPosition = 'Manual'; `$t = New-Object Windows.Forms.TextBox; `$t.Dock = 'Top'; `$l = New-Object Windows.Forms.ListBox; `$l.Dock = 'Fill'; `$f.Controls.Add(`$l); `$f.Controls.Add(`$t)
`$t.Add_KeyDown({ if (`$_.KeyCode -eq 'Enter') { [IO.File]::AppendAllText('$D\list.txt', `$t.Text + "``n"); [void]`$l.Items.Add(`$t.Text); `$t.Text = ''; `$_.SuppressKeyPress = `$true } }); `$f.Add_Shown({ `$t.Focus() }); [void]`$f.ShowDialog()
"@
$first = "$D\first.exe"; Copy-Item $exe $first -Force; $ids = @(); $ids += Start-Process node -ArgumentList 'scanner/test/server.mjs', $site, $D -PassThru -NoNewWindow; Start-Sleep 1
# ---- something is missing on the PC ---- the program has to say it, never just vanish
function Told($t, $want, $prep, $undo) {
  & $prep; $p = Start-Process $exe -ArgumentList 'http://localhost:8123/qc/pc.html' -PassThru; $script:msg = ''
  $g = Wait { foreach ($w in [Windows.Automation.AutomationElement]::RootElement.FindAll('Children', (New-Object Windows.Automation.PropertyCondition([Windows.Automation.AutomationElement]::ProcessIdProperty, $p.Id)))) { $script:msg = @($w.FindAll('Subtree', [Windows.Automation.Condition]::TrueCondition) | ForEach-Object { $_.Current.Name }) -join ' ' }; $script:msg -match $want } 40
  Shot "0-$t"; Ok "start fault, $t`: says it" $g "closed $($p.HasExited), '$($script:msg)'"; Write-Host "     $($script:msg)"; Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue; Start-Sleep 1; & $undo
}
$gf = "$env:LOCALAPPDATA\GoWelMart Scanner"; New-Item -ItemType Directory -Force "$D\nobrowser" | Out-Null
Told 'no WebView2' 'WebView2' { $env:WEBVIEW2_BROWSER_EXECUTABLE_FOLDER = "$D\nobrowser" } { Remove-Item Env:WEBVIEW2_BROWSER_EXECUTABLE_FOLDER }
Ok 'start fault: written into log.txt' ((Get-Content "$gf\log.txt" -Raw -ErrorAction SilentlyContinue) -match 'browser part') 'no log'; Get-Content "$gf\log.txt" -TotalCount 2 -ErrorAction SilentlyContinue | ForEach-Object { Write-Host "     $_" }
Told 'folder not usable' 'could not start on this PC' { Remove-Item $gf -Recurse -Force -ErrorAction SilentlyContinue; Set-Content $gf 'x' } { Remove-Item $gf -Force }
$app = Start-Process $exe -ArgumentList 'http://localhost:8123/qc/pc.html' -PassThru; $ids += $app
# first start: the private link is asked for. Pasted by keyboard, as a person does
Start-Sleep 7; $app.Refresh(); $aw = $app.MainWindowHandle; Shot '1-first-start'
if ($aw -eq [IntPtr]::Zero) { Ok 'program started' $false "$($app.HasExited)"; exit 1 }
Front $aw; $root = [Windows.Automation.AutomationElement]::FromHandle($aw); $pc = { param($n) New-Object Windows.Automation.PropertyCondition([Windows.Automation.AutomationElement]::NameProperty, $n) }
[void](Wait { $script:lf = $root.FindFirst('Descendants', (& $pc 'Private link')); $script:lf } 15); Ok 'asks for the private link' ($null -ne $lf) 'no field'
if ($lf) { $lf.SetFocus(); Start-Sleep -Milliseconds 300; [Windows.Forms.SendKeys]::SendWait('https://x/qc/pc.html{#}AKfycbTESTTESTTESTTEST.' + ('a' * 40)); Start-Sleep -Milliseconds 400; $root.FindFirst('Descendants', (& $pc 'Connect')).GetCurrentPattern([Windows.Automation.InvokePattern]::Pattern).Invoke() }
Start-Sleep 3; Shot '2-code'; $ids += Start-Process node -ArgumentList 'scanner/test/phone.mjs', $D -PassThru -NoNewWindow
Ok 'phone and program are connected directly' (Wait { Test-Path "$D\up.txt" } 60) 'no connection'
$ids += Start-Process powershell -ArgumentList '-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', "$D\field.ps1" -PassThru
[void](Wait { $script:fw = [U]::Find('Made-up IMEI window'); $script:fw -ne [IntPtr]::Zero } 20); [void][U]::ShowWindow($fw, 5); Front $fw
Ok 'program window is on top of all' (([U]::GetWindowLong($aw, -20) -band 8) -ne 0) 'not topmost'; Ok 'made-up IMEI window is active' ([U]::GetForegroundWindow() -eq $fw) ([U]::Title())
$a, $c, $e, $g = 101, 202, 303, 404 | ForEach-Object { Im $_ }
$t0 = Get-Date; Box 'b1' $a 1 $a; $r = Wait { (List).Count -ge 1 }; $ms = [int]((Get-Date) - $t0).TotalMilliseconds; Ok "IMEI and Enter typed, $ms ms after the phone had it" ($r -and (List)[0] -eq $a) "$(List)"; Ok 'the IMEI window kept the focus' ([U]::GetForegroundWindow() -eq $fw) ([U]::Title()); Start-Sleep 1; Shot '3-typed'
Box 'b1' $a 1 $a; Start-Sleep 1; Ok 'more read of the same box: typed once' ((List).Count -eq 1) "$(List)"
Box 'b2' '' 0 $c; Start-Sleep 1; Ok 'IMEI not decided: nothing typed' ((List).Count -eq 1) "$(List)"; Shot '4-not-decided'
Box 'b2' $c 2 $c; [void](Wait { (List).Count -ge 2 } 5); Ok 'after Use IMEI 2: typed' ((List).Count -eq 2 -and (List)[1] -eq $c) "$(List)"; Shot '5-imei2'
Box 'b1n' $a 1 $a; Start-Sleep 1; Ok 'same number again with Repeat OFF: ignored' ((List).Count -eq 2) "$(List)"
Box 'b3' ($e.Substring(0, 14) + (([int][string]$e[14] + 1) % 10)) 1 $e; Start-Sleep 1; Ok 'wrong check digit: nothing typed' ((List).Count -eq 2) "$(List)"
[void][U]::ShowWindow($aw, 6); Front $fw; Start-Sleep 1; Box 'b4' $e 1 $e; [void](Wait { (List).Count -ge 3 } 6); Ok 'program minimised: still typed' ((List).Count -eq 3 -and (List)[2] -eq $e) "$(List)"; [void][U]::ShowWindow($aw, 4)
1..5 | ForEach-Object { $i = Im (500 + $_); Box "q$_" $i 1 $i; Start-Sleep -Milliseconds 450 }; [void](Wait { (List).Count -ge 8 } 6); Ok 'five boxes quickly: all typed, in order, no digit lost' (((List)[3..7] -join ',') -eq ((1..5 | ForEach-Object { Im (500 + $_) }) -join ',')) "$(List)"
# ---- what goes wrong in real life ----
[void](Wait { (List).Count -ge 8 } 3); $script:n0 = (List).Count; function News { @((List) | Select-Object -Skip $script:n0) }
function Try1($t, $b, $nr, $do, $s = 8, $un) { $script:n0 = (List).Count; $i = Im $nr; Box $b $i 1 $i; if ($do) { & $do }; [void](Wait { (News).Count -ge 1 } $s); Ok $t ((News) -contains $i) "$(News)"; if ($un) { & $un } }
Send ([ordered]@{ t = 'box'; b = 'sn1'; s = 1; nm = 'TESTBUDS 3'; v = ''; c = 'BLACK'; im = 'SNab64F-0B/12'; k = 'SN'; w = 1; d = 0; r = @('SNab64F-0B/12') }); [void](Wait { (News).Count -ge 1 } 6); Ok 'a serial number of an accessory: typed as it is' ("$(News)" -ceq 'SNab64F-0B/12') "$(News)"
[U]::K(0x10, $false); Try1 'Shift held for 0.7 s: waits, then right digits' 'h1' 601 { Start-Sleep -Milliseconds 700; [U]::K(0x10, $true) }
[U]::K(0x11, $false); Try1 'Ctrl held for 0.7 s: waits, no command' 'h2' 602 { Start-Sleep -Milliseconds 700; [U]::K(0x11, $true) }
[U]::K(0x14, $false); [U]::K(0x14, $true); Try1 'Caps Lock on' 'h3' 603; [U]::K(0x14, $false); [U]::K(0x14, $true)
$script:n0 = (List).Count; $i = Im 604; Box 'h4' $i 1 $i; 1..150 | ForEach-Object { [U]::K(0x58, $false); [U]::K(0x58, $true); Start-Sleep -Milliseconds 5 }; Start-Sleep -Milliseconds 500; Ok 'person types x all the time: the 15 digits stay together' ("$(News)" -match $i) "$(News)"; [U]::K(0x0D, $false); [U]::K(0x0D, $true); Start-Sleep -Milliseconds 400
foreach ($q in @('0000040c', 'French'), @('00010439', 'Hindi'), @('0000044c', 'Malayalam'), @('00004009', 'English India')) { $hk = [U]::LoadKeyboardLayout($q[0], 1); [void][U]::PostMessage($fw, 0x50, [IntPtr]::Zero, $hk); Start-Sleep -Milliseconds 600; Try1 "$($q[1]) keyboard layout" "l$($q[0])" (610 + $script:n0) }
[void][U]::PostMessage($fw, 0x50, [IntPtr]::Zero, [U]::LoadKeyboardLayout('00000409', 1)); Start-Sleep -Milliseconds 400
# started a second time
[void][U]::ShowWindow($aw, 6); $two = Start-Process $exe -ArgumentList 'http://localhost:8123/qc/pc.html' -PassThru; Start-Sleep 4; Ok 'started twice: the second one closes, the first comes up' ($two.HasExited -and -not [U]::IsIconic($aw)) "closed $($two.HasExited), minimised $([U]::IsIconic($aw)), $([U]::Title())"; if (-not $two.HasExited) { Shot '7-twice'; Stop-Process -Id $two.Id -Force }; Front $fw
# the PC sleeps for 40 seconds (every process of the program stands still), then the next box
function Kids($id) { $id; Get-CimInstance Win32_Process -Filter "ParentProcessId=$id" | ForEach-Object { Kids $_.ProcessId } }
$k = @(Kids $app.Id | ForEach-Object { Get-Process -Id $_ -ErrorAction SilentlyContinue }); $k | ForEach-Object { [void][U]::NtSuspendProcess($_.Handle) }; Start-Sleep 40; $k | ForEach-Object { [void][U]::NtResumeProcess($_.Handle) }; Start-Sleep 7; $t0 = Get-Date
Try1 "PC slept: next box typed ($($k.Count) processes stood still)" 'z1' 701 $null 20; Write-Host "     after $([int]((Get-Date) - $t0).TotalMilliseconds) ms, phone says $([IO.File]::ReadAllText("$D\state.txt"))"
# closed and opened again: no new pairing, the box that is still in view is not typed a second time
$pos = [U]::Rect($aw); [void]$app.CloseMainWindow(); [void]$app.WaitForExit(8000); $app = Start-Process $exe -ArgumentList 'http://localhost:8123/qc/pc.html' -PassThru; $ids += $app; $t0 = Get-Date; Start-Sleep 3; [void](Wait { [IO.File]::ReadAllText("$D\state.txt") -eq 'direct' } 40); Start-Sleep 2; $app.Refresh(); $aw = $app.MainWindowHandle; Write-Host "     connected again $([int]((Get-Date) - $t0).TotalSeconds) s after opening"
Ok 'opened again: same place and size' ([U]::Rect($aw) -eq $pos) "$pos / $([U]::Rect($aw))"; Front $fw; $script:n0 = (List).Count; $i = Im 701; Box 'z1' $i 1 $i; Start-Sleep 2; Ok 'opened again: the box in view is not typed twice' ((News).Count -eq 0) "$(News)"; Try1 'opened again: next box typed, no new pairing' 'z2' 702 $null 15
# Windows scaling one step up, as on a second screen with another scaling
$r0 = [U]::Rect($aw); [void][U]::SystemParametersInfo(0x9F, 1, [IntPtr]::Zero, 1); Start-Sleep 3; Write-Host "     scaling: $r0 -> $([U]::Rect($aw))"; Shot '8-scaling'; [void][U]::SystemParametersInfo(0x9F, 0, [IntPtr]::Zero, 1); Start-Sleep 2; Front $fw; Try1 'after the scaling changed' 'z3' 703
Start-Process notepad; [void](Wait { $script:np = Get-Process notepad -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne [IntPtr]::Zero } | Select-Object -First 1; $script:np } 15); Start-Sleep 1; Front $np.MainWindowHandle
Box 'b5' $g 1 $g; Start-Sleep 2; Shot '6-notepad'; $nr = [Windows.Automation.AutomationElement]::FromHandle($np.MainWindowHandle); $tx = ''
foreach ($k in 'Document', 'Edit') { $el = $nr.FindFirst('Descendants', (New-Object Windows.Automation.PropertyCondition([Windows.Automation.AutomationElement]::ControlTypeProperty, [Windows.Automation.ControlType]::$k))); if ($el -and -not $tx) { $pt = $null; if ($el.TryGetCurrentPattern([Windows.Automation.TextPattern]::Pattern, [ref]$pt)) { $tx = $pt.DocumentRange.GetText(-1) } } }
if (-not $tx) { $tx = [U]::Edit($np.MainWindowHandle) }; Ok 'Notepad: the number and a new line' ($tx -match "^$g[\r\n]") "'$tx'"
# ---- the tab "Paste a list" ---- into a made-up Gofrugal that is busy 0.4 s after each number (its screen stands still), and that shows a message box for one number a moment later
Set-Content "$D\slow.ps1" @"
Add-Type -AssemblyName System.Windows.Forms; `$f = New-Object Windows.Forms.Form; `$f.Text = 'Made-up slow Gofrugal'; `$f.Left = 40; `$f.Top = 40; `$f.StartPosition = 'Manual'; `$t = New-Object Windows.Forms.TextBox; `$t.Dock = 'Top'; `$f.Controls.Add(`$t); `$m = New-Object Windows.Forms.Timer; `$m.Interval = 300; `$m.Add_Tick({ `$m.Stop(); [void][Windows.Forms.MessageBox]::Show('IMEI already entered', 'Gofrugal message') }); `$script:seen = 0
`$t.Add_KeyDown({ if (`$_.KeyCode -eq 'Enter') { `$_.SuppressKeyPress = `$true; `$v = `$t.Text; `$t.Text = ''; if (`$v -eq '$(Im 1050)') { `$m.Start() } elseif (`$v -eq '$(Im 1005)' -and -not `$script:seen) { `$script:seen = 1; `$m.Start() } else { [IO.File]::AppendAllText('$D\slow.txt', `$v + "``n") }; Start-Sleep -Milliseconds 400 } }); `$f.Add_Shown({ `$t.Focus() }); [void]`$f.ShowDialog()
"@
[IO.File]::WriteAllText("$D\slow.txt", ''); function Slow { ,@([IO.File]::ReadAllLines("$D\slow.txt") | Where-Object { $_ }) }
$ids += Start-Process powershell -ArgumentList '-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', "$D\slow.ps1" -PassThru; [void](Wait { $script:sw = [U]::Find('Made-up slow Gofrugal'); $script:sw -ne [IntPtr]::Zero } 20); Front $sw
$rt = [Windows.Automation.AutomationElement]::FromHandle($aw); function El($n) { $rt.FindFirst('Descendants', (& $pc $n)) } function Press($n) { $script:el = $null; if (Wait { $script:el = El $n; $script:el } 10) { $script:el.GetCurrentPattern([Windows.Automation.InvokePattern]::Pattern).Invoke() } else { Ok "button $n" $false 'not there' } }
function Says($n, $s = 15) { Wait { @($rt.FindAll('Descendants', [Windows.Automation.Condition]::TrueCondition) | ForEach-Object { $_.Current.Name }) -join ' ' -match $n } $s }
$all = @(1001..1012 | ForEach-Object { Im $_ }); $all[7] = 'SNab64F-0B/12'; Press 'Paste a list'; Start-Sleep 1; Set-Clipboard ($all -join "`r`n"); Front $aw; (El 'Numbers').SetFocus(); [Windows.Forms.SendKeys]::SendWait('^v'); Ok 'list: pasted and checked' (Says '12 to type') ''; Shot 'a-list'
Front $sw; Press 'Try the first 3'; Ok 'list: first 3, then it waits' ((Says 'Look in Gofrugal' 25) -and (Slow).Count -eq 3) "$(Slow)"
Front $sw; Press 'Go on'; $box = Wait { [U]::Title() -eq 'Gofrugal message' } 25; Start-Sleep 2; Shot 'b-message'; Ok 'list: stops at the message box, nothing typed into it' ($box -and [U]::Title() -eq 'Gofrugal message' -and (Slow).Count -eq 4 -and (Says 'Did Gofrugal take it' 5)) "$box $([U]::Title()) $(Slow)"
[U]::K(0x0D, $false); [U]::K(0x0D, $true); Start-Sleep 1; Front $sw; Press 'Type it again'; Ok 'list: goes on from there' (Wait { (Slow).Count -ge 6 } 25) "$(Slow)"; [U]::K(0x10, $false); [U]::K(0x10, $true); $n1 = (Slow).Count; Ok 'list: a key of the person stops it' (Says 'key or the mouse' 8) ''; Start-Sleep 2; $n2 = (Slow).Count; Ok 'list: nothing typed after that' ($n2 -le $n1 + 1) "$n1 $n2"; Shot 'c-key'
Front $sw; Press 'Yes, go on'; Ok 'list: finished, all 12 in order, small and big letters right, none lost' ((Says 'Finished: 12 typed' 60) -and ((Slow) -join ',') -ceq ($all -join ',')) "$(Slow)"; Shot 'd-end'; Press 'Phone scans'; Start-Sleep 1
# ---- updates ---- with a key made here (only for pages of this PC itself): a wrong signature, a version that does not start, a good one
$N = "$D\new"; New-Item -ItemType Directory -Force $N | Out-Null; $rsa = New-Object Security.Cryptography.RSACryptoServiceProvider 2048; $wrong = New-Object Security.Cryptography.RSACryptoServiceProvider 2048; [IO.File]::WriteAllText("$env:LOCALAPPDATA\GoWelMart Scanner\testkey.xml", $rsa.ToXmlString($false))
function Offer($file, $v, $k) { Copy-Item $file "$N\GoWelMart-Scanner.exe" -Force; $h = (Get-FileHash $file -Algorithm SHA256).Hash.ToLower(); [IO.File]::WriteAllText("$N\version.json", (ConvertTo-Json -Compress @{ v = $v; sha = $h; sig = [Convert]::ToBase64String($k.SignData([Text.Encoding]::UTF8.GetBytes("$v|$h"), [Security.Cryptography.CryptoConfig]::MapNameToOID('SHA256'))) })) }
function Hash($f) { (Get-FileHash $f -Algorithm SHA256).Hash }
function Mine() { @(Get-Process -Name ([IO.Path]::GetFileNameWithoutExtension($exe)) -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne [IntPtr]::Zero }) }
function Look($old, $s = 60) { $ok = Wait { $m = Mine; $m.Count -eq 1 -and $m[0].Id -ne $old } $s; if ($ok) { Start-Sleep 1; $script:app = (Mine)[0]; $script:ids += $script:app; $script:aw = $script:app.MainWindowHandle; $script:rt = [Windows.Automation.AutomationElement]::FromHandle($script:aw) }; $ok }
function Again { [void]$app.CloseMainWindow(); [void]$app.WaitForExit(8000); $script:app = Start-Process $exe -ArgumentList 'http://localhost:8123/qc/pc.html' -PassThru; $script:ids += $script:app; [void](Look 0 30) }
# Update is pressed with the mouse, as a person does (the press through Windows' accessibility interface got lost now and then right after the start, with the button only getting the focus)
function Click($n) { $script:el = $null; if (Wait { $script:el = El $n; $script:el -and -not $script:el.Current.BoundingRectangle.IsEmpty } 15) { $q = $script:el.Current.BoundingRectangle; [U]::Click([int]($q.X + $q.Width / 2), [int]($q.Y + $q.Height / 2)) } else { Ok "button $n" $false 'not there' } }
$full = (Resolve-Path $exe).Path; $h0 = Hash $full; Offer $next '9.9' $wrong; Again; Click 'Update to 9.9'; $lost = 0; if (-not (Says 'not the right one' 10)) { $lost++; Shot 'e-first-press' }; 1..4 | ForEach-Object { Again; Click 'Update to 9.9'; if (-not (Says 'not the right one' 10)) { $lost++; Shot 'e-first-press' } }; Ok 'update: pressed 5 times right after the start, no press lost' ($lost -eq 0) "$lost"; Ok 'update: wrong signature is refused, nothing changed' ((Says 'not the right one' 30) -and (Hash $full) -eq $h0 -and -not (Test-Path "$full.new")) ''; Shot 'e-refused'
Offer $broken '9.8' $rsa; $o = $app.Id; Click 'Update to 9.9'; $ok = Look $o 90; Ok 'update: a version that does not start: the old one comes back and says so' ($ok -and (Says 'did not start on this PC' 30) -and (Hash $full) -eq $h0) "window $ok"; Shot 'f-back'
[void](Wait { [IO.File]::ReadAllText("$D\state.txt") -eq 'direct' } 30); Front $fw; Try1 'update: after that the next box is typed' 'u1' 711 $null 20
Offer $next '9.9' $rsa; Again; $o = $app.Id; $pos = [U]::Rect($aw); $t0 = Get-Date; Click 'Update to 9.9'; $ok = Look $o 90; Ok 'update: the new version is there and says so' ($ok -and (Says 'Updated to version 9.9' 30) -and (Hash $full) -eq (Hash $next)) "window $ok"; Write-Host "     $([int]((Get-Date) - $t0).TotalSeconds) s"; Shot 'g-updated'
Ok 'update: same place and size' ([U]::Rect($aw) -eq $pos) "$pos / $([U]::Rect($aw))"; Ok 'update: old file removed' (Wait { -not (Test-Path "$full.old") } 25) ''; [void](Wait { [IO.File]::ReadAllText("$D\state.txt") -eq 'direct' } 30); Front $fw; Try1 'update: next box typed, no new pairing' 'u2' 712 $null 20
Remove-Item "$N\*"; [void]$app.CloseMainWindow(); [void]$app.WaitForExit(8000); Copy-Item $next "$D\x.exe"; Copy-Item $first $full -Force
# this program without administrator rights (another Windows user who has none), the other one with: Windows would swallow the digits, so nothing may be typed and the window has to say why
[void]$app.CloseMainWindow(); [void]$app.WaitForExit(8000); $pw = ConvertTo-SecureString "Gw!$([guid]::NewGuid())" -AsPlainText -Force; New-LocalUser gwlow -Password $pw | Out-Null; Add-LocalGroupMember Users gwlow; New-Item -ItemType Directory -Force C:\gwlow | Out-Null; Copy-Item $exe C:\gwlow\GoWelMart-Scanner.exe
[IO.File]::WriteAllText("$D\state.txt", ''); $low = Start-Process C:\gwlow\GoWelMart-Scanner.exe -ArgumentList 'http://localhost:8123/qc/pc.html' -WorkingDirectory C:\gwlow -LoadUserProfile -Credential (New-Object PSCredential('gwlow', $pw)) -PassThru; $ids += $low; [void](Wait { $low.Refresh(); $low.MainWindowHandle -ne [IntPtr]::Zero } 25); $lw = $low.MainWindowHandle
if ($lw -ne [IntPtr]::Zero) { Start-Sleep 8; Front $lw; $r2 = [Windows.Automation.AutomationElement]::FromHandle($lw); [void](Wait { $script:lf = $r2.FindFirst('Descendants', (& $pc 'Private link')); $script:lf } 15)
  if ($lf) { $lf.SetFocus(); Start-Sleep -Milliseconds 300; [Windows.Forms.SendKeys]::SendWait('https://x/qc/pc.html{#}AKfycbTESTTESTTESTTEST.' + ('a' * 40)); Start-Sleep -Milliseconds 400; $r2.FindFirst('Descendants', (& $pc 'Connect')).GetCurrentPattern([Windows.Automation.InvokePattern]::Pattern).Invoke() }
  Start-Sleep 4; Send @{ re = 1 }; $cn = Wait { [IO.File]::ReadAllText("$D\state.txt") -eq 'direct' } 30; Front $fw; Start-Sleep 1; $script:n0 = (List).Count; $i = Im 801; Box 'a1' $i 1 $i; Start-Sleep 3; Shot '9-administrator'; $nm = @($r2.FindAll('Descendants', [Windows.Automation.Condition]::TrueCondition) | ForEach-Object { $_.Current.Name }) -join ' / '
  Ok 'other program is administrator: nothing typed, and the window says so' ($cn -and (News).Count -eq 0 -and $nm -match 'administrator') "connected $cn, typed '$(News)', says '$($nm.Substring(0, [Math]::Min(500, $nm.Length)))'" } else { Ok 'program of another Windows user' $false 'no window'; Shot '9-administrator' }
Send @{ end = 1 }; Start-Sleep 1; foreach ($q in $ids + $np) { Stop-Process -Id $q.Id -Force -ErrorAction SilentlyContinue }
$mp = "$env:ProgramFiles\Windows Defender\MpCmdRun.exe"; if (Test-Path $mp) { try { & $mp -Scan -ScanType 3 -File (Resolve-Path $exe).Path -DisableRemediation | Select-Object -Last 2; Write-Host "virus scan: result $LASTEXITCODE (0 = nothing found)" } catch { Write-Host "virus scan not possible: $_" } }
if ($script:bad) { Write-Host "$($script:bad) failed"; exit 1 }; exit 0
