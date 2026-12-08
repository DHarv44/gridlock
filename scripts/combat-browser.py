"""Real rendered lab smoke test. Requires Python Playwright 1.57.0 and its Chromium.
Run under xvfb-run on CI; artifacts include the actual page and browser errors.
"""
import json
import os
from pathlib import Path
import socket
import subprocess
import time
from urllib.request import urlopen
from playwright.sync_api import sync_playwright

out = Path(os.environ.get('BROWSER_ARTIFACTS', '/tmp/combat-browser'))
out.mkdir(parents=True, exist_ok=True)
with socket.socket() as s:
    s.bind(('127.0.0.1', 0))
    port = s.getsockname()[1]
log = (out / 'server.log').open('w')
server = subprocess.Popen(['node', '--import', 'tsx', 'scripts/combat-lab.ts', str(port)], stdout=log, stderr=subprocess.STDOUT)
errors = []
try:
    for _ in range(120):
        if server.poll() is not None:
            raise RuntimeError('Lab exited during startup')
        try:
            with urlopen(f'http://127.0.0.1:{port}/api/health', timeout=1) as r:
                if r.status == 200:
                    break
        except OSError:
            time.sleep(.25)
    else:
        raise RuntimeError('Lab did not start')
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=False, args=['--enable-unsafe-swiftshader'])
        page = browser.new_page(viewport={'width': 1280, 'height': 800})
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append('console: ' + m.text) if m.type == 'error' else None)
        try:
            page.goto(f'http://127.0.0.1:{port}/?play=CombatTester&mute#LAB2')
            page.wait_for_function('window.__game && window.__game.you', timeout=120000)
            page.wait_for_timeout(5000)
            state = page.evaluate('({url:location.href,loading:document.getElementById("loading").hidden,enabled:__game.input.enabled,you:__game.you})')
            print(json.dumps(state))
            (out / 'state.json').write_text(json.dumps(state, indent=2))
            assert state['loading'], 'The loading overlay still blocks a joined client'
            before = page.evaluate('({x:__game.you.x,y:__game.you.y})')
            page.keyboard.down('KeyW')
            page.wait_for_timeout(1000)
            page.keyboard.up('KeyW')
            after = page.evaluate('({x:__game.you.x,y:__game.you.y})')
            print('movement', before, after)
            assert before != after, 'W did not move the player'
            assert not errors, '\n'.join(errors[:10])
            print('PASS rendered lab entry and ordinary keyboard movement')
        finally:
            page.screenshot(path=str(out / 'lab.png'))
            (out / 'page.txt').write_text(page.locator('body').inner_text())
            (out / 'errors.json').write_text(json.dumps(errors, indent=2))
            print('browser errors', errors[:10])
            browser.close()
finally:
    server.terminate()
    try:
        server.wait(timeout=5)
    except subprocess.TimeoutExpired:
        server.kill()
        server.wait()
    log.close()
