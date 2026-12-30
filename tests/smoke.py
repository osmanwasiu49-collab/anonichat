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
    sender.goto(url + '#u/' + name); sender.fill('#text', 'hi'); sender.click('#send'); sender.wait_for_selector('#log .m')
    sender.fill('#text', 'second'); sender.click('#send'); sender.wait_for_selector('.m:has-text("second")')
    sender.goto(url + '#u/' + name); sender.wait_for_selector('#log .m:has-text("second")')
    owner.click('[data-t=New]'); assert owner.locator('.row').count() == 1
    owner.click('.row', timeout=9000); owner.wait_for_selector('.unreadline')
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
    sender.click('.m:has-text("hello")', button='right'); sender.click('dialog.sheet button[value=reply]'); sender.fill('#text', 'quoting you'); sender.press('#text', 'Enter')
    owner.wait_for_selector('.m .quote:has-text("hello")', timeout=3000)
    owner.click('.m.me', button='right'); owner.click('dialog.sheet button[value=del]'); owner.click('#ask button[value=yes]'); sender.wait_for_selector('.m .text:text-is("hello")', state='detached', timeout=3000)
    owner.click('.back'); owner.click('[data-t=Chats]'); sender.fill('#text', 'live list'); sender.click('#send'); owner.wait_for_selector('.row.unread:has-text("live list")', timeout=2500); owner.click('.row'); owner.wait_for_selector('#log'); owner.click('.back'); owner.click('[data-t=Chats]'); owner.wait_for_selector('.row'); time.sleep(1); owner.screenshot(path='/tmp/home.png')
    time.sleep(1); owner.screenshot(path='/tmp/home.png')
    owner.click('#find'); owner.fill('#search', 'zzzz'); assert not owner.is_visible('.row'); owner.click('#toMe'); assert owner.is_visible('#out')
    time.sleep(1); owner.screenshot(path='/tmp/me.png'); owner.click('#toChats')
    owner.goto(url); owner.click('.row', button='right'); owner.click('dialog.sheet button[value=pin]'); owner.wait_for_selector('.feature:has-text("Pinned")')
    owner.click('.feature'); owner.set_viewport_size({'width': 1100, 'height': 700}); owner.reload(); owner.wait_for_selector('#side .row'); time.sleep(1); owner.screenshot(path='/tmp/wide.png'); owner.set_viewport_size({'width': 390, 'height': 780})
    owner.goto(url + '#u/' + name); owner.wait_for_selector('text=This is your page'); assert not owner.is_visible('#send')
    owner.goto(url); owner.click('#card'); owner.wait_for_selector('#preview[src^=blob]')
    owner.click('[data-theme=Violet]'); time.sleep(1)
    with owner.expect_download() as d: owner.click('#download')
    d.value.save_as('/tmp/card.png')
    owner.goto(url); owner.click('.feature'); owner.click('summary'); owner.click('#tocard'); owner.wait_for_selector('#preview[src^=blob]'); time.sleep(1); owner.screenshot(path='/tmp/studio.png')
    owner.goto(url)
    owner.click('#toMe')
    owner.click('#edit'); owner.click('.danger summary'); owner.fill('#dp', 'password123'); owner.click('#del'); owner.wait_for_selector('#email')
    assert not errors, errors
    print('PASS')
    browser.close()
