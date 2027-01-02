GoWelMart Scanner: the small Windows program for "Scan for the PC" (juhain, 1 Jan 2027: the phone must type like a real scanner).
It only shows qc/pc.html in a window that stays on top, and types an IMEI into the active program when that page asks for it. Nothing but 15 digits with a right check digit, then Enter, Tab or nothing.
Look, settings and rules are in qc/pc.html (body class exe), so they change without a new program. The program itself: src/Program.cs. No installation, no administrator, no private link inside.
Built and tested by .github/workflows/scanner.yml on a real Windows (typing into Notepad and a test window, with a made-up phone). It puts GoWelMart-Scanner.exe into this folder on the branch that was pushed.
Needs Windows 10 or 11 with the WebView2 runtime of Microsoft Edge, which is there normally. WebView2 library: Microsoft, BSD licence.
New version: raise AssemblyVersion and AssemblyFileVersion in src/Program.cs (and the 1.9.0.0 in scanner.yml), push, wait for the Windows test, fetch the exe it commits, then sign: python3 scanner/sign.py <private key, kept outside every repository>. That writes version.json, and every PC offers "Update to ..." at its next start (or within 3 hours). Signed wrongly or not starting: the old one stays.

Starting on any PC (since 1.5 and 1.6, tests in test/faults.ps1)
- start.txt holds the step reached. Until the page was there once (ok.txt), a second small start of the program (--guard) looks on and starts it again at most three times: first without the graphics card, then in Chrome or Edge (chrome.txt, stays), then a message with the reason and the antivirus.
- In Chrome or Edge: own profile in the folder Chrome, steered over its remote interface on 127.0.0.1 with a random port; the page sees the same chrome.webview. Class Chrome in Program.cs.
- WebView2 missing: fetched from Microsoft by itself. .NET older than 4.6.2: asked for.
- Smart App Control (Windows 11) lets only signed or well-known programs run. Nothing in the program can change that; it needs a real signature.
- "The requested resource is in use" (since 1.9): the folder of the browser part is held by a leftover process. The program ends its own leftovers, else it goes on in a new folder (Browser2, ...) with a copy of the link and the settings; class Room, browser-folder.txt.
- Since 1.9 every start asks for administrator (Program.Asked); after No it goes on without. Not after an update or a restart by the program, and not for accounts that are no administrator.
