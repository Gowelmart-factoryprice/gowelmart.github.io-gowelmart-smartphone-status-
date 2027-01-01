GoWelMart Scanner: the small Windows program for "Scan for the PC" (juhain, 1 Jan 2027: the phone must type like a real scanner).
It only shows qc/pc.html in a window that stays on top, and types an IMEI into the active program when that page asks for it. Nothing but 15 digits with a right check digit, then Enter, Tab or nothing.
Look, settings and rules are in qc/pc.html (body class exe), so they change without a new program. The program itself: src/Program.cs. No installation, no administrator, no private link inside.
Built and tested by .github/workflows/scanner.yml on a real Windows (typing into Notepad and a test window, with a made-up phone). It puts GoWelMart-Scanner.exe into this folder on the branch that was pushed.
Needs Windows 10 or 11 with the WebView2 runtime of Microsoft Edge, which is there normally. WebView2 library: Microsoft, BSD licence.
New version: raise AssemblyVersion in src/Program.cs and EXE in qc/pc.html.
