# Types into real windows, a made-up IMEI window and Notepad, with the program on top. Made-up numbers. Anything wrong ends with an error
param([string]$exe, [string]$site)
$ErrorActionPreference = 'Stop'; $D = Join-Path $env:TEMP 'gwtest'; New-Item -ItemType Directory -Force $D | Out-Null
Add-Type -AssemblyName System.Windows.Forms, System.Drawing, UIAutomationClient, UIAutomationTypes
Add-Type @'
using System; using System.Text; using System.Runtime.InteropServices;
public static class U {
 [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow(); [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h); [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr h, int i); [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
 [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder b, int n); [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern IntPtr FindWindow(string c, string t); [DllImport("user32.dll")] static extern void keybd_event(byte v, byte s, uint f, UIntPtr e);
 [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern IntPtr FindWindowEx(IntPtr p, IntPtr a, string c, string t); [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern IntPtr SendMessage(IntPtr h, uint m, IntPtr w, StringBuilder l);
 public static string Edit(IntPtr p){ var b = new StringBuilder(2000); IntPtr h = FindWindowEx(p, IntPtr.Zero, "Edit", null); if (h != IntPtr.Zero) SendMessage(h, 0x0D, (IntPtr)2000, b); return b.ToString(); }   // the text of the older Notepad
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
$ids = @(); $ids += Start-Process node -ArgumentList 'scanner/test/server.mjs', $site, $D -PassThru -NoNewWindow; Start-Sleep 1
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
Box 'b1n' $a 1 $a; [void](Wait { (List).Count -ge 3 } 5); Ok 'same box after Next box: typed again' ((List).Count -eq 3 -and (List)[2] -eq $a) "$(List)"
Box 'b3' ($e.Substring(0, 14) + (([int][string]$e[14] + 1) % 10)) 1 $e; Start-Sleep 1; Ok 'wrong check digit: nothing typed' ((List).Count -eq 3) "$(List)"
[void][U]::ShowWindow($aw, 6); Front $fw; Start-Sleep 1; Box 'b4' $e 1 $e; [void](Wait { (List).Count -ge 4 } 6); Ok 'program minimised: still typed' ((List).Count -eq 4 -and (List)[3] -eq $e) "$(List)"; [void][U]::ShowWindow($aw, 4)
1..5 | ForEach-Object { $i = Im (500 + $_); Box "q$_" $i 1 $i; Start-Sleep -Milliseconds 450 }; [void](Wait { (List).Count -ge 9 } 6); Ok 'five boxes quickly: all typed, in order, no digit lost' (((List)[4..8] -join ',') -eq ((1..5 | ForEach-Object { Im (500 + $_) }) -join ',')) "$(List)"
Start-Process notepad; [void](Wait { $script:np = Get-Process notepad -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne [IntPtr]::Zero } | Select-Object -First 1; $script:np } 15); Start-Sleep 1; Front $np.MainWindowHandle
Box 'b5' $g 1 $g; Start-Sleep 2; Shot '6-notepad'; $nr = [Windows.Automation.AutomationElement]::FromHandle($np.MainWindowHandle); $tx = ''
foreach ($k in 'Document', 'Edit') { $el = $nr.FindFirst('Descendants', (New-Object Windows.Automation.PropertyCondition([Windows.Automation.AutomationElement]::ControlTypeProperty, [Windows.Automation.ControlType]::$k))); if ($el -and -not $tx) { $pt = $null; if ($el.TryGetCurrentPattern([Windows.Automation.TextPattern]::Pattern, [ref]$pt)) { $tx = $pt.DocumentRange.GetText(-1) } } }
if (-not $tx) { $tx = [U]::Edit($np.MainWindowHandle) }; Ok 'Notepad: the number and a new line' ($tx -match "^$g[\r\n]") "'$tx'"
Send @{ end = 1 }; Start-Sleep 1; foreach ($q in $ids + $np) { Stop-Process -Id $q.Id -Force -ErrorAction SilentlyContinue }
$mp = "$env:ProgramFiles\Windows Defender\MpCmdRun.exe"; if (Test-Path $mp) { try { & $mp -Scan -ScanType 3 -File (Resolve-Path $exe).Path -DisableRemediation | Select-Object -Last 2; Write-Host "virus scan: result $LASTEXITCODE (0 = nothing found)" } catch { Write-Host "virus scan not possible: $_" } }
if ($script:bad) { Write-Host "$($script:bad) failed"; exit 1 }; exit 0
