# Writes scanner/version.json for the tested scanner/GoWelMart-Scanner.exe: python3 scanner/sign.py <private key.pem, never in a repository> [exe] [output]
import base64, hashlib, json, re, subprocess, sys
key = sys.argv[1]; exe = sys.argv[2] if len(sys.argv) > 2 else 'scanner/GoWelMart-Scanner.exe'; out = sys.argv[3] if len(sys.argv) > 3 else 'scanner/version.json'
b = open(exe, 'rb').read(); m = re.findall('FileVersion'.encode('utf-16le') + b'\0\0(?:\0\0)?((?:[0-9.]\0)+)', b); v = '.'.join(m[-1].decode('utf-16le').split('.')[:2]); sha = hashlib.sha256(b).hexdigest()
sig = subprocess.run(['openssl', 'dgst', '-sha256', '-sign', key], input=(v + '|' + sha).encode(), capture_output=True, check=True).stdout
json.dump({'v': v, 'sha': sha, 'sig': base64.b64encode(sig).decode()}, open(out, 'w')); print(v, sha)
