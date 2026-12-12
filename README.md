# ESAPLY

Jeńil shıǵın-dáramat esabı. Telegram Mini App túrinde isleydi. Qosımsha **sap Qaraqalpaq tilinde**, latın hám kirill álipbesinde.

Server, hosting hám maǵlıwmatlar bazası kerek emes: barlıǵı GitHub Pages-te isleydi, maǵlıwmat paydalanıwshınıń óz Telegram akkauntında saqlanadı.

## Ne isleydi

- **Dáramat:** `Aylıq`, `Basqa dáramat`.
- **Shıǵın:** `Kúndelikli shıǵınlar`, `Úy shıǵınları`, `Kredit tólemi`, `Toy, mereke hám shaqırıqlar`, `Jeke rawajlanıw`, `Sadaqa hám sıylıq`, `Basqa`.
- **Jıynaw:** procent yamasa turaqlı summa; aylıq dáramattan qansha ajıratıw kerekligin esaplaydı. Bul esaplıq summa, bank esabına haqıyqıy awdarma emes.
- **Kredit:** aylıq reje sazlamalarda; haqıyqıy tólemler `Kredit tólemi` kategoriyası menen qosıladı hám tek sol esabatqa kiredi.
- **Esabat:** dáramat, shıǵın, kreditke tólengen, jıynawǵa ajıratılǵan, qalǵan balans, kategoriya boyınsha procent.
- **Operaciyalar:** ay saylaw, filtr (barlıǵı, dáramat, shıǵın), ózgertiw hám óshiriw (aldın soraydı).
- **Jumsaw tempi (Bas bet):** dáramattıń qanshası jumsaldı hám ay aqırına shekem kúnine qansha jumsawǵa boladı.
- **Kúnlik kórinis:** Esabat > Ay: kúnler boyınsha shıǵın, kúnine ortasha shıǵın, eń kóp shıǵın kúni, kúndelikli shıǵın usı tempte jılına qansha bolatuǵını.
- **Jıllıq esabat:** Esabat > Jıl: 12 ay boyınsha dáramat, shıǵın, qaldıq; jıllıq jıyındı, ayına ortasha shıǵın, kategoriya hám bólimler boyınsha shıǵın.
- **Dáramattı bólistiriw** (Bas bet > Bólistiriw): úlgiler `4 esap (shańaraq)` 10/50/20/10/10, `50-30-20`, `70-20-10` yamasa óz procentińiz. Jıynaw, **investiciya**, májbúriy shıǵın, qarız, **jeke rawajlanıw**, ómir hám sadaqa bólimlerine qansha ajıratıw kerekligi hám haqıyqıy shıǵın salıstırıladı. Qarız dáramattıń 30 procentinen artsa eskertedi.
- **Qurallar** (Bas bet > Qurallar): qawipsizlik qorı (1/3/6 ay), qarızdan shıǵıw rejesi (kishisinen yamasa procenti joqarısınan), perzent keleshegi (summa ÷ ay sanı), erkinlik sanı (kerekli kapital), maqsetler dizimi (A/B/C, orınlanıwı), ómir balansı (8 taraw, 1–10), 7 basqıshlı moliyalıq piramida (shama).
- **Álipbe:** Sazlamalarda `Latın` / `Кирилл`; saylaw eslep qalınadı.

Qalǵan hámme nárse (AI, eskertiw, namaz waqtı h.t.b.) alıp taslandı.

## GitHub-qa qoyıw (1-7 minut)

1. Usı zip ishindegi **hámme fayllardı** repozitoriydiń tamırına (`README.md` turǵan jerge) kóshirip, eskilerin almastırıń.
2. Eski `frontend/`, `backend/`, `supabase/` papkaların hám `start.ps1` faylın óshiriń. Olar endi kerek emes. Eger `.github/workflows/pages.yml` faylın qosqan bolsańız, onı da óshiriń.
3. GitHub-ta **Settings → Pages**: **Source = Deploy from a branch** (**«GitHub Actions» bolmawı kerek!**), branch = `main` (yamasa `master`), papka = `/ (root)`, soń **Save**.
4. Commit hám push qılıń. 1-2 minuttan soń `https://nurkelzhanov-hue.github.io/ESAPLY/` adresinde ESAPLY ashıladı. Burın README kórinip turǵan, endi `index.html` bar, sol sebepli qosımsha ashıladı.

Kerek bolsa: `.nojekyll` faylı (bar) GitHub-tıń Jekyll isleniwine jol bermeydi, bul durıs.

## Telegram menen baylanıstırıw

Eń ápiwayı jol, bot islep turmasa da isleydi:

1. Telegramda `@BotFather` → `/mybots` → óz botıńız → **Bot Settings → Menu Button → Configure menu button**.
2. URL: `https://nurkelzhanov-hue.github.io/ESAPLY/`, túyme atı: `ESAPLY`.
3. Botqa kirip, shep tómendegi túymeni basıń. Mini App ashıladı.

`/start` buyrıǵı hám «ESAPLY» túymesi ushın (májbúriy emes) bot isletiledi:

```powershell
cd bot
python -m venv venv
.\venv\Scripts\python.exe -m pip install -r requirements.txt
copy .env.example .env
```

`bot\.env` ishine `BOT_TOKEN` jazıń, soń `.\venv\Scripts\python.exe main.py`. Bot tek `/start` ge juwap beredi.

## Maǵlıwmat qayerde saqlanadı

- **Telegram ishinde:** Telegram CloudStorage. Maǵlıwmat paydalanıwshınıń Telegram akkauntına baylanıslı, qurılmalar arasında sinxron boladı. Basqa paydalanıwshı kóre almaydı, bizde server joq.
- **Brauzerde ashılsa:** `localStorage`; maǵlıwmat sol brauzerde ǵana qaladı (Sazlamalarda eskertiw shıǵadı).
- Maǵlıwmat ay boyınsha bólinip saqlanadı (CloudStorage mánisi 4096 belgiden aspaydı).
- Kodta hesh qanday jasırın kilt (API key, token) joq. `BOT_TOKEN` tek `bot/.env` ishinde, ol Git-ke túspeydi (`.gitignore`).

## Esaplaw qaǵıydaları

- Barlıq summalar pútin tiyin (BigInt) menen esaplanadı, onlıq (float) qátesi bolmaydı.
- Qalǵan balans = dáramat − shıǵın − jıynawǵa ajıratılǵan summa.
- Jıynaw procenti: aylıq dáramat × procent / 100. Turaqlı summa dáramattan úlken bolsa, esabatta dáramat shamasında alınadı hám eskertiw kórsetiledi.
- Balans teris bolsa, ol jasırılmaydı: qızıl reń hám túsinikli eskertiw kórsetiledi.
- Aylar Asia/Tashkent waqıtı boyınsha; jańa jazıwdıń ápiwayı sánesi sol waqıt boyınsha búgingi kún.
- Bólistiriw: summa = aylıq dáramat × procent. Saqlaǵanda jıynaw procenti jıynaw + investiciya procentine teń bolıp jańalanadı, sonıń ushın bas bettegi balans sol boyınsha esaplanadı.
- Shıǵın kategoriyaları bólimlerge: kúndelikli + úy → májbúriy; kredit → qarız; jeke rawajlanıw → rawajlanıw; toy-mereke + sadaqa + basqa → ómir hám sadaqa.
- Moliyalıq basqısh shama: teris balans yamasa qarız 30 % tan joqarı → 1; qor 3 aydan kem → 2; jıynaw 10 % tan kem → 3; passiv dáramat joq → 4; passiv < májbúriy shıǵın → 5; passiv < barlıq shıǵın → 6; basqa jaǵdayda 7.
- Summa: 0 den úlken, 12 pútin belgige shekem, 2 onlıq belgi.

## Tekseriw

Node.js 18+ kerek (basqa paketler kerek emes):

```powershell
npm test
```

Esaplaw hám saqlaw logikası 44 test penen tekseriledi: bólistiriw, jıllıq esabat, qor, qarız, ay shegaraları, kredit rejesi hám haqıyqıy tólem, jıynaw, ózgertiw/óshiriw, 4096 belgi shegarası, buzılǵan maǵlıwmat.

Brauzerde tolıq tekseriw (Playwright, májbúriy emes):

```powershell
npm install --no-save playwright
npx playwright install chromium
python -m http.server 8765
node tests/e2e.cjs
node tests/e2e-tools.cjs
```

## Tekstti ózgertiw

Barlıq jazıwlar `js/i18n/kaa-latn.js` ishinde. Kirill nusqası (`kaa-cyrl.js`) qolda jazılmaydı, plagin menen jasaladı:

```powershell
git clone https://github.com/alibekembergenovv-byte/qaraqalpaq-tili ..\qaraqalpaq-tili
node tools/make-cyrillic.mjs ..\qaraqalpaq-tili
```

Latın tekstti de usı repozitoriydegi `skills/qaraqalpaq-tili/scripts/check.mjs` penen tekseriw usınıladı. Ózbek, Qazaq, Túrk sózleri aralaspawı kerek.

## Joba dúzilisi

| Fayl / papka | Wazıypası |
|---|---|
| `index.html` | Kirisiw bet, splash. |
| `css/style.css` | Dizayn (jasıl, altın, krem). |
| `js/app.js` | Ekranlar hám menyu. |
| `js/calc.js` | Esaplaw hám validaciya. |
| `js/store.js` | Saqlaw (Telegram CloudStorage / localStorage). |
| `js/i18n/` | Latın hám kirill sózlikler. |
| `assets/` | Brend súwretleri (optimallastırılǵan). |
| `bot/` | Minimal Telegram bot (`/start`). |
| `tests/`, `tools/` | Testler hám kirill jasaw quralı. |

## Eskertpeler

- Kod haqıyqıy Telegramda emes, brauzerde hám Telegram CloudStorage úlgisinde tekserildi. Haqıyqıy Telegramda birinshi ashqanda hámme ekranlardı bir ret aylanıp shıǵıń.
- Maǵlıwmat Telegram CloudStorage-ǵa baylanıslı: Telegram akkauntı joǵalsa, maǵlıwmat ta joǵaladı. Eksport funkciyası házir joq.
- `BY NUR.KELJANOV` hám ESAPLY logotipi tek splash ekranında kórinedi.
