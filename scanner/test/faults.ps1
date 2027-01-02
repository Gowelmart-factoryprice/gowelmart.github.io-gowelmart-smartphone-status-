# What the program does on a PC where something is missing or broken: it has to say it, never just vanish. Without -live only the new program; with it the one on the website too, as a comparison (nothing fails because of that one)
param([string]$exe, [string]$site, [string]$live)
$ErrorActionPreference = 'Stop'; $D = Join-Path $env:TEMP 'gwtest'; New-Item -ItemType Directory -Force $D | Out-Null; Add-Type -AssemblyName System.Windows.Forms, System.Drawing, UIAutomationClient, UIAutomationTypes
$script:bad = 0; function Ok($t, $c, $x) { if ($c) { Write-Host "ok   $t" } else { Write-Host "FAIL $t : $x"; $script:bad++ } }
function Wait($f, $s = 10) { $e = (Get-Date).AddSeconds($s); while ((Get-Date) -lt $e) { if (& $f) { return $true }; Start-Sleep -Milliseconds 200 }; return $false }
function Shot($n) { try { $r = [Windows.Forms.Screen]::PrimaryScreen.Bounds; $b = New-Object Drawing.Bitmap $r.Width, $r.Height; $g = [Drawing.Graphics]::FromImage($b); $g.CopyFromScreen(0, 0, 0, 0, $b.Size); $b.Save("$D\$n.png"); $g.Dispose(); $b.Dispose() } catch { Write-Host "no picture $n" } }
$A = [Windows.Automation.AutomationElement]; $gf = "$env:LOCALAPPDATA\GoWelMart Scanner"; $url = 'http://localhost:8123/qc/pc.html'; $all = [Windows.Automation.Condition]::TrueCondition
function Mine { @(Get-Process | Where-Object { $_.ProcessName -match '^GoWelMart' }) }
function Els { foreach ($q in Mine) { try { foreach ($w in $A::RootElement.FindAll('Children', (New-Object Windows.Automation.PropertyCondition($A::ProcessIdProperty, $q.Id)))) { $w; $w.FindAll('Subtree', $all) } } catch {} } }
function Words { (@(Els | ForEach-Object { try { $_.Current.Name } catch {} } | Where-Object { $_ } | Select-Object -Unique) -join ' | ') -replace "\s+", ' ' }
Add-Type -Name M -Namespace W -MemberDefinition '[DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);'
function Press($n) { foreach ($q in Els) { try { if ($q.Current.Name -eq $n -and $q.Current.NativeWindowHandle) { return [W.M]::PostMessage([IntPtr]$q.Current.NativeWindowHandle, 0xF5, [IntPtr]::Zero, [IntPtr]::Zero) } } catch {} }; $false }
function End { Mine | Stop-Process -Force -ErrorAction SilentlyContinue; Start-Sleep 2 }
function Browser { @(Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe'" | Where-Object { $_.CommandLine -match 'GoWelMart' -and $_.CommandLine -notmatch '--type=' }) }
function Killed($s) { $script:starts = @{}; $e = (Get-Date).AddSeconds($s); while ((Get-Date) -lt $e) { foreach ($m in Mine) { $script:starts[$m.Id] = 1 }; foreach ($b in Browser) { Stop-Process -Id $b.ProcessId -Force -ErrorAction SilentlyContinue }; if ((Words) -match 'stops at once|could not start its window') { return $true }; Start-Sleep -Milliseconds 300 }; $false }
$srv = Start-Process node -ArgumentList 'scanner/test/server.mjs', $site, $D -PassThru -NoNewWindow; Start-Sleep 1
if ($live) { $old = "$D\GoWelMart-live.exe"; Invoke-WebRequest $live -OutFile $old; Write-Host "     the one on the website: $((Get-Item $old).VersionInfo.FileVersion)" }

# the browser part ends right after every start (a bad graphics driver does that)
if ($live) { [void](Start-Process $old -ArgumentList $url -PassThru); $r = Killed 25; Write-Host "     website's version, browser part ends each time: says it $r, started $($script:starts.Count) times in 25 s"; End }
[void](Start-Process $exe -ArgumentList $url -PassThru); $r = Killed 60; Ok 'browser part ends right after every start: a message, no endless opening and closing' ($r -and $script:starts.Count -le 4) "says it $r, started $($script:starts.Count) times"; Write-Host "     $(Words)"; Shot '0-browser-ends'; End
# ended from outside (an antivirus does that): the third start says it
Remove-Item "$gf\start.txt" -ErrorAction SilentlyContinue; 1..2 | ForEach-Object { $p = Start-Process $exe -ArgumentList $url -PassThru; $n = $_ - 1; [void](Wait { try { (Get-Content "$gf\start.txt" -Raw -ErrorAction Stop) -match "^$n\|" } catch { $false } } 10); Stop-Process -Id $p.Id -Force; Start-Sleep 2 }
[void](Start-Process $exe -ArgumentList $url -PassThru); Ok 'closed by something else twice: the next start says so' (Wait { (Words) -match 'was closed by something on this PC 2 times' } 15) (Words); Write-Host "     $(Words)"; Shot '0-closed'; [void](Press 'OK'); Ok 'and goes on after OK' (Wait { (Words) -match 'Private link' } 30) (Words); Start-Sleep 1; Ok 'a good start clears the count' (-not (Test-Path "$gf\start.txt")) 'still there'; End
# its folder can't be used
Remove-Item $gf -Recurse -Force -ErrorAction SilentlyContinue; Set-Content $gf 'x'; [void](Start-Process $exe -ArgumentList $url -PassThru); Ok 'folder not usable: says it' (Wait { (Words) -match 'could not start on this PC' } 20) (Words); Write-Host "     $(Words)"; Shot '0-folder'; End; Remove-Item $gf -Force
# WebView2 is not there
$id = '{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}'; $keys = @('HKLM:\SOFTWARE\WOW6432Node', 'HKLM:\SOFTWARE', 'HKCU:\SOFTWARE') | ForEach-Object { "$_\Microsoft\EdgeUpdate\Clients\$id"; "$_\Microsoft\EdgeUpdate\ClientState\$id" }
Get-Item "${env:ProgramFiles(x86)}\Microsoft\EdgeWebView\Application\*\Installer\setup.exe" -ErrorAction SilentlyContinue | ForEach-Object { $u = Start-Process $_.FullName -ArgumentList '--uninstall', '--msedgewebview', '--system-level', '--force-uninstall' -PassThru -Wait; Write-Host "     WebView2 removed: $($u.ExitCode)" }
foreach ($k in $keys) { if (Test-Path $k) { Write-Host "     left in the registry, taken out: $k"; Remove-Item $k -Recurse -Force } }
if ($live) { $p = Start-Process $old -ArgumentList $url -PassThru; Start-Sleep 12; Write-Host "     website's version without WebView2: closed $($p.HasExited), says: $(Words)"; Shot '0-live-no-webview2'; End }
Remove-Item "$gf\log.txt" -ErrorAction SilentlyContinue; [void](Start-Process $exe -ArgumentList $url -PassThru); $r = Wait { (Words) -match 'One Windows part is missing' } 25; Ok 'no WebView2: says so and fetches it' $r (Words); Write-Host "     $(Words)"; Shot '0-no-webview2'
if ($r) { $t = Get-Date; $r = Wait { (Words) -match "Private link|did not work" } 150; Ok 'no WebView2: installed without a press, the program goes on by itself' ($r -and (Words) -match 'Private link') (Words); Write-Host "     $([int]((Get-Date) - $t).TotalSeconds) s"; Shot '0-installed' }
Get-Content "$gf\log.txt" -ErrorAction SilentlyContinue | Select-Object -First 12 | ForEach-Object { Write-Host "     log: $_" }; Ok 'written into log.txt' ((Get-Content "$gf\log.txt" -Raw -ErrorAction SilentlyContinue) -match 'missing: WebView2') 'no log'
# Microsoft's .NET link still gives the installer
$n = "$D\net.exe"; Invoke-WebRequest 'https://go.microsoft.com/fwlink/?LinkId=2085155' -OutFile $n; $v = (Get-Item $n).VersionInfo; Ok '.NET 4.8 link gives the installer' ($v.FileDescription -match '4\.8' -and $v.CompanyName -match '^Microsoft') "$($v.FileDescription) $($v.CompanyName)"; Write-Host "     $($v.FileDescription)"
End; Remove-Item $gf -Recurse -Force -ErrorAction SilentlyContinue; Stop-Process -Id $srv.Id -Force -ErrorAction SilentlyContinue
if ($script:bad) { Write-Host "$($script:bad) failed"; exit 1 }; exit 0
