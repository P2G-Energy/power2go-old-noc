import asyncio
from pathlib import Path
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[1]

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        page = await browser.new_page(viewport={"width": 1600, "height": 900}, device_scale_factor=1)
        await page.goto((ROOT / "docs" / "Supabase_Database_Optimization.html").as_uri(), wait_until="networkidle")
        await page.pdf(path=str(ROOT / "output" / "pdf" / "Supabase_Database_Optimization_updated.pdf"), print_background=True, prefer_css_page_size=True)
        await browser.close()

asyncio.run(main())
