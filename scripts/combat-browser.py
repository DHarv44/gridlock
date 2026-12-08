"""Rendered unmuted lab + native keyboard shortcuts. CI: Playwright 1.57, Chromium, Xvfb/xdotool.
Permission is granted/denied in this disposable test profile, never in a user's browser.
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
with socket.socket() as sock:
    sock.bind(('127.0.0.1', 0))
    port = sock.getsockname()[1]
base = f'http://127.0.0.1:{port}'
log = (out / 'server.log').open('w')
server = subprocess.Popen(['node', '--import', 'tsx', 'scripts/combat-lab.ts', str(port)], stdout=log, stderr=subprocess.STDOUT)
errors, results, diagnostics = [], [], []

def passed(label):
    print('PASS ' + label, flush=True)
    results.append(label)

def native(keys):
    # These go through the X server / browser accelerators, not DOM dispatch or CDP key injection.
    ids = subprocess.check_output(['xdotool', 'search', '--onlyvisible', '--class', 'chromium'], text=True).split()
    if not ids:
        raise RuntimeError('No visible Chromium window')
    subprocess.run(['xdotool', 'windowfocus', '--sync', ids[-1]], check=True)
    subprocess.run(['xdotool', 'key', '--clearmodifiers', keys], check=True)

try:
    for _ in range(120):
        if server.poll() is not None:
            raise RuntimeError('Lab exited during startup')
        try:
            with urlopen(base + '/api/health', timeout=1) as response:
                if response.status == 200:
                    break
        except OSError:
            time.sleep(.25)
    else:
        raise RuntimeError('Lab did not start')
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=False, args=['--enable-unsafe-swiftshader'])
        context = browser.new_context(viewport={'width': 1280, 'height': 800})
        page = context.new_page()
        page.on('dialog', lambda d: (errors.append('Unexpected browser dialog: ' + d.type), d.dismiss()))
        page.on('pageerror', lambda e: errors.append(e.stack or str(e)))
        page.on('console', lambda m: errors.append('console: ' + m.text) if m.type == 'error' else None)
        page.on('response', lambda r: errors.append(f'HTTP {r.status}: {r.url}') if r.status >= 400 else None)
        cdp = context.new_cdp_session(page)
        for permission in ['keyboard-lock', 'pointer-lock']:
            cdp.send('Browser.setPermission', {'permission': {'name': permission}, 'setting': 'granted', 'origin': base})
        try:
            # Deliberately UNMUTED: the previous lab's wrong music API shapes broke ordinary frames.
            page.goto(base + '/?play=CombatTester#LAB2')
            page.wait_for_function('window.__game && __game.you && document.getElementById("loading").hidden', timeout=120000)
            page.evaluate('''() => { window.__renders=0; const r=__game.stage.renderer, old=r.render.bind(r);
              r.render=(...args)=>{ window.__renders++; return old(...args); }; }''')
            page.wait_for_timeout(6000)
            assert page.evaluate('__renders') > 2, 'Renderer stopped after startup'
            assert not errors, '\n'.join(errors[:8])
            passed('unmuted lab finishes startup and keeps rendering without browser errors')

            page.evaluate('''() => { window.__keys=[]; for (const name of ['keydown','keyup','blur','focus'])
              window.addEventListener(name,e=>{__keys.push({type:e.type,code:e.code,target:e.target?.tagName}); if(__keys.length>40)__keys.shift();},true); }''')
            def diagnose(label):
                state = page.evaluate('''({mode:__game.viewMode, body:__game.you.body, seq:__game.seq,
                  enabled:__game.input.enabled, keys:[...__game.input.down], up:__game.input.held('footUp'),
                  bindings:__game.input.bindings.keys('footUp'), yaw:__game.input.fpYaw,
                  active:document.activeElement?.outerHTML.slice(0,300), focus:document.hasFocus(),
                  renders:__renders, locked:!!document.pointerLockElement, events:__keys})''')
                diagnostics.append({'label':label,**state}); print(label,json.dumps(state),flush=True)
            modes = set()
            for _ in range(3):
                mode = page.evaluate('__game.viewMode')
                modes.add(mode)
                before = page.evaluate('__game.you.body.slice(0,2)')
                diagnose('before '+mode)
                page.keyboard.down('w')
                try:
                    diagnose('held '+mode)
                    # Software-rendered CI frames vary; assert observed server movement instead of a fixed sleep.
                    page.wait_for_function('(a)=>Math.hypot(__game.you.body[0]-a[0],__game.you.body[1]-a[1])>.15', arg=before, timeout=10000)
                finally:
                    diagnose('after '+mode)
                    page.keyboard.up('w')
                page.screenshot(path=str(out / f'lab-{mode}.png'))
                page.keyboard.press('Backslash')
                page.wait_for_timeout(300)
            assert modes == {'first','chase','top'}, modes
            passed('ordinary W movement and camera switching work in all three views')

            page.keyboard.press('ControlLeft')
            page.wait_for_function('(__game.you.pose?.[0] ?? 0) > .9')
            page.keyboard.down('KeyW')
            page.wait_for_timeout(300)
            page.keyboard.up('KeyW')
            assert page.evaluate('(__game.you.pose?.[0] ?? 0) > .9'), 'Ctrl release untoggled crouch'
            page.keyboard.press('ControlLeft')
            page.wait_for_function('(__game.you.pose?.[0] ?? 0) < .1')
            passed('default Ctrl tap toggles crouch, remains crouched after release, and toggles back')

            # An unlocked, disposable tab is a negative control proving native Ctrl+W is genuine.
            control = context.new_page()
            control.goto('about:blank')
            control.bring_to_front()
            native('ctrl+w')
            for _ in range(30):
                if control.is_closed():
                    break
                page.wait_for_timeout(100)
            assert control.is_closed(), 'Native Ctrl+W negative control did not close the unlocked tab'
            page.bring_to_front()
            passed('native Ctrl+W closes an unlocked control tab')

            # Use the visible in-game action, not direct calls to navigator.keyboard.lock().
            if not page.evaluate('__game.input.enabled'):
                page.keyboard.press('Escape')
            # The visible banner is clicked with a free pointer in top view. First/chase
            # normally keep the pointer in the canvas; their accessible entry is the menu.
            for _ in range(3):
                if page.evaluate('__game.viewMode') == 'top':
                    break
                page.keyboard.press('Backslash')
                page.wait_for_timeout(300)
            page.locator('[data-keyboard-capture]').click()
            page.wait_for_function('__game.keyboardMode.capture.active', timeout=15000)
            page.evaluate('window.__identityBeforeCapture=__game')
            native('ctrl+w')
            page.wait_for_timeout(500)
            assert not page.is_closed(), 'Ctrl+W closed protected gameplay'
            assert page.evaluate('__game === __identityBeforeCapture && !!document.fullscreenElement')
            native('ctrl+r')
            page.wait_for_timeout(700)
            assert page.evaluate('__game === __identityBeforeCapture'), 'Ctrl+R reloaded protected gameplay'
            page.screenshot(path=str(out / 'lab-captured.png'))
            passed('native Ctrl+W and Ctrl+R remain in protected fullscreen gameplay')

            native('Escape')
            page.wait_for_function('!document.fullscreenElement && !__game.keyboardMode.capture.active')
            passed('native Escape exits fullscreen and releases keyboard capture')

            if not page.evaluate('__game.pane.isOpen'):
                page.keyboard.press('Escape')
            page.get_by_text('Protected fullscreen / capture keyboard', exact=True).click()
            page.wait_for_function('__game.keyboardMode.capture.active', timeout=15000)
            page.keyboard.press('KeyI')
            page.wait_for_function('__game.inventory.isOpen && !__game.keyboardMode.capture.active')
            page.keyboard.press('KeyI')
            assert not page.evaluate('__game.keyboardMode.capture.active'), 'Closing menu silently recaptured keys'
            native('Escape')
            page.wait_for_timeout(400)
            passed('pause-menu capture action works; inventory releases capture and does not silently recapture')

            # Refusal must never be reported as protection; the fallback remains playable.
            cdp.send('Browser.setPermission', {'permission': {'name': 'keyboard-lock'}, 'setting': 'denied', 'origin': base})
            if not page.evaluate('__game.pane.isOpen'):
                page.keyboard.press('Escape')
            page.get_by_text('Protected fullscreen / capture keyboard', exact=True).click()
            page.wait_for_function('__game.keyboardMode.capture.state === "denied"', timeout=15000)
            assert not page.evaluate('__game.keyboardMode.capture.active')
            assert 'not allowed' in page.locator('.keyboard-mode').inner_text()
            passed('denied keyboard permission shows an honest unprotected fallback')
            assert not errors, '\n'.join(errors[:8])
        finally:
            if not page.is_closed():
                page.screenshot(path=str(out / 'lab.png'))
                (out / 'page.txt').write_text(page.locator('body').inner_text())
                state = page.evaluate('({url:location.href,loading:document.getElementById("loading").hidden,enabled:window.__game?.input.enabled,capture:window.__game?.keyboardMode?.capture.state,you:window.__game?.you})')
                (out / 'state.json').write_text(json.dumps(state, indent=2))
            (out / 'results.json').write_text(json.dumps({'browser':browser.version,'passed':results,'errors':errors,'diagnostics':diagnostics}, indent=2))
            print('browser errors', errors[:8], flush=True)
            browser.close()
finally:
    server.terminate()
    try:
        server.wait(timeout=5)
    except subprocess.TimeoutExpired:
        server.kill(); server.wait()
    log.close()
