"""Tests navigateur du site Lahmim Ops (Playwright, Python).

Prérequis :
  - le site servi sur SITE_URL (par défaut http://localhost:8080/)
  - pour les tests « avec API » : l'API (server/) sur API_URL, et une copie de docs/
    dont la balise <meta name="lahmim-api"> contient API_URL, servie sur API_SITE_URL
    (son origine doit figurer dans ALLOWED_ORIGINS de l'API). Sans API_SITE_URL,
    ces tests sont sautés et signalés comme tels.
  - pip install playwright && python -m playwright install chromium

Lancement :  python tests/site_test.py
Les captures d'écran sont écrites dans tests/screenshots/ (ignoré par git).
"""
import os
import re
import sys
import urllib.request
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
        if (n.parentElement.closest('script,style,.hp,[hidden],.msg-typed')) continue; out.push(s); }
      document.querySelectorAll('[placeholder],[aria-label]').forEach(e => {
        if (e.closest('.hp')) return;
        out.push(e.getAttribute('placeholder') || ''); out.push(e.getAttribute('aria-label') || ''); });
      return out.filter(Boolean);
    }""")


def scroll_through(page):
    """Fait défiler toute la page pour déclencher les apparitions au défilement."""
    page.evaluate("""async () => {
      const step = Math.round(innerHeight * 0.8);
      for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
        scrollTo(0, y); await new Promise(r => setTimeout(r, 120)); }
      scrollTo(0, 0); }""")
    page.wait_for_timeout(600)


def fill_valid(page):
    page.fill("#f-name", "Sara Benali")
    page.fill("#f-company", "Atelier Test")
    page.fill("#f-email", "sara@example.com")
    page.fill("#f-message", "Relancer les factures nous prend des heures chaque semaine.")


def last_answer(page):
    page.wait_for_function("document.querySelectorAll('#askLog .model.on').length >= window.__answers + 1", timeout=8000)
    return page.locator("#askLog .msg-bot .answer").last.inner_text()


def ask(page, question):
    page.evaluate("window.__answers = document.querySelectorAll('#askLog .model.on').length")
    page.fill("#askInput", question)
    page.press("#askInput", "Enter")
    return last_answer(page)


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
        check("titre en français", "Automatisations" in page.title(), page.title())
        check("bouton FR actif", page.get_attribute("header .lang-btn[data-lang=fr]", "aria-pressed") == "true")
        check("bandeau d'annonce présent", page.locator(".announce a").is_visible())
        nums = page.locator(".sec-num b").all_inner_texts()
        check("sections numérotées 01 à 07", nums == ["01", "02", "03", "04", "05", "06", "07"], str(nums))
        check("titre « Se lancer » choisi par Fouad",
              page.inner_text("#start-title").strip() == "Votre première embauche peut être une automatisation.")
        check("titre de l'arc exact (FR)", page.inner_text("#arc-title").strip() == "Toute votre entreprise, en une seule vue.")
        check("aucun prix affiché", not re.search(r"\b(MAD|DH|dirhams?|€|\$)\b|/\s?mois", page.inner_text("body"), re.I))
        scroll_through(page)
        page.screenshot(path=str(SHOTS / "desktop-fr.png"), full_page=True)

        # Démo « Demander à Lahmim Ops » en français
        print("\n== Démo « Demander à Lahmim Ops » ==")
        page.wait_for_function("document.querySelectorAll('#askLog .model.on').length >= 1", timeout=8000)
        check("la démo répond d'elle-même au chargement", "construit et gère" in page.locator("#askLog .answer").first.inner_text())
        ans = ask(page, "Est-ce que je garde le contrôle ?")
        check("question tapée en français : réponse sur le contrôle", "Rien n’est envoyé" in ans, ans[:80])
        steps = page.locator("#askLog .msg-bot").last.locator(".thinking li.on").count()
        check("les étapes de l'agent s'affichent", steps == 3, str(steps))
        ans = ask(page, "zzz qwerty")
        check("question inconnue : renvoie vers l'e-mail", "contact@lahmimops.net" in ans, ans[:80])

        # Atelier de workflow
        print("\n== Atelier de workflow ==")
        page.locator("#workflow").scroll_into_view_if_needed()
        page.wait_for_timeout(1200)
        check("workflow construit par défaut (5 blocs)", page.locator("#wfCanvas .wf-block").count() == 5)
        page.click(".wf-opt[data-wf=btp]")
        page.wait_for_timeout(1000)
        check("choix BTP : workflow reconstruit", page.locator("#wfCanvas .wf-name").first.inner_text() == "Devis sans réponse")
        check("le workflow passe par une validation", page.locator("#wfCanvas .k-approve").count() == 1)

        # Parcours : étape 5, bouton Valider
        page.locator("#step-5").scroll_into_view_if_needed()
        page.wait_for_timeout(2500)
        check("parcours : étape 5 active dans la navigation", page.get_attribute(".j-nav a[data-step='5']", "class") == "is-on")
        page.click("#step-5 .approve >> nth=0")
        check("parcours : « Valider » devient « Envoyé »", page.locator("#step-5 .approve").first.inner_text().strip() == "Envoyé")

        # FAQ
        page.locator("#faq").scroll_into_view_if_needed()
        check("FAQ : 6 questions", page.locator(".qa").count() == 6)
        page.click(".qa >> nth=1 >> summary")
        check("FAQ : une question s'ouvre", page.locator(".qa").nth(1).get_attribute("open") is not None)

        # Passage en anglais
        print("\n== Passage en anglais ==")
        page.click("header .lang-btn[data-lang=en]")
        page.wait_for_timeout(800)
        check("anglais après clic (html lang)", page.evaluate("document.documentElement.lang") == "en")
        check("titre en anglais", "Automations and AI agents" in page.title(), page.title())
        check("meta description en anglais", "builds and runs" in page.get_attribute('meta[name="description"]', "content"))
        check("og:locale en_US", page.get_attribute('meta[property="og:locale"]', "content") == "en_US")
        check("choix mémorisé (localStorage)", page.evaluate("localStorage.getItem('lahmim-lang')") == "en")
        check("titre de l'arc exact (EN)", page.inner_text("#arc-title").strip() == "Your whole business, in one view.")
        check("titre « Starting out » (EN)", page.inner_text("#start-title").strip() == "Your first hire can be an automation.")
        check("démo retraduite (réponse en anglais)", "builds and runs" in page.locator("#askLog .answer").first.inner_text())
        check("workflow retraduit", page.locator("#wfCanvas .wf-name").first.inner_text() == "Quote with no reply")
        check("bouton validé retraduit", page.locator("#step-5 .approve").first.inner_text().strip() == "Sent")
        scroll_through(page)
        leftovers = [t for t in visible_texts(page) if FRENCH.search(t) and t != "Français"]
        check("aucun texte français restant en anglais", not leftovers, "; ".join(leftovers[:5]))
        ans = ask(page, "Which tools do you connect to?")
        check("question tapée en anglais : réponse sur les outils", "email, calendar, WhatsApp" in ans, ans[:80])
        page.screenshot(path=str(SHOTS / "desktop-en.png"), full_page=True)

        page.goto(SITE_URL)  # sans ?lang : doit reprendre l'anglais mémorisé
        page.wait_for_timeout(800)
        check("anglais conservé après rechargement", page.evaluate("document.documentElement.lang") == "en")
        page.goto(SITE_URL + "?lang=fr")
        page.wait_for_timeout(800)
        check("?lang=fr force le français", page.evaluate("document.documentElement.lang") == "fr")

        # ---------- Formulaires sans API (GitHub Pages) ----------
        print("\n== Formulaires sans API (mode GitHub Pages) ==")
        page.locator("#contact").scroll_into_view_if_needed()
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
        check("lien mailto prérempli", href.startswith("mailto:contact@lahmimops.net?subject=") and "Atelier" in href)
        page.locator("#fallback").scroll_into_view_if_needed()
        page.screenshot(path=str(SHOTS / "desktop-fr-form-static.png"))

        page.fill("#n-email", "pas-un-email")
        page.click("#newsBtn")
        check("lettre : adresse invalide signalée", page.get_attribute("#n-email", "aria-invalid") == "true")
        page.fill("#n-email", "sara@example.com")
        page.click("#newsBtn")
        page.wait_for_timeout(300)
        check("lettre : pas de faux succès, l'e-mail est affiché", page.locator("#newsFallback").is_visible()
              and "contact@lahmimops.net" in page.inner_text("#newsFallback")
              and page.inner_text("#newsStatus").strip() == "")
        check("aucune erreur console (desktop)", not errors, "; ".join(errors[:3]))
        ctx.close()

        try:
            code = urllib.request.urlopen(SITE_URL.rstrip("/") + "/llms.txt").status
        except Exception as exc:  # noqa: BLE001
            code = str(exc)
        check("llms.txt servi", code == 200, str(code))

        # ---------- Avec API ----------
        print("\n== Formulaires avec API ==")
        if not API_SITE_URL:
            print("  SKIP  API_SITE_URL non défini : tests avec API non lancés")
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
    page.locator("#contact").scroll_into_view_if_needed()
    fill_valid(page)
    page.click("#submitBtn")
    page.wait_for_selector(".form-status.ok, .form-status.bad", timeout=8000)
    status = page.inner_text("#formStatus")
    check("succès réel via l'API (anglais)", "Message received" in status, status)
    check("formulaire vidé après succès", page.input_value("#f-name") == "")
    page.locator("#formStatus").scroll_into_view_if_needed()
    page.screenshot(path=str(SHOTS / "desktop-en-form-ok.png"))

    page.fill("#n-email", "news@example.com")
    page.click("#newsBtn")
    page.wait_for_selector(".news-status.ok, .news-status.bad", timeout=8000)
    check("lettre : inscription réelle via l'API", "subscribed" in page.inner_text("#newsStatus"), page.inner_text("#newsStatus"))

    page.route(f"{API_URL}/api/contact", lambda r: r.fulfill(status=500, body="{}", content_type="application/json"))
    fill_valid(page)
    page.click("#submitBtn")
    page.wait_for_selector(".form-status.bad", timeout=8000)
    status = page.inner_text("#formStatus")
    check("état d'erreur si l'API échoue, avec l'e-mail", "contact@lahmimops.net" in status, status)
    check("panneau e-mail affiché après l'échec", page.locator("#fallback").is_visible())
    ctx.close()


def mobile_tests(browser):
    print("\n== Mobile 375 px ==")
    ctx = browser.new_context(viewport={"width": 375, "height": 812}, device_scale_factor=2, is_mobile=True, has_touch=True)
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    for lang in ("fr", "en"):
        page.goto(SITE_URL + f"?lang={lang}")
        page.wait_for_timeout(1200)
        scroll_through(page)
        sw = page.evaluate("document.documentElement.scrollWidth")
        check(f"pas de défilement horizontal ({lang})", sw <= 375, f"scrollWidth={sw}")
        check(f"sélecteur FR | EN visible sur mobile ({lang})", page.locator("header .lang").is_visible())
        page.click("#menuBtn")
        check(f"menu mobile s'ouvre ({lang})", page.locator("#mobileMenu").is_visible())
        page.click("#mobileMenu a[href='#faq']")
        page.wait_for_timeout(300)
        check(f"menu mobile se ferme après un lien ({lang})", page.locator("#mobileMenu").is_hidden())
        page.screenshot(path=str(SHOTS / f"mobile-{lang}.png"), full_page=True)
    check("aucune erreur JavaScript (mobile)", not errors, "; ".join(errors[:3]))
    ctx.close()


if __name__ == "__main__":
    main()
