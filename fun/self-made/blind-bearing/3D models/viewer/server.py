#!/usr/bin/env python3
"""
BLIND BEARING — 3D ASCII Naval Model Preview Server (Python 3 Stdlib)
Serves the parent "3D models" folder and exposes GET /api/models.
"""

import argparse
import json
import mimetypes
import os
import posixpath
import socket
import subprocess
import sys
import threading
import urllib.parse
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, '..'))
SUPPORTED_EXTS = {'.glb', '.gpb', '.gltf', '.obj', '.stl', '.ply'}

MIME_MAP = {
    '.html': 'text/html; charset=utf-8',
    '.htm': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.mjs': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.glb': 'model/gltf-binary',
    '.gltf': 'model/gltf+json',
    '.bin': 'application/octet-stream',
    '.gpb': 'application/octet-stream',
    '.obj': 'text/plain; charset=utf-8',
    '.stl': 'application/octet-stream',
    '.ply': 'application/octet-stream',
    '.txt': 'text/plain; charset=utf-8',
    '.md': 'text/markdown; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.svg': 'image/svg+xml'
}


def scan_models():
    models = []
    for dirpath, dirnames, filenames in os.walk(ROOT_DIR):
        dirnames[:] = sorted(
            d for d in dirnames
            if not d.startswith('.') and os.path.abspath(os.path.join(dirpath, d)) != SCRIPT_DIR
        )
        for fn in sorted(filenames, key=lambda s: s.lower()):
            if fn.startswith('.'):
                continue
            ext = os.path.splitext(fn)[1].lower()
            if ext not in SUPPORTED_EXTS:
                continue
            full = os.path.join(dirpath, fn)
            try:
                st = os.stat(full)
            except OSError:
                continue
            rel = os.path.relpath(full, ROOT_DIR).replace(os.sep, '/')
            models.append({
                'name': fn,
                'relPath': rel,
                'ext': ext,
                'size': int(st.st_size),
                'mtime': int(st.st_mtime)
            })
    models.sort(key=lambda m: m['relPath'].lower())
    return {
        'root': os.path.basename(ROOT_DIR) or '3D models',
        'models': models
    }


def open_viewer_browser(url):
    if sys.platform.startswith('win'):
        candidates = [
            os.path.join(os.environ.get('ProgramFiles(x86)', ''), 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
            os.path.join(os.environ.get('ProgramFiles', ''), 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
            os.path.join(os.environ.get('ProgramFiles', ''), 'Google', 'Chrome', 'Application', 'chrome.exe'),
            os.path.join(os.environ.get('ProgramFiles(x86)', ''), 'Google', 'Chrome', 'Application', 'chrome.exe'),
            os.path.join(os.environ.get('LocalAppData', ''), 'Google', 'Chrome', 'Application', 'chrome.exe')
        ]
        for exe in candidates:
            if exe and os.path.isfile(exe):
                try:
                    subprocess.Popen([exe, f'--app={url}', '--window-size=1440,900'], close_fds=True)
                    return
                except OSError:
                    pass
    try:
        webbrowser.open(url, new=1)
    except Exception:
        pass


class ViewerRequestHandler(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def log_message(self, fmt, *args):
        return

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Access-Control-Allow-Origin', '*')
        super().end_headers()

    def do_HEAD(self):
        self.send_response(200)
        self.send_header('Content-Length', '0')
        self.end_headers()

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header('Content-Length', '0')
        self.end_headers()

    def do_GET(self):
        parsed = urllib.parse.urlsplit(self.path)
        req_path = urllib.parse.unquote(parsed.path)

        if req_path == '/api/models':
            payload = json.dumps(scan_models(), ensure_ascii=False).encode('utf-8')
            self.send_response(200)
            self.send_header('Content-Type', 'application/json; charset=utf-8')
            self.send_header('Content-Length', str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)
            return

        if req_path in ('', '/'):
            req_path = '/viewer.html'

        clean_rel = posixpath.normpath('/' + req_path).lstrip('/')
        if not clean_rel or clean_rel.startswith('..'):
            self.send_error(403, 'Forbidden')
            return

        parts = [p for p in clean_rel.split('/') if p and p != '.']
        if any(p == '..' for p in parts):
            self.send_error(403, 'Forbidden')
            return

        full_path = os.path.abspath(os.path.join(ROOT_DIR, *parts))
        if not (full_path == ROOT_DIR or full_path.startswith(ROOT_DIR + os.sep)):
            self.send_error(403, 'Forbidden')
            return

        if os.path.isdir(full_path):
            full_path = os.path.join(full_path, 'viewer.html')

        if not os.path.isfile(full_path):
            self.send_error(404, 'Not Found')
            return

        ext = os.path.splitext(full_path)[1].lower()
        ctype = MIME_MAP.get(ext) or mimetypes.guess_type(full_path)[0] or 'application/octet-stream'
        try:
            with open(full_path, 'rb') as f:
                data = f.read()
        except OSError:
            self.send_error(500, 'Read Error')
            return

        self.send_response(200)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)


def bind_server(host, preferred_port):
    ports = list(range(preferred_port, min(preferred_port + 33, 65535))) + [0]
    last_err = None
    for p in ports:
        try:
            httpd = ThreadingHTTPServer((host, p), ViewerRequestHandler)
            return httpd
        except OSError as exc:
            last_err = exc
    raise last_err


def main():
    parser = argparse.ArgumentParser(description='BLIND BEARING 3D ASCII Model Studio Server')
    parser.add_argument('--port', type=int, default=8788, help='Preferred HTTP port (default: 8788)')
    parser.add_argument('--host', default='127.0.0.1', help='Bind address (default: 127.0.0.1)')
    parser.add_argument('--no-browser', action='store_true', help='Do not open browser window automatically')
    args = parser.parse_args()

    httpd = bind_server(args.host, args.port)
    actual_port = httpd.server_address[1]
    url = f'http://{args.host}:{actual_port}/viewer.html'

    print(f'READY {url}', flush=True)
    print('Close this window to stop the ASCII Model Preview server.', flush=True)

    if not args.no_browser:
        threading.Timer(0.25, open_viewer_browser, args=(url,)).start()

    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()


if __name__ == '__main__':
    main()
