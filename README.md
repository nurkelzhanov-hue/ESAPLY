# MY WAQIT

Jeńil shıǵın-daramat esabı. Telegram Mini App túrinde isleydi: aylıq kirim hám shıǵınlardı kiritiw, pul qayerge ketkenin kóriw, jıynaw ushın bólek qoyıw.

## Házirgi jaǵday

**1-basqısh (joba skeleti) tamamlandı.** Joba jeńil nusqaǵa ótkerilip atır: AI, reje, eskertiw hám namaz waqıtları alıp taslandı.

Keyingi basqıshlar:
1. Baza migraciyası (`supabase/migrations/0002_simple_finance.sql`)
2. Backend endpointleri (kirim/shıǵın qosıw, ay esabatı)
3. Frontend ekranları (forma, kategoriyalar, esabat)

## Funkciyalar

- Aylıq kirimdi (ayliq hám basqa daramatlar) kiritiw
- Shıǵın kategoriyaları:
  - Kúndelikli shıǵınlar
  - Úy shıǵınları
  - Kredit tólemi
  - Toy, mereke hám shaqırıqlar
  - Basqa
- Ayliqtan jıynaw/investiciya ushın bólek qoyıw (% yamasa summa)
- Ay esabatı: qaysı kategoriyaǵa qansha ketti, qansha qaldı

## Joba dúzilisi

| Papka / fayl | Ne ushın kerek |
|---|---|
| `frontend/` | Telegram ishinde ashılatuǵın web qosımsha (React + TypeScript + Vite). Telegram SDK: `@tma.js/sdk`. |
| `backend/` | Server (Python + FastAPI). |
| `backend/app/main.py` | FastAPI kirisiw noqatı. `/api/health` endpointi bar. |
| `backend/app/api/` | API endpointleri (transakciyalar, esabat). |
| `backend/app/core/` | Sazlamalar, qáwipsizlik (Telegram `initData` tekseriw). |
| `backend/app/models/`, `schemas/` | Maǵlıwmatlar modelleri hám validaciya. |
| `backend/app/services/` | Esap-kitap logikası (ay jıyındısı, jıynaw bólegi). |
| `bot/` | Telegram bot (aiogram). `/start` hám Mini App ashıw túymesi. |
| `supabase/migrations/` | Maǵlıwmatlar bazasınıń SQL migraciyaları. |
| `start.ps1` | Hámmesin bir buyrıq penen iske túsiriw (Windows). |
| `*/.env.example` | Sazlamalar úlgisi. Haqıyqıy mánisler `.env` faylına jazıladı. |

## Maǵlıwmatlar bazası

- `users`: telegram_id, til, valyuta
- `transactions`: túri (kirim/shıǵın), kategoriya, summa, sáne, jazıw
- `settings`: jıynaw procenti, aylıq kredit summası

## Isletiw (Windows PowerShell)

Hámmesin birden:

```powershell
powershell -ExecutionPolicy Bypass -File D:\my-waqit\start.ps1
```

### Frontend

```powershell
cd frontend
npm install
npm run dev
```

Adres: http://localhost:5173/

### Backend

```powershell
cd backend
python -m venv venv
.\venv\Scripts\python.exe -m pip install fastapi "uvicorn[standard]" pydantic-settings python-dotenv
.\venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

Tekseriw: http://127.0.0.1:8000/api/health

### Bot

```powershell
cd bot
python -m venv venv
.\venv\Scripts\python.exe -m pip install aiogram python-dotenv
copy .env.example .env
```

`.env` faylında `BOT_TOKEN` mánisin kiritiń, soń:

```powershell
.\venv\Scripts\python.exe main.py
```

## Qáwipsizlik qaǵıydaları

- API keyler hám tokenler tek `.env` faylında saqlanadı, frontend kodında bolmaydı.
- `.env` fayllar Git-ke túspeydi.
- Maǵlıwmatlar bazasında barlıq tablitsalarda RLS qosılǵan, `anon` hám `authenticated` rollerge ruxsat berilmegen. Maǵlıwmatlarǵa tek backend kiredi.
- Backend Telegram `initData` maǵlıwmatın serverde tekseredi, frontendten kelgen `telegram_id`-ge isenbeydi.

## Til

Házirshe tek Qaraqalpaq tili. Keyin Ózbek hám Rus tillerin qosıwǵa boladı.
