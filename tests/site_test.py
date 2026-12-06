"""Tests navigateur du site Lahmim Ops (Playwright, Python).

Prérequis :
  - le site servi sur SITE_URL (par défaut http://localhost:8080/)
  - l'API de contact sur API_URL (par défaut http://localhost:3000), avec
    ALLOWED_ORIGINS contenant l'origine du site
  - pour le test « avec API » : une copie de docs/ dont la balise
    <meta name="lahmim-api"> contient API_URL, servie sur API_SITE_URL
    (son origine doit figurer dans ALLOWED_ORIGINS de l'API). Sans
    API_SITE_URL, ce test est sauté et signalé comme tel.
  - pip install playwright && python -m playwright install chromium

Lancement :  python tests/site_test.py
Les captures d'écran sont écrites dans tests/screenshots/ (ignoré par git).
"""
import os
import re
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

SITE_URL = os.environ.get("SITE_URL", "http://localhost:8080/")
API_URL = os.environ.get("API_URL", "http://localhost:3000")
API_SITE_URL = os.environ.get("API_SITE_URL", "")
SHOTS = Path(__file__).parent / "screenshots"
SHOTS.mkdir(exist_ok=True)

FRENCH = re.compile(r"[éèêàçùâîôû]|\b(vous|votre|nous|les|des|une|pour|dans|avec)\b", re.I)
results = []


def check(label, cond, detail=""):
    results.append((label, bool(cond), detail))
    print(("  PASS  " if cond else "  FAIL  ") + label + (f" — {detail}" if detail and not cond else ""))


def visible_texts(page):
    return page.evaluate("""() => {
      const out = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
      while ((n = w.nextNode())) { const s = n.textContent.trim(); if (!s) continue;
        if (n.parentElement.closest('script,style,.hp,[hidden]')) continue; out.push(s); }
      document.querySelectorAll('[placeholder],[aria-label]').forEach(e => {
        out.push(e.getAttribute('placeholder') || ''); out.push(e.getAttribute('aria-label') || ''); });
      return out.filter(Boolean);
    }""")


def fill_valid(page):
    page.fill("#f-name", "Sara Benali")
    page.fill("#f-company", "Riad Test")
    page.fill("#f-email", "sara@example.com")
    page.fill("#f-message", "Answering booking requests on WhatsApp takes hours every day.")


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()

        # ---------- Desktop : langue ----------
        print("\n== Langue (desktop) ==")
        ctx = browser.new_context(viewport={"width": 1440, "height": 900})
        page = ctx.new_page()
        errors = []
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(SITE_URL)
        page.wait_for_timeout(1500)
        check("français par défaut (html lang)", page.evaluate("document.documentElement.lang") == "fr")
        check("titre en français", "Agents IA" in page.title(), page.title())
        check("bouton FR actif", page.get_attribute(".lang-btn[data-lang=fr]", "aria-pressed") == "true")
        page.screenshot(path=str(SHOTS / "desktop-fr.png"), full_page=True)

        page.click(".lang-btn[data-lang=en]")
        page.wait_for_timeout(800)
        check("anglais après clic (html lang)", page.evaluate("document.documentElement.lang") == "en")
        check("titre en anglais", "AI agents" in page.title(), page.title())
        check("meta description en anglais", "builds and runs" in page.get_attribute('meta[name="description"]', "content"))
        check("og:locale en_US", page.get_attribute('meta[property="og:locale"]', "content") == "en_US")
        check("choix mémorisé (localStorage)", page.evaluate("localStorage.getItem('lahmim-lang')") == "en")
        leftovers = [t for t in visible_texts(page) if FRENCH.search(t)]
        check("aucun texte français restant en anglais", not leftovers, "; ".join(leftovers[:5]))
        check("onglets secteurs traduits", page.inner_text("#tab-compta") == "Accounting firms")
        check("FAQ : 6 questions", page.locator(".qa").count() == 6)
        page.screenshot(path=str(SHOTS / "desktop-en.png"), full_page=True)

        page.goto(SITE_URL)  # sans ?lang : doit reprendre l'anglais mémorisé
        page.wait_for_timeout(800)
        check("anglais conservé après rechargement", page.evaluate("document.documentElement.lang") == "en")
        page.goto(SITE_URL + "?lang=fr")
        page.wait_for_timeout(800)
        check("?lang=fr force le français", page.evaluate("document.documentElement.lang") == "fr")

        # ---------- Formulaire sans API (GitHub Pages) ----------
        print("\n== Formulaire sans API (mode GitHub Pages) ==")
        page.click("#submitBtn")
        check("4 erreurs affichées sur formulaire vide", page.locator("#errorList li").count() == 4)
        check("focus sur le premier champ en erreur", page.evaluate("document.activeElement.id") == "f-name")
        fill_valid(page)
        page.click("#submitBtn")
        page.wait_for_timeout(400)
        check("erreurs effacées une fois corrigé", page.locator("#formErrors").is_hidden())
        check("panneau e-mail affiché (pas d'API)", page.locator("#fallback").is_visible())
        check("aucun faux « envoyé »", page.inner_text("#formStatus").strip() == "")
        check("adresse e-mail visible", "contact@lahmimops.net" in page.inner_text("#fallback"))
        href = page.get_attribute("#mailtoBtn", "href")
        check("lien mailto prérempli", href.startswith("mailto:contact@lahmimops.net?subject=") and "Riad" in href)
        page.locator("#fallback").scroll_into_view_if_needed()
        page.screenshot(path=str(SHOTS / "desktop-fr-form-static.png"))
        check("aucune erreur console (desktop)", not errors, "; ".join(errors[:3]))
        ctx.close()

        # ---------- Formulaire avec API ----------
        print("\n== Formulaire avec API ==")
        if not API_SITE_URL:
            print("  SKIP  API_SITE_URL non défini : test avec API non lancé")
        else:
            run_api_tests(browser)

        # ---------- Mobile ----------
        mobile_tests(browser)
        browser.close()

    failed = [r for r in results if not r[1]]
    print(f"\n== Résumé ==\nPassed: {len(results) - len(failed)}  Failed: {len(failed)}")
    sys.exit(1 if failed else 0)


def run_api_tests(browser):
        ctx = browser.new_context(viewport={"width": 1440, "height": 900})
        page = ctx.new_page()
        page.goto(API_SITE_URL + "?lang=en")
        check("copie de test configurée avec l'API", page.get_attribute('meta[name="lahmim-api"]', "content") == API_URL)
        page.wait_for_timeout(1000)
        fill_valid(page)
        page.click("#submitBtn")
        page.wait_for_selector(".form-status.ok, .form-status.bad", timeout=8000)
        status = page.inner_text("#formStatus")
        check("succès réel via l'API (anglais)", "Thank you" in status, status)
        check("formulaire vidé après succès", page.input_value("#f-name") == "")
        page.locator("#formStatus").scroll_into_view_if_needed()
        page.screenshot(path=str(SHOTS / "desktop-en-form-ok.png"))

        page.route(f"{API_URL}/api/contact", lambda r: r.fulfill(status=500, body="{}", content_type="application/json"))
        fill_valid(page)
        page.click("#submitBtn")
        page.wait_for_selector(".form-status.bad", timeout=8000)
        status = page.inner_text("#formStatus")
        check("état d'erreur si l'API échoue, avec l'e-mail", "contact@lahmimops.net" in status, status)
        ctx.close()


def mobile_tests(browser):
        print("\n== Mobile 375 px ==")
        ctx = browser.new_context(viewport={"width": 375, "height": 812}, device_scale_factor=2, is_mobile=True, has_touch=True)
        page = ctx.new_page()
        for lang in ("fr", "en"):
            page.goto(SITE_URL + f"?lang={lang}")
            page.wait_for_timeout(1200)
            sw = page.evaluate("document.documentElement.scrollWidth")
            check(f"pas de défilement horizontal ({lang})", sw <= 375, f"scrollWidth={sw}")
            check(f"sélecteur FR | EN visible sur mobile ({lang})", page.locator(".lang").is_visible())
            page.screenshot(path=str(SHOTS / f"mobile-{lang}.png"), full_page=True)
        ctx.close()


if __name__ == "__main__":
    main()
