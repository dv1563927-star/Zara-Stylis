"""Recorrido local del asistente con el catálogo de demostración."""
import os
from playwright.sync_api import expect, sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    page = browser.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(5500)
    page.goto(os.getenv("BASE_URL", "http://localhost:3000"), wait_until="networkidle")

    def guide():
        page.click("nav [data-tab=guide]")

    def send(message):
        page.fill("#guide-text", message)
        page.click("#guide-send")

    def selection():
        return page.locator("#guide-pieces select").evaluate_all("els => els.map(el => el.value)")

    guide()
    send("Quiero una camisa blanca y un pantalón negro para una cena")
    assert page.locator("#guide-pieces .kind").all_text_contents() == ["Camisa", "Pantalón", "Accesorio"]
    first = selection()
    assert first[0] == "Blanco" and first[2] == "Negro"
    expect(page.locator("#guide-pieces")).to_contain_text("ancho 45 cm")
    controls = page.locator("#guide-pieces select")
    controls.nth(0).select_option("Rojo")
    expect(controls.nth(1).locator("option:disabled")).to_contain_text("Agotada")
    controls.nth(1).select_option(label="M")
    expect(page.locator("#guide-pieces")).to_contain_text("ancho 47 cm")
    assert selection()[2:] == first[2:]
    page.locator("#guide-pieces .card-title").first.click()
    expect(page.locator(".variant-list")).to_contain_text("Azul")
    page.keyboard.press("Escape")
    send("No me gusta la camisa roja")
    second = selection()
    assert second[0] != "Rojo" and second[2:] == first[2:]
    send("Conserva la camisa y cambia el pantalón")
    third = selection()
    assert third[:2] == second[:2] and third[3] != second[3] and third[4:] == second[4:]
    page.click("#guide-next")
    assert selection() != third
    page.click("#guide-summary [data-tab=basket]")
    page.reload(wait_until="networkidle")
    guide()
    expect(page.locator("#conversation")).to_contain_text("No me gusta la camisa roja")
    page.locator("#guide-history button").first.click()
    assert selection() == first
    send("Quiero un vestido")
    assert selection() == first
    page.fill("#guide-budget", "1")
    send("Otra propuesta")
    expect(page.locator("#conversation p").last).to_contain_text("límite")
    page.fill("#guide-budget", "150")
    page.locator("#guide-budget").blur()
    for width in (320, 375, 540, 768, 960, 1280):
        page.set_viewport_size({"width": width, "height": 800})
        assert page.evaluate("document.documentElement.scrollWidth") == width

    def unavailable(route):
        response = route.fetch()
        products = response.json()
        for p in products:
            if p["id"] == int(first[1]):
                p["stock"] = 0
        route.fulfill(response=response, json=products)

    page.locator("#guide-buy").scroll_into_view_if_needed()
    page.route("**/api/catalogo", unavailable, times=1)
    page.click("#guide-buy")
    expect(page.locator("#conversation p").last).to_contain_text("disponibilidad")
    assert page.inner_text("#basket-count") == "0 prendas"
    page.reload(wait_until="networkidle")
    guide()
    page.click("#guide-buy")
    expect(page.locator("#basket-count")).to_have_text("3 prendas")
    expect(page.locator("#basket-items")).to_contain_text("Camisa amplia")
    guide()
    expect(page.locator("#guide-history button")).to_have_count(0)
    page.click("nav [data-tab=studio]")
    page.click("#studio button[type=submit]")
    page.click("#guide-import")
    assert len(selection()) == 6
    assert not errors, errors
    browser.close()
