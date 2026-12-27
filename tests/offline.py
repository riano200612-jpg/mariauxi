"""Carga los bytes del HTML desde la prueba, sin servidor y con la red desactivada."""
import argparse
import os
import shutil
import subprocess
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]


def check(browser, source, folder, screens):
    context = browser.new_context(offline=True, viewport={"width": 1440, "height": 980}, service_workers="block",
                                  locale="es-CO", reduced_motion="reduce", accept_downloads=True)
    page = context.new_page()
    page.set_default_timeout(8000)
    errors, requests = [], []

    saved = folder / "copia.html"
    base = "https://panel-local.invalid/"
    docs = {base + "panel.html": source, base + "copia.html": saved}

    def block(route):
        if route.request.is_navigation_request() and route.request.url in docs:
            return route.fulfill(content_type="text/html;charset=utf-8", body=docs[route.request.url].read_bytes())
        requests.append(route.request.url[:160])
        route.abort()

    context.route("https://**/*", block)
    context.route("http://**/*", block)
    page.on("pageerror", lambda e: errors.append(str(e)[:500]))
    page.on("console", lambda msg: errors.append(msg.text[:500]) if msg.type == "error" else None)

    def capture(name):
        if screens:
            screens.mkdir(parents=True, exist_ok=True)
            page.screenshot(path=screens / ("local-" + name + ".png"), animations="disabled")

    try:
        page.goto(base + "panel.html")
        expect(page.locator("#studio")).to_be_visible()
        expect(page.locator("#login")).to_have_count(0)
        expect(page.locator(".option-card")).to_have_count(4)
        expect(page.locator("[href^='http']")).to_have_count(0)
        capture("panel")
        page.locator("#site-link").click()
        preview = page.frame_locator(".local-frame")
        expect(page.locator(".local-frame")).to_have_attribute("sandbox", "allow-same-origin")
        # Consultar el documento desde el panel. Las esperas de Playwright dentro de
        # un iframe instalan escuchas que el sandbox bloquea al hacer clic.
        viewer = page.locator(".local-frame")
        assert viewer.evaluate("""async frame => {
          const doc = frame.contentDocument;
          const img = doc.querySelector('.signature-property-photo img');
          doc.querySelector('#coleccion').scrollIntoView({block:'start'});
          await img.decode();
          return img.naturalWidth > 0 && !!doc.querySelector('#signature-title') &&
            doc.querySelectorAll('.lux-project-card').length === 5 &&
            !doc.querySelector("iframe,script,[href^='http'],[src^='http'],form[action],[onclick],[onload]") &&
            doc.querySelector('#lead-form button').disabled;
        }""")
        capture("vista")
        preview.locator("#oporto-tower .signature-property-main").click()
        expect(preview.locator("h1")).to_have_text("Oporto Tower")
        assert preview.locator(".vita-film .local-poster").get_attribute("src").startswith("blob:")
        assert viewer.evaluate("f=>f.contentWindow.scrollY") == 0
        expect(preview.locator(".oporto-tour")).to_have_count(1)
        expect(preview.locator(".gallery img")).to_have_count(16)
        assert preview.locator(".slide img").first.evaluate("async i=>{await i.decode();return i.naturalWidth>0}")
        capture("ficha")
        for slug in ["vita-tower", "marduk-tower", "itaca-tower", "reserva-90-neo"]:
            page.locator(".local-controls select").select_option(slug)
            assert viewer.evaluate("""async frame => {
                const doc = frame.contentDocument;
                await Promise.all([...doc.querySelectorAll('img')].map(img => {
                  img.loading = 'eager';
                  return img.decode();
                }));
                return doc.querySelectorAll('h1').length === 1 && !doc.querySelector('iframe,script');
            }"""), slug
        page.locator(".local-controls select").select_option("")
        expect(preview.locator("#signature-title")).to_be_visible()
        page.locator(".local-controls").get_by_text("English").click()
        expect(preview.locator("html")).to_have_attribute("lang", "en")
        page.get_by_role("button", name="Volver a editar").click()
        page.locator('.option-card[href$="apariencia.md"]').click()
        page.get_by_role("button", name="Terracota").click()
        expect(page.locator("#field-tinta input[type=color]")).to_have_value("#402927")
        capture("diseno")
        page.locator("#navigation a[href='#paginas']").click()
        page.locator(".page-item").filter(has_text="Portada").click()
        page.locator("#field-titulo").fill("Mi *borrador* & <texto>")
        page.locator("#field-poster button").first.click()
        page.locator("input[type=file]").set_input_files(ROOT / "img/poster-mari.webp")
        expect(page.locator("#dialog")).not_to_be_visible()
        page.reload()
        expect(page.locator("#field-titulo")).to_have_value("Mi *borrador* & <texto>")
        page.locator("#site-link").click()
        expect(preview.locator("#signature-title")).to_have_text("Mi borrador & <texto>")
        expect(preview.locator("body")).to_have_css("background-color", "rgb(253, 247, 241)")
        page.get_by_role("button", name="Volver a editar").click()
        page.locator("#review").click()
        expect(page.get_by_role("button", name="Publicar en la web")).to_have_count(0)
        capture("descarga")
        with page.expect_download() as event:
            page.get_by_role("button", name="Descargar borrador").click()
        event.value.save_as(saved)
        assert saved.stat().st_size > source.stat().st_size
        page.goto(base + "copia.html")
        expect(page.locator("#studio")).to_be_visible()
        expect(page.locator("#review")).to_be_disabled()
        page.locator("#navigation a[href='#inicio']").click()
        expect(page.locator(".cover-panel h2")).to_have_text("Mi borrador & <texto>")
        assert page.locator(".cover-art img").evaluate("async i=>{await i.decode();return i.naturalWidth>0}")
        page.set_viewport_size({"width": 390, "height": 844})
        page.locator("#open-menu").click()
        page.locator("#navigation a[href='#personalizar']").click()
        expect(page.locator(".option-card")).to_have_count(4)
        capture("movil")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
        page.locator("#open-menu").click()
        page.locator(".mobile-site").click()
        expect(preview.locator("#signature-title")).to_have_text("Mi borrador & <texto>")
        assert preview.locator("html").evaluate("e=>e.scrollWidth <= e.clientWidth+1")
        page.get_by_role("button", name="Volver a editar").click()
        # Simular el modo de privacidad de un lector que no permite guardar en el dispositivo.
        page.add_init_script("""if (window === window.top) {
          Object.defineProperty(window, "localStorage", {
            get() { throw new DOMException("Almacenamiento restringido", "SecurityError"); }
          });
        }""")
        page.goto(base + "panel.html")
        expect(page.locator("#notice")).to_contain_text("Descarga el borrador antes de cerrar")
        page.set_viewport_size({"width": 320, "height": 740})
        page.locator('.option-card[href$="apariencia.md"]').click()
        page.get_by_role("button", name="Manglar").click()
        expect(page.locator("#field-tinta input[type=color]")).to_have_value("#163c38")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
        page.locator("#review").click()
        with page.expect_download() as rescue:
            page.get_by_role("button", name="Descargar borrador").click()
        recovered = folder / "sin-almacenamiento.html"
        rescue.value.save_as(recovered)
        docs[base + "recuperado.html"] = recovered
        page.goto(base + "recuperado.html")
        page.locator('.option-card[href$="apariencia.md"]').click()
        expect(page.locator("#field-tinta input[type=color]")).to_have_value("#163c38")
        expect(page.locator("#review")).to_be_disabled()
        assert not errors, errors[:4]
        assert not requests, requests[:4]
        print("OK · HTML sin conexión, vista local, 5 fichas, edición, recuperación y reapertura de una copia con foto")
        print("OK · edición y descarga en móvil de 320 px sin almacenamiento persistente")
        print("OK · sin inicio de sesión, publicación, envíos ni peticiones HTTP externas")
    except Exception:
        print("Errores", errors[:5], "Solicitudes", requests[:4])
        print("Estado", page.locator("body").inner_text()[:300])
        capture("error")
        raise
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--file", type=Path)
    parser.add_argument("--screens", type=Path)
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as folder, sync_playwright() as playwright:
        source = args.file or Path(folder) / "panel.html"
        if not args.file:
            subprocess.run(["node", "scripts/demo-local.mjs", str(source)], cwd=ROOT, check=True)
        chrome = os.environ.get("CHROMIUM_PATH") or shutil.which("chromium")
        browser = playwright.chromium.launch(executable_path=chrome, headless=True)
        try:
            check(browser, source, Path(folder), args.screens)
        finally:
            browser.close()


if __name__ == "__main__":
    main()
