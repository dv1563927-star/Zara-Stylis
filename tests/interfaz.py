"""Prueba del catálogo de demostración sin Gemini, con Chromium y Playwright."""
import os
from playwright.sync_api import sync_playwright, expect

url = os.getenv("BASE_URL", "http://localhost:3000")
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    page = browser.new_page()
    page.goto(url, wait_until="networkidle")

    def tab(name):
        page.locator(f'nav [data-tab="{name}"]').click()

    def check_width(name):
        for width in (320, 375, 414, 768, 960, 1280):
            page.set_viewport_size({"width": width, "height": 800})
            actual = page.evaluate("document.documentElement.scrollWidth")
            assert actual == width, (name, width, actual)

    tab("studio")
    expect(page.locator("#currency")).to_have_value("EUR")
    for currency, amount in [("COP", "500000"), ("EUR", "150")]:
        page.select_option("#currency", currency)
        expect(page.locator("#budget")).to_have_value(amount)
        assert page.eval_on_selector("#budget", "e => e.checkValidity()")
    page.click("#studio button[type=submit]")
    expect(page.locator("#stock")).to_be_visible()
    check_width("studio")
    tab("catalog")
    check_width("catalog")
    page.locator("button:enabled", has_text="Añadir a la cesta").first.click()
    tab("basket")
    page.click("#complete-basket")
    expect(page.locator("#basket-suggestions > *").first).to_be_visible()
    check_width("basket")
    page.reload(wait_until="networkidle")
    expect(page.locator("#basket-count")).to_have_text("1 prenda")
    page.get_by_text("Quitar", exact=True).click()
    page.reload(wait_until="networkidle")
    expect(page.locator("#basket-count")).to_have_text("0 prendas")
    page.goto(url.rstrip("/") + "/admin.html")
    check_width("admin")
    browser.close()
