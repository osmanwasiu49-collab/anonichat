# Run against a local server: python tests/smoke.py [url]
import sys, time, uuid
from playwright.sync_api import sync_playwright

url = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8787').rstrip('/') + '/'
name = 'u' + uuid.uuid4().hex[:10]

with sync_playwright() as p:
    browser = p.chromium.launch()
    owner, sender = browser.new_page(), browser.new_page()
    errors = []
    for page in (owner, sender):
        page.on('pageerror', lambda e: errors.append(str(e)))
    owner.goto(url); owner.click('#swap'); owner.fill('#email', name + '@example.com'); owner.fill('#pw', 'password123'); owner.check('#age'); owner.click('#go')
    owner.fill('#u', name); owner.fill('#n', 'Test'); owner.click('#save'); owner.wait_for_selector('.tabs')
    sender.goto(url + '#u/' + name); sender.fill('#text', 'hi'); sender.click('#send'); sender.click('text=Open chat')
    owner.click('[data-t=New]'); owner.click('.row', timeout=9000); owner.wait_for_selector('.m')
    owner.fill('#text', 'hello'); owner.click('#send')
    sender.wait_for_selector('text=hello', timeout=3000)
    sender.wait_for_selector('#box:not([hidden])')
    time.sleep(1)
    start = time.time()
    sender.fill('#text', 'instant'); sender.click('#send')
    owner.wait_for_selector('.m:has-text("instant")', timeout=2500)
    print(f'delivered in {time.time() - start:.2f}s')
    owner.wait_for_selector('.m.me .tick.read', timeout=3000)
    owner.screenshot(path='/tmp/chat.png')
    sender.type('#text', 'typing now'); owner.wait_for_selector('#typing:not([hidden])', timeout=2500)
    sender.fill('#text', 'kys'); sender.click('#send'); sender.wait_for_selector('text=looks abusive')
    owner.screenshot(path='/tmp/chat.png')
    owner.click('.m.me'); owner.click('dialog button[value=yes]'); sender.wait_for_selector('#log >> text=hello', state='detached', timeout=3000)
    owner.click('.back'); owner.click('[data-t=Chats]'); owner.wait_for_selector('.row'); time.sleep(1); owner.screenshot(path='/tmp/home.png')
    time.sleep(1); owner.screenshot(path='/tmp/home.png')
    owner.click('#find'); owner.fill('#search', 'zzzz'); assert not owner.is_visible('.row'); owner.click('#toMe'); assert owner.is_visible('#out')
    time.sleep(1); owner.screenshot(path='/tmp/me.png'); owner.click('#toChats')
    owner.goto(url + '#u/' + name); owner.wait_for_selector('text=This is your page'); assert not owner.is_visible('#send')
    owner.goto(url); owner.click('#card'); owner.wait_for_selector('#preview[src^=blob]')
    owner.click('[data-theme=Violet]'); time.sleep(1)
    with owner.expect_download() as d: owner.click('#download')
    d.value.save_as('/tmp/card.png')
    owner.goto(url); owner.click('.row'); owner.click('summary'); owner.click('#tocard'); owner.wait_for_selector('#preview[src^=blob]'); time.sleep(1); owner.screenshot(path='/tmp/studio.png')
    owner.goto(url)
    owner.click('#toMe')
    owner.click('#edit'); owner.click('.danger summary'); owner.fill('#dp', 'password123'); owner.click('#del'); owner.wait_for_selector('#email')
    assert not errors, errors
    print('PASS')
    browser.close()
