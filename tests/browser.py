"""Pruebas sin red. Los hosts de la web, OAuth y GitHub siempre se interceptan en Chromium."""
import argparse
import base64
import hashlib
import json
import mimetypes
import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path
from urllib.parse import unquote, urlparse

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
DOMAIN = "https://mariauxi.com"
OAUTH = "mariauxi-oauth.riano200612.workers.dev"
REPO = "/repos/riano200612-jpg/mariauxi"
TEST_MARKER = "identidad-sintetica-del-navegador"
RESPONSE = """<!doctype html><meta charset="utf-8"><script>
const dest = 'https://mariauxi.com';
window.addEventListener('message', e => {
  if (e.origin === dest && e.data === 'authorizing:github') {
    opener.postMessage('authorization:github:success:' + JSON.stringify({token:'identidad-sintetica-del-navegador'}), dest);
  }
});
opener.postMessage('authorizing:github', dest);
</script>"""


def build(root, out, sha="a" * 40, branch="main"):
    env = dict(os.environ, CF_PAGES_BRANCH=branch, CF_PAGES_COMMIT_SHA=sha)
    subprocess.run(["node", "node_modules/.bin/eleventy", "--output=" + str(out)],
                   cwd=root, env=env, check=True, stdout=subprocess.DEVNULL)


def fingerprint(data):
    return hashlib.sha256(data).hexdigest()[:40]


class OfflineSite:
    def __init__(self, output):
        self.output = output
        self.files = {}
        self.blobs = {}
        self.head = "a" * 40
        self.tree = "b" * 40
        self.can_edit = True
        self.sent = []
        self.errors = []
        self.modified = {}
        self.pending = {}
        self.blocked = []
        self.reject_ref = False
        self.csp = next(line.split(": ", 1)[1] for line in (output / "_headers").read_text().splitlines()
                        if "Content-Security-Policy:" in line)
        for folder in ["editorial", "img", "videos", "docum"]:
            for file in (ROOT / folder).rglob("*"):
                if not file.is_file():
                    continue
                name = file.relative_to(ROOT).as_posix()
                data = file.read_bytes() if folder == "editorial" else None
                self.record(name, data, file.stat().st_size)

    def record(self, name, data, size):
        sha = fingerprint(data if data else name.encode())
        if data:
            self.blobs[sha] = data
        self.files[name] = {"path": name, "mode": "100644", "type": "blob", "sha": sha, "size": size}
        return sha

    def github(self, req, path):
        assert req.headers["authorization"] == "Bearer " + TEST_MARKER
        if path == "/user":
            return {"login": "editor-local", "id": 1024}
        assert path.startswith(REPO)
        path = path[len(REPO):]
        if req.method == "GET":
            if path == "":
                return {"permissions": {"push": self.can_edit}}
            if path == "/git/ref/heads/main":
                return {"object": {"sha": self.head}}
            if path == "/git/commits/" + self.head:
                return {"tree": {"sha": self.tree}}
            if path == "/git/trees/" + self.tree:
                return {"tree": list(self.files.values()), "truncated": False}
            if path.startswith("/git/blobs/"):
                blob = self.blobs[path.split("/")[-1]]
                return {"content": base64.encodebytes(blob).decode(), "encoding": "base64"}
        assert self.can_edit
        body = req.post_data_json
        self.sent.append((req.method, path))
        if req.method == "POST" and path == "/git/blobs":
            assert body["encoding"] == "base64"
            data = base64.b64decode(body["content"])
            sha = fingerprint(data)
            self.blobs[sha] = data
            return {"sha": sha}
        if req.method == "POST" and path == "/git/trees":
            assert body["base_tree"] == self.tree
            self.pending = {}
            for row in body["tree"]:
                assert row["type"] == "blob" and row["mode"] == "100644"
                assert row["path"].startswith(("editorial/", "img/uploads/"))
                self.pending[row["path"]] = row["content"].encode() if "content" in row else self.blobs[row["sha"]]
            self.next_tree = fingerprint(req.post_data.encode())
            return {"sha": self.next_tree}
        if req.method == "POST" and path == "/git/commits":
            assert body["parents"] == [self.head] and body["tree"] == self.next_tree
            self.next_head = fingerprint(req.post_data.encode())
            return {"sha": self.next_head}
        if req.method == "PATCH" and path == "/git/refs/heads/main":
            assert body == {"sha": self.next_head, "force": False}
            if self.reject_ref:
                return None
            self.head = self.next_head
            self.tree = self.next_tree
            for name, value in self.pending.items():
                self.record(name, value, len(value))
                self.modified[name] = value
            return {"object": {"sha": self.head}}
        raise AssertionError((req.method, path))

    def serve(self, route):
        req = route.request
        url = urlparse(req.url)
        path = unquote(url.path)
        try:
            if url.hostname == "api.github.com":
                headers = {
                    "Access-Control-Allow-Origin": DOMAIN, "Access-Control-Allow-Headers": "Authorization,Content-Type,Cache-Control,Pragma",
                    "Access-Control-Allow-Methods": "GET,POST,PATCH,OPTIONS",
                }
                if req.method == "OPTIONS":
                    return route.fulfill(status=204, headers=headers)
                result = self.github(req, path)
                return route.fulfill(status=422 if result is None else 200, headers=headers, json=result or {})
            if url.hostname == OAUTH:
                assert req.method == "GET" and path == "/auth" and url.query == "provider=github"
                return route.fulfill(content_type="text/html", body=RESPONSE)
            if url.hostname not in ["mariauxi.com", "mariauxi-staging.pages.dev"]:
                self.blocked.append((req.method, url.hostname))
                return route.fulfill(status=200, body="", content_type="text/html" if req.resource_type == "document" else "text/css")
            assert req.method == "GET"
            if path == "/admin/version.json":
                return route.fulfill(json={"commit": self.head})
            if path.endswith("/"):
                path += "index.html"
            name = path.lstrip("/")
            file = (self.output / name).resolve()
            assert file.is_relative_to(self.output.resolve())
            if name in self.modified:
                data = self.modified[name]
            elif file.is_file():
                data = file.read_bytes()
            else:
                return route.fulfill(status=404, body="")
            mime = mimetypes.guess_type(name)[0] or "application/octet-stream"
            if mime.startswith("text/") or name.endswith(".mjs"):
                mime += "; charset=utf-8"
            headers = {}
            if path.startswith("/admin/"):
                headers["Content-Security-Policy"] = self.csp
                headers["X-Content-Type-Options"] = "nosniff"
            if req.headers.get("range") and mime.startswith("video/"):
                start = int(req.headers["range"].split("=")[1].split("-")[0])
                headers["Content-Range"] = f"bytes {start}-{len(data)-1}/{len(data)}"
                return route.fulfill(status=206, headers=headers, content_type=mime, body=data[start:])
            return route.fulfill(headers=headers, content_type=mime, body=data)
        except Exception as exc:
            self.errors.append((path, str(exc)))
            route.abort()
            raise

    def browser(self, browser, width=1440, height=980):
        context = browser.new_context(viewport={"width": width, "height": height}, locale="es-CO",
                                      reduced_motion="reduce", service_workers="block")
        context.route("**/*", self.serve)
        page = context.new_page()
        page.set_default_timeout(6000)
        page.on("pageerror", lambda error: self.errors.append(("javascript", str(error))))
        page.on("console", lambda msg: self.errors.append(("CSP", msg.text)) if "violates the following" in msg.text else None)
        return page


def screen(page, path, name):
    if path:
        path.mkdir(parents=True, exist_ok=True)
        page.screenshot(path=path / (name + ".png"), animations="disabled")


def sign_in(page, new=True):
    if new:
        page.goto(DOMAIN + "/admin/")
    page.locator("#login").click()
    try:
        expect(page.locator("#studio")).to_be_visible(timeout=13000)
    except AssertionError:
        print("Acceso", page.locator("#login-status").text_content())
        raise


def no_overflow(page):
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), page.url


def check_admin(browser, output, screenshots):
    site = OfflineSite(output)
    page = site.browser(browser)
    try:
        page.goto("https://mariauxi-staging.pages.dev/admin/")
        expect(page.locator("#login")).to_be_disabled()
        page.goto(DOMAIN + "/admin/")
        expect(page.locator("#login")).to_be_enabled()
        screen(page, screenshots, "acceso")
        site.can_edit = False
        page.locator("#login").click()
        expect(page.locator("#login-status")).to_contain_text("no tiene permiso")
        expect(page.locator("#studio")).to_be_hidden()
        assert not site.sent
        site.can_edit = True
        sign_in(page, False)
        expect(page.locator(".project-tile")).to_have_count(5)
        screen(page, screenshots, "resumen")
        no_overflow(page)
        page.locator("#help").click()
        expect(page.locator("#dialog-content")).to_contain_text("El borrador se guarda en este navegador")
        page.get_by_role("button", name="Entendido").click()
        page.locator(".cover-panel").click()
        expect(page.locator("#field-subtitulo")).to_have_value("Descubre nuestra selección de proyectos inmobiliarios en Cartagena y recibe asesoría personalizada para vivir o invertir con confianza.")
        page.locator("#field-subtitulo").fill("Cambio aislado en la portada · Ñ & <texto>")
        expect(page.locator(".preview-content")).to_contain_text("<texto>")
        page.get_by_role("button", name="English").click()
        page.locator("#field-en-subtitulo").fill("Isolated home change")
        page.get_by_role("button", name="Español").click()
        screen(page, screenshots, "portada")
        assert not site.sent
        assert TEST_MARKER not in page.evaluate("JSON.stringify([localStorage,sessionStorage])")
        page.reload()
        sign_in(page, False)
        expect(page.locator("#field-subtitulo")).to_have_value("Cambio aislado en la portada · Ñ & <texto>")
        page.get_by_role("link", name="Páginas", exact=True).first.click()
        page.locator(".page-item").filter(has_text="Contacto").click()
        page.locator("#field-whatsapp").fill("no válido")
        page.locator("#review").click()
        expect(page.get_by_text("Publicar en la web", exact=True)).to_be_disabled()
        page.locator(".issue-link").first.click()
        page.locator("#field-whatsapp").fill("573000000000")
        page.locator('#navigation a[href="#proyectos"]').click()
        page.locator(".project-tile").filter(has_text="Vita Tower").click()
        page.locator("#field-title").fill("Vita editada")
        page.locator("#field-recorrido").fill("https://tour.panoee.net/iframe/ejemplo-local")
        page.get_by_role("button", name="Bajar foto 1", exact=True).click()
        expect(page.get_by_label("Pie de foto 1", exact=True)).to_have_value("Vista aérea")
        page.get_by_role("button", name="Cambiar Foto de portada", exact=True).click()
        screen(page, screenshots, "biblioteca")
        page.locator('input[type="file"]').set_input_files({"name":"falsa.jpg","mimeType":"image/jpeg","buffer":b"abc"})
        expect(page.locator("#dialog .error")).to_be_visible()
        page.locator('input[type="file"]').set_input_files(ROOT / "img/poster-mari.webp")
        expect(page.locator("#dialog")).not_to_be_visible()
        page.reload()
        sign_in(page, False)
        expect(page.locator('#field-cover .file-current')).to_contain_text("poster-mari-")
        expect(page.locator('#field-cover img')).to_have_attribute('src', re.compile('blob:.*'))
        page.locator("#review").click()
        screen(page, screenshots, "revision")
        assert not site.sent
        site.head = "c" * 40
        page.get_by_role("button", name="Publicar en la web").click()
        expect(page.locator("#dialog .error")).to_contain_text("versión más reciente")
        assert not site.sent
        page.locator("#dialog-close").click()
        page.reload()
        sign_in(page, False)
        page.locator("#review").click()
        page.get_by_role("button", name="Publicar en la web").click()
        expect(page.locator("#notice")).to_contain_text("Publicación confirmada", timeout=12000)
        assert len(site.modified) == 4, list(site.modified)
        assert [x[0] for x in site.sent] == ["POST", "POST", "POST", "PATCH"]
        assert "Cambio aislado" in site.modified["editorial/pagina/hero.md"].decode()
        expect(page.locator("#review")).to_be_disabled()
        page.locator("#logout").click()
        expect(page.locator("#login")).to_be_visible()
        assert not site.errors, site.errors
        assert not site.blocked, site.blocked
        print("OK · permisos, acceso, borradores, traducciones, galería, carga y publicación conjunta")
        return site
    except Exception:
        screen(page, screenshots, "error-admin")
        print("Errores detectados", site.errors)
        raise
    finally:
        page.context.close()



def check_mobile(browser, output, screenshots):
    site = OfflineSite(output)
    page = site.browser(browser, 390, 844)
    try:
        page.goto(DOMAIN + "/admin/")
        screen(page, screenshots, "acceso-movil")
        no_overflow(page)
        sign_in(page, False)
        screen(page, screenshots, "resumen-movil")
        no_overflow(page)
        page.get_by_role("button", name="Nuevo proyecto").click()
        page.locator("#new-title").fill("Vita Tower")
        expect(page.get_by_role("button", name="Crear borrador")).to_be_disabled()
        page.locator("#new-title").fill("Prueba Local")
        page.get_by_role("button", name="Crear borrador").click()
        page.locator("#field-sector").fill("Centro")
        page.locator("#field-descripcion").fill("Prueba de la nueva ficha")
        page.locator('#field-cover button').first.click()
        page.locator('#dialog input[type=search]').fill("01-fachada.webp")
        page.locator(".asset").first.click()
        page.get_by_role("button", name="Añadir fotografía").click()
        page.locator('#dialog input[type=search]').fill("01-fachada.webp")
        page.locator(".asset").first.click()
        page.get_by_label("Pie de foto 1", exact=True).fill("Una fachada")
        no_overflow(page)
        screen(page, screenshots, "galeria-movil")
        page.locator("#field-title").fill("Nombre editado sin perder la ruta")
        assert page.url.endswith("/prueba-local.md")
        page.locator("#review").click()
        expect(page.get_by_role("button", name="Publicar en la web")).to_be_enabled()
        page.get_by_role("button", name="Publicar en la web").click()
        expect(page.locator("#notice")).to_contain_text("Publicación confirmada", timeout=12000)
        assert list(site.modified) == ["editorial/proyectos/prueba-local.md"]
        page.locator("#open-menu").click()
        page.locator('#navigation a[href="#proyectos"]').click()
        expect(page.locator(".project-tile")).to_have_count(6)
        page.locator(".project-search").fill("núeva ruta")
        expect(page.locator(".project-tile:visible")).to_have_count(0)
        page.locator(".project-search").fill("centro")
        page.locator(".project-tile:visible").click()
        page.locator("#field-visible").uncheck()
        page.get_by_role("button", name="Descartar cambios").click()
        page.get_by_role("button", name="Descartar borrador").click()
        expect(page.locator("#field-visible")).to_be_checked()
        page.locator("#open-menu").click()
        page.locator('#navigation a[href="#medios"]').click()
        page.locator(".library-tools select").select_option("pdf")
        expect(page.locator(".asset")).to_have_count(5)
        no_overflow(page)
        page.locator("#open-menu").click()
        page.locator('#navigation a[href="#sitio"]').click()
        page.locator("#field-seo-title").fill("Título de prueba")
        page.locator("#review").click()
        site.reject_ref = True
        page.get_by_role("button", name="Publicar en la web").click()
        expect(page.locator("#dialog .error")).to_contain_text("versión más reciente")
        assert len(site.modified) == 1
        page.locator("#dialog-close").click()
        page.reload()
        sign_in(page, False)
        expect(page.locator("#field-seo-title")).to_have_value("Título de prueba")
        # Otra sesión sube una revisión del mismo documento mientras hay un borrador local.
        changed_path = 'editorial/configuracion/sitio.md'
        remote = site.blobs[site.files[changed_path]['sha']].replace(b'title: ', b'title: Actualizado ')
        site.record(changed_path, remote, len(remote))
        site.head = "d" * 40
        page.reload()
        sign_in(page, False)
        page.locator("#review").click()
        expect(page.get_by_role("button", name="Publicar en la web")).to_be_disabled()
        expect(page.locator("#dialog .before")).to_contain_text("Actualizado")
        page.get_by_role("button", name="Usar versión de GitHub").click()
        expect(page.locator("#field-seo-title")).to_have_value(re.compile("Actualizado .*"))
        expect(page.locator("#review")).to_be_disabled()
        # Un segundo editor en el mismo navegador no puede sobrescribir este borrador.
        second = page.context.new_page()
        sign_in(second)
        page.locator("#field-seo-title").fill("Borrador en la primera pestaña")
        expect(second.locator("#notice")).to_contain_text("otra pestaña")
        expect(second.locator("#review")).to_be_disabled()
        assert second.locator("#content").evaluate("el => el.inert")
        second.close()
        for width in [320, 360, 390, 430, 768, 980, 1200]:
            page.set_viewport_size({"width": width, "height": 850})
            no_overflow(page)
        assert not site.errors, site.errors
        print("OK · móvil, alta, galería, filtros de biblioteca, cancelación y rechazo sin perder cambios")
        return site
    except Exception:
        screen(page, screenshots, "error-movil")
        print("Errores móvil", site.errors)
        raise
    finally:
        page.context.close()


def verify_build(browser, tmp, changes):
    source = Path(tmp) / "checkout"
    source.mkdir()
    for entry in ROOT.iterdir():
        if entry.name == "node_modules":
            (source / entry.name).symlink_to(entry, target_is_directory=True)
        elif entry.name not in (".git", "_site", ".wrangler", "tests", "docs") and not entry.name.startswith(".env"):
            if entry.is_dir():
                shutil.copytree(entry, source / entry.name)
            else:
                shutil.copy2(entry, source / entry.name)
    for path, data in changes.items():
        (source / path).write_bytes(data)
    out = Path(tmp) / "modified"
    build(source, out)
    site = OfflineSite(out)
    page = site.browser(browser)
    try:
        page.goto(DOMAIN + "/")
        expect(page.locator(".signature-lead")).to_have_text("Cambio aislado en la portada · Ñ & <texto>")
        expect(page.locator(".lux-project-card")).to_have_count(6)
        expect(page.locator("#private-whatsapp")).to_have_attribute("href", re.compile("https://wa.me/573000000000.*"))
        expect(page.locator('script[src*="/js/private-collection.js"]')).to_have_attribute("src", re.compile(r".*\?v=[0-9a-f]{12}$"))
        expect(page.locator("#vita-tower h3 a")).to_have_text("Vita editada")
        page.locator(".nav-links [data-lang=en]").click()
        expect(page.locator(".signature-lead")).to_have_text("Isolated home change")
        page.locator(".nav-links [data-lang=es]").click()
        expect(page.locator(".signature-lead")).to_have_text("Cambio aislado en la portada · Ñ & <texto>")
        expect(page.locator('#prueba-local h3 a')).to_have_text("Nombre editado sin perder la ruta")
        page.locator("#private-search").fill("Centro")
        expect(page.locator(".lux-project-card:visible")).to_have_count(1)
        page.locator("#prueba-local .signature-property-main").click()
        expect(page.locator("h1")).to_have_text("Nombre editado sin perder la ruta")
        expect(page.locator(".slide")).to_have_count(1)
        expect(page.locator(".caption")).to_have_text("Una fachada")
        assert (out / "prueba-local" / "index.html").is_file()
        assert "/prueba-local/" in (out / "sitemap.xml").read_text()
        assert not (out / "editorial").exists()
        page.goto(DOMAIN + "/vita-tower/")
        expect(page.locator(".caption")).to_have_text("Vista aérea")
        expect(page.locator('script[src*="/js/oporto-tour.js"]')).to_have_attribute("src", re.compile(r".*\?v=[0-9a-f]{12}$"))
        page.locator("#oporto-tour-start").click()
        expect(page.locator("#oporto-tour-viewer iframe")).to_have_attribute("src", "https://tour.panoee.net/iframe/ejemplo-local")
        assert not site.errors, site.errors
        print("OK · recompilación de cambios del navegador, datos del formulario, idiomas y ficha nueva en la web")
    finally:
        page.context.close()


def public_pages(browser, output, screenshots):
    for width,height in [(1440,980),(390,844)]:
        site = OfflineSite(output)
        page = site.browser(browser,width,height)
        try:
            page.goto(DOMAIN + "/")
            expect(page.locator(".lux-project-card")).to_have_count(5)
            expect(page.locator("#signature-filter-count")).to_have_text("5 proyectos")
            expect(page.locator("#lead-form")).to_have_attribute("action","https://formspree.io/f/xgoqdogn")
            expect(page.locator("#hero-video-bg source")).to_have_attribute("src","/videos/Vita_Tower_Portada_Cierre_Luz_Dorada.mp4")
            no_overflow(page)
            page.locator(".signature-filters [data-sector=manga]").click()
            expect(page.locator(".lux-project-card:visible")).to_have_count(2)
            page.locator(".signature-filters [data-sector=all]").click()
            page.locator("#private-search").fill("itaca")
            expect(page.locator(".lux-project-card:visible")).to_have_count(1)
            page.locator("#private-search").fill("")
            page.locator('[data-save="itaca-tower"]').click()
            page.locator("#signature-saved-filter").click()
            expect(page.locator(".lux-project-card:visible")).to_have_count(1)
            page.locator("#signature-saved-filter").click()
            page.locator('#private-compare-options input[value="vita-tower"]').check()
            page.locator('#private-compare-options input[value="reserva-90-neo"]').check()
            expect(page.locator(".private-compare-card")).to_have_count(2)
            page.locator('[data-inquire="oporto"]').click()
            expect(page.locator("#proyecto")).to_have_value("oporto")
            page.locator("#collection-title").scroll_into_view_if_needed()
            screen(page, screenshots, "publica-" + str(width))
            totals = 0
            for slug in ["vita-tower", "oporto-tower", "reserva-90-neo", "itaca-tower", "marduk-tower"]:
                page.goto(DOMAIN + "/" + slug + "/")
                assert page.locator(".brochure").get_attribute("href").endswith(".pdf")
                totals += page.locator(".slide").count()
                no_overflow(page)
                page.locator("[data-step='1']").click()
                expect(page.locator(".counter")).to_contain_text("02 /")
                page.locator("#oporto-tour-start").click()
                expect(page.locator("#oporto-tour-viewer iframe")).to_have_count(1)
                page.locator("#oporto-tour-close").click()
                expect(page.locator("#oporto-tour-viewer iframe")).to_have_count(0)
                if slug in ("vita-tower","reserva-90-neo"):
                    video = page.locator(".vita-film video")
                    expect(video).to_have_count(1)
                    assert video.evaluate("""async el => {
                        const image = new Image();
                        image.src = el.poster;
                        await image.decode();
                        return image.naturalWidth > 0 && image.naturalHeight > 0;
                    }"""), slug
            assert totals == 32
            assert not [r for r in site.blocked if r[0] != "GET"], site.blocked
            assert not site.errors, site.errors
            print(f"OK · web pública a {width}px, búsqueda, favoritos, comparación, formulario, galerías, 360° y videos")
        except Exception:
            screen(page, screenshots, "error-publica-" + str(width))
            print("Errores web", site.errors)
            raise
        finally:
            page.context.close()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--site", type=Path)
    parser.add_argument("--screens", type=Path)
    parser.add_argument("--only", choices=("desktop","mobile","public"))
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as p:
        output = args.site or Path(tmp) / "site"
        if not args.site:
            build(ROOT, output)
        chrome = os.environ.get("CHROMIUM_PATH") or shutil.which("chromium")
        browser = p.chromium.launch(executable_path=chrome, headless=True)
        try:
            if args.only == "public":
                return public_pages(browser, output, args.screens)
            if args.only == "mobile":
                return check_mobile(browser, output, args.screens)
            if args.only == "desktop":
                return check_admin(browser, output, args.screens)
            desktop = check_admin(browser, output, args.screens)
            mobile = check_mobile(browser, output, args.screens)
            verify_build(browser, tmp, {**desktop.modified, **mobile.modified})
            public_pages(browser, output, args.screens)
        finally:
            browser.close()


if __name__ == "__main__":
    main()
