"""ESAPLY: minimal Telegram bot. Tek /start: qısqa tanıstırıw hám Mini App ashıw túymesi.

Esletpe: Mini App ózi bot islemey turǵanda da isleydi, eger BotFather-de Menu Button URL berilse
(README.md qara). Bul bot tek /start xabarı ushın kerek.
"""
import asyncio
import logging
import os
import sys

from aiogram import Bot, Dispatcher
from aiogram.filters import CommandStart
from aiogram.types import InlineKeyboardButton, InlineKeyboardMarkup, Message, WebAppInfo
from dotenv import load_dotenv

load_dotenv()
BOT_TOKEN = os.getenv("BOT_TOKEN", "").strip()
WEBAPP_URL = os.getenv("WEBAPP_URL", "https://nurkelzhanov-hue.github.io/MY-WAQIT/").strip()

# Eki álipbe bólek qatarlarda turadı; bir gáp ishinde aralaspaydı.
TEXT = (
    "ESAPLY: dáramat hám shıǵınlarıńızdı jeńil esaplań. "
    "Qosımshanı ashıw ushın tómendegi túymeni basıń.\n\n"
    "ESAPLY: дәрамат ҳәм шығынларыңызды жеңил есаплаң. "
    "Қосымшаны ашыў ушын төмендеги түймени басың."
)

dp = Dispatcher()


@dp.message(CommandStart())
async def start(message: Message) -> None:
    keyboard = InlineKeyboardMarkup(
        inline_keyboard=[[InlineKeyboardButton(text="ESAPLY", web_app=WebAppInfo(url=WEBAPP_URL))]]
    )
    await message.answer(TEXT, reply_markup=keyboard)


async def main() -> None:
    if not BOT_TOKEN:
        sys.exit("BOT_TOKEN tabılmadı. bot/.env faylına BOT_TOKEN=... dep jazıń.")
    if not WEBAPP_URL.startswith("https://"):
        sys.exit("WEBAPP_URL https:// menen baslanıwı kerek.")
    logging.basicConfig(level=logging.INFO)
    await dp.start_polling(Bot(token=BOT_TOKEN))


if __name__ == "__main__":
    asyncio.run(main())
