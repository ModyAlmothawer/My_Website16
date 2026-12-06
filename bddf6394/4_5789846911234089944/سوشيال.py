import os
import sqlite3
import threading
import telebot
from telebot.types import InlineKeyboardMarkup, InlineKeyboardButton, BotCommand
from yt_dlp import YoutubeDL

BOT_TOKEN = "9205996142:AAE4y0536yTWfl204ecK35YDS4sSALxUTqA"
bot = telebot.TeleBot(BOT_TOKEN)

ADMIN_ID = "7412505997"
WELCOME_IMAGE_URL = "https://files.catbox.moe/sg86l3.png"

# التأكد من وجود مجلد التحميل المؤقت
os.makedirs("temp_downloads", exist_ok=True)

# تخزين الروابط المؤقتة
pending_links = {}

# --- إعداد قاعدة البيانات وتحديث الهيكل بدون حذف البيانات ---
def init_db():
    conn = sqlite3.connect("database.db")
    cursor = conn.cursor()
    
    # إنشاء الجدول إن لم يكن موجوداً
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS users (
        user_id INTEGER PRIMARY KEY,
        username TEXT,
        lang TEXT DEFAULT NULL,
        banned INTEGER DEFAULT 0
    )
    """)
    
    # إضافة الأعمدة الناقصة تلقائياً في حالة وجود قاعدة بيانات قديمة
    try:
        cursor.execute("ALTER TABLE users ADD COLUMN lang TEXT DEFAULT NULL")
    except sqlite3.OperationalError:
        pass
        
    try:
        cursor.execute("ALTER TABLE users ADD COLUMN banned INTEGER DEFAULT 0")
    except sqlite3.OperationalError:
        pass

    conn.commit()
    conn.close()

init_db()

def add_or_update_user(user_id, username):
    conn = sqlite3.connect("database.db")
    cursor = conn.cursor()
    cursor.execute("SELECT user_id FROM users WHERE user_id = ?", (user_id,))
    exists = cursor.fetchone()
    username_str = f"@{username}" if username else "لا يوجد يوزر"
    
    if not exists:
        cursor.execute("INSERT INTO users (user_id, username, lang) VALUES (?, ?, NULL)", (user_id, username))
        conn.commit()
        try:
            bot.send_message(ADMIN_ID, f"➕ **عضو جديد انضم للبوت!**\n\n🆔 الآيدي: `{user_id}`\n👤 اليوزر: {username_str}", parse_mode="Markdown")
        except:
            pass
    else:
        cursor.execute("UPDATE users SET username = ? WHERE user_id = ?", (username, user_id))
        conn.commit()
    conn.close()

def get_user_lang(user_id):
    conn = sqlite3.connect("database.db")
    cursor = conn.cursor()
    cursor.execute("SELECT lang FROM users WHERE user_id = ?", (user_id,))
    res = cursor.fetchone()
    conn.close()
    return res[0] if res and res[0] else None

def set_user_lang(user_id, lang):
    conn = sqlite3.connect("database.db")
    cursor = conn.cursor()
    cursor.execute("UPDATE users SET lang = ? WHERE user_id = ?", (lang, user_id))
    conn.commit()
    conn.close()

def is_banned(user_id):
    conn = sqlite3.connect("database.db")
    cursor = conn.cursor()
    cursor.execute("SELECT banned FROM users WHERE user_id = ?", (user_id,))
    res = cursor.fetchone()
    conn.close()
    return res[0] == 1 if res and res[0] is not None else False

# --- فحص صحة الرابط ---
def is_valid_url(url):
    domains = ["tiktok.com", "vt.tiktok.com", "instagram.com", "instagr.am", "facebook.com", "fb.watch", "fb.gg"]
    return any(domain in url.lower() for domain in domains)

# --- الأزرار والقوائم ---
def set_bot_menu():
    try:
        commands = [
            BotCommand("start", "⚡ 『𝑯𝒐𝒔𝒕 𝑩𝒚 BLAK』"),
            BotCommand("admin", "👑 『BLACK 𝑫𝒆𝒗 𝑷𝒂𝒏𝒆𝒍』")
        ]
        bot.set_my_commands(commands)
    except Exception as e:
        print(f"⚠️ فشل تعيين الأوامر: {e}")

def get_language_keyboard():
    markup = InlineKeyboardMarkup()
    btn_ar = InlineKeyboardButton("🇪🇬 العربيه ", callback_data="set_lang_ar")
    btn_en = InlineKeyboardButton("🇬🇧 English", callback_data="set_lang_en")
    markup.add(btn_ar, btn_en)
    return markup

def get_support_buttons(lang="ar"):
    markup = InlineKeyboardMarkup()
    channel_btn = InlineKeyboardButton(text="『⚡ 𝐃𝐚𝐫𝐤 𝐇𝐨𝐬𝐭 | 𝐂𝐡𝐚𝐧𝐧𝐞𝐥 ⚡』", url="https://t.me/hamo_darkbot")
    developer_btn = InlineKeyboardButton(text="✦ 𝑫𝒆𝒗𝒆𝒍𝒐𝒑𝒆𝒓 𝑩𝒚 𝑫𝒂𝒓𝒌 ✦🤴", url="https://t.me/modark16")
    
    lang_btn_text = "🌐 تغيير اللغة" if lang == "ar" else "🌐 Change Language"
    change_lang_btn = InlineKeyboardButton(text=lang_btn_text, callback_data="change_lang")
    
    markup.add(channel_btn)
    markup.add(developer_btn)
    markup.add(change_lang_btn)
    return markup

def get_admin_keyboard():
    markup = InlineKeyboardMarkup(row_width=2)
    btn_stats = InlineKeyboardButton("📊 الإحصائيات", callback_data="admin_stats")
    btn_broadcast = InlineKeyboardButton("📢 إذاعة للكل", callback_data="admin_cast")
    btn_ban = InlineKeyboardButton("🚫 حظر عضو", callback_data="admin_ban")
    btn_unban = InlineKeyboardButton("🟢 فك حظر", callback_data="admin_unban")
    markup.add(btn_stats, btn_broadcast)
    markup.add(btn_ban, btn_unban)
    return markup

def send_welcome_message(chat_id, lang, reply_to_id=None):
    bot_name = bot.get_me().first_name
    if lang == "ar":
        welcome_text = (
            f"**👋 أهلاً بك في بوت **{bot_name}** المتخصص في التحميل من TikTok, Instagram, و Facebook!\n\n"
            "📥 كل ما عليك فعله هو إرسال رابط المقطع وسأقوم بتحميله وإرساله لك فوراً.**"
        )
    else:
        welcome_text = (
            f"**👋 Welcome to **{bot_name}** downloader bot for TikTok, Instagram & Facebook!\n\n"
            "📥 Just send me the media link and I will download it for you immediately.**"
        )

    try:
        bot.send_photo(
            chat_id=chat_id,
            photo=WELCOME_IMAGE_URL,
            caption=welcome_text,
            parse_mode="Markdown",
            reply_to_message_id=reply_to_id,
            reply_markup=get_support_buttons(lang)
        )
    except Exception:
        bot.send_message(
            chat_id=chat_id,
            text=welcome_text,
            parse_mode="Markdown",
            reply_to_message_id=reply_to_id,
            reply_markup=get_support_buttons(lang)
        )

# --- الأوامر الرئيسية ---
@bot.message_handler(commands=['admin'])
def admin_panel(message):
    if str(message.from_user.id) != str(ADMIN_ID):
        return
    bot.reply_to(message, "⚙️ **أهلاً بك يا مطور في لوحة التحكم الإدارية:**", parse_mode="Markdown", reply_markup=get_admin_keyboard())

@bot.message_handler(commands=['start', 'help'])
def send_welcome(message):
    user_id = message.from_user.id
    if is_banned(user_id):
        bot.reply_to(message, "❌ You have been banned from using this bot.")
        return

    add_or_update_user(user_id, message.from_user.username)
    lang = get_user_lang(user_id)

    if not lang:
        lang_msg = "🌐 **الرجاء اختيار لغة البوت / Please select bot language:**"
        bot.reply_to(message, lang_msg, parse_mode="Markdown", reply_markup=get_language_keyboard())
    else:
        send_welcome_message(message.chat.id, lang, reply_to_id=message.message_id)

# --- معالجة طلب تغيير اللغة من الزر ---
@bot.callback_query_handler(func=lambda call: call.data == "change_lang")
def handle_change_lang_request(call):
    lang_msg = "🌐 **الرجاء اختيار لغة البوت / Please select bot language:**"
    bot.send_message(call.message.chat.id, lang_msg, parse_mode="Markdown", reply_markup=get_language_keyboard())
    bot.answer_callback_query(call.id)

# --- معالجة اختيار اللغة ---
@bot.callback_query_handler(func=lambda call: call.data in ["set_lang_ar", "set_lang_en"])
def handle_lang_selection(call):
    user_id = call.from_user.id
    selected_lang = "ar" if call.data == "set_lang_ar" else "en"
    set_user_lang(user_id, selected_lang)

    try:
        bot.delete_message(call.message.chat.id, call.message.message_id)
    except:
        pass

    send_welcome_message(call.message.chat.id, selected_lang)

# --- لوحة التحكم (Admin) ---
@bot.callback_query_handler(func=lambda call: call.data.startswith("admin_"))
def handle_admin_callbacks(call):
    if str(call.from_user.id) != str(ADMIN_ID):
        return
    
    action = call.data
    conn = sqlite3.connect("database.db")
    cursor = conn.cursor()

    if action == "admin_stats":
        cursor.execute("SELECT COUNT(*) FROM users")
        total_users = cursor.fetchone()[0]
        cursor.execute("SELECT COUNT(*) FROM users WHERE banned = 1")
        banned_users = cursor.fetchone()[0]
        
        stats_text = (
            "📊 **إحصائيات البوت الحالية:**\n\n"
            f"👥 إجمالي الأعضاء: `{total_users}`\n"
            f"🚫 الأعضاء المحظورين: `{banned_users}`"
        )
        bot.answer_callback_query(call.id)
        bot.edit_message_text(stats_text, chat_id=call.message.chat.id, message_id=call.message.message_id, parse_mode="Markdown", reply_markup=get_admin_keyboard())

    elif action == "admin_cast":
        bot.answer_callback_query(call.id)
        msg = bot.send_message(call.message.chat.id, "📢 أرسل الآن الرسالة التي تريد إذاعتها لجميع الأعضاء:")
        bot.register_next_step_handler(msg, process_broadcast)

    elif action == "admin_ban":
        bot.answer_callback_query(call.id)
        msg = bot.send_message(call.message.chat.id, "🚫 أرسل الآن آيدي (ID) العضو المراد حظره:")
        bot.register_next_step_handler(msg, process_ban)

    elif action == "admin_unban":
        bot.answer_callback_query(call.id)
        msg = bot.send_message(call.message.chat.id, "🟢 أرسل الآن آيدي (ID) العضو لفك الحظر عنه:")
        bot.register_next_step_handler(msg, process_unban)

    conn.close()

def process_broadcast(message):
    if str(message.from_user.id) != str(ADMIN_ID): return
    if message.text in ['/start', '/admin']: 
        bot.reply_to(message, "📥 تم إلغاء الإذاعة.")
        return

    conn = sqlite3.connect("database.db")
    cursor = conn.cursor()
    cursor.execute("SELECT user_id FROM users WHERE banned = 0")
    users = cursor.fetchall()
    conn.close()

    bot.send_message(ADMIN_ID, f"⏳ جاري بدء الإذاعة إلى {len(users)} عضو...")
    success, blocked = 0, 0

    for user in users:
        uid = user[0]
        try:
            bot.copy_message(chat_id=uid, from_chat_id=message.chat.id, message_id=message.message_id)
            success += 1
        except Exception:
            blocked += 1
                
    bot.send_message(ADMIN_ID, f"✅ **اكتملت الإذاعة بنجاح!**\n\n🟢 تم الإرسال: `{success}`\n❌ فشل: `{blocked}`", parse_mode="Markdown", reply_markup=get_admin_keyboard())

def process_ban(message):
    if str(message.from_user.id) != str(ADMIN_ID): return
    try:
        target_id = int(message.text.strip())
        conn = sqlite3.connect("database.db")
        cursor = conn.cursor()
        cursor.execute("UPDATE users SET banned = 1 WHERE user_id = ?", (target_id,))
        conn.commit()
        conn.close()
        bot.reply_to(message, f"🚫 تم حظر العضو `{target_id}` بنجاح.", parse_mode="Markdown", reply_markup=get_admin_keyboard())
    except ValueError:
        bot.reply_to(message, "⚠️ يرجى إرسال الآيدي كأرقام فقط.", reply_markup=get_admin_keyboard())

def process_unban(message):
    if str(message.from_user.id) != str(ADMIN_ID): return
    try:
        target_id = int(message.text.strip())
        conn = sqlite3.connect("database.db")
        cursor = conn.cursor()
        cursor.execute("UPDATE users SET banned = 0 WHERE user_id = ?", (target_id,))
        conn.commit()
        conn.close()
        bot.reply_to(message, f"🟢 تم فك الحظر عن `{target_id}` بنجاح.", parse_mode="Markdown", reply_markup=get_admin_keyboard())
    except ValueError:
        bot.reply_to(message, "⚠️ يرجى إرسال الآيدي كأرقام فقط.", reply_markup=get_admin_keyboard())

# --- استقبال الروابط ---
@bot.message_handler(func=lambda message: True)
def handle_message(message):
    user_id = message.from_user.id
    if is_banned(user_id):
        bot.reply_to(message, "❌ You have been banned from using this bot.")
        return

    add_or_update_user(user_id, message.from_user.username)
    lang = get_user_lang(user_id) or "ar"
    url = message.text.strip()

    if not is_valid_url(url):
        err_text = "⚠️ يرجى إرسال رابط صحيح من TikTok, Instagram, أو Facebook." if lang == "ar" else "⚠️ Please send a valid link from TikTok, Instagram, or Facebook."
        bot.reply_to(message, err_text, reply_markup=get_support_buttons(lang))
        return

    pending_links[user_id] = url

    markup = InlineKeyboardMarkup()
    markup.add(InlineKeyboardButton("🎥 𝕍𝕚𝕕𝕖𝕠", callback_data="format_video"))
    markup.add(InlineKeyboardButton("🎵 𝔸𝕦𝕕𝕚𝕠", callback_data="format_audio"))
    
    bot.reply_to(message, " 𝐂𝐡𝐨𝐨𝐬𝐞 𝐭𝐡𝐞 𝐟𝐨𝐫𝐦𝐚𝐭 𝐲𝐨𝐮 𝐰𝐚𝐧𝐭 𝐭𝐨 𝐝𝐨𝐰𝐧𝐥𝐨𝐚𝐝...😍:", reply_markup=markup)

# --- معالجة اختيار الفيديو/الصوت ---
@bot.callback_query_handler(func=lambda call: call.data in ["format_video", "format_audio"])
def handle_format_choice(call):
    user_id = call.from_user.id
    if user_id not in pending_links:
        bot.answer_callback_query(call.id, "⏳ Session expired. Please send the link again.")
        return

    url = pending_links.pop(user_id)
    choice = "video" if call.data == "format_video" else "audio"

    bot.edit_message_text("✦ 𝑷𝒓𝒆𝒑𝒂𝒓𝒊𝒏𝒈 𝒚𝒐𝒖𝒓 𝒅𝒐𝒘𝒏𝒍𝒐𝒂𝒅... 💬✦", chat_id=call.message.chat.id, message_id=call.message.message_id)
    
    # تشغيل عملية التحميل في Thread منفصل لمنع تجميد البوت للأعضاء الآخرين
    threading.Thread(target=download_and_send, args=(call.message, url, choice)).start()

def download_and_send(status_message, url, choice):
    chat_id = status_message.chat.id
    message_id = status_message.message_id
    user_lang = get_user_lang(chat_id) or "ar"
    file_template = f"temp_downloads/{chat_id}_{message_id}.%(ext)s"

    # تحديد أيد الرسالة الأصلية التي يتم الرد عليها بأمان دون أخطاء
    reply_to_id = status_message.reply_to_message.message_id if status_message.reply_to_message else None

    # إعدادات متقدمة لـ yt-dlp لتجاوز حجب المواصلات والتنزيل بأعلى جودة
    ydl_opts = {
        'outtmpl': file_template,
        'quiet': True,
        'ignoreerrors': True,
        'nocheckcertificate': True,
        'http_headers': {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        }
    }

    if choice == "video":
        ydl_opts['format'] = 'bestvideo+bestaudio/best'
    else:
        ydl_opts['format'] = 'bestaudio/best'
        ydl_opts['postprocessors'] = [{
            'key': 'FFmpegExtractAudio',
            'preferredcodec': 'mp3',
            'preferredquality': '192',
        }]

    actual_filename = None
    try:
        with YoutubeDL(ydl_opts) as ydl:
            info = ydl.extract_info(url, download=True)
            if info:
                filename = ydl.prepare_filename(info)
                actual_filename = filename

                if not os.path.exists(actual_filename):
                    base, _ = os.path.splitext(filename)
                    exts = ['mp3'] if choice == 'audio' else ['mp4', 'mkv', 'webm']
                    for ext in exts:
                        candidate = f"{base}.{ext}"
                        if os.path.exists(candidate):
                            actual_filename = candidate
                            break

        if actual_filename and os.path.exists(actual_filename):
            bot.edit_message_text(" ✦ 𝒀𝒐𝒖𝒓 𝒇𝒊𝒍𝒆 𝒊𝒔 𝒃𝒆𝒊𝒏𝒈 𝒖𝒑𝒍𝒐𝒂𝒅𝒆𝒅... ✦✔️", chat_id=chat_id, message_id=message_id)
            with open(actual_filename, 'rb') as file:
                if choice == "video":
                    bot.send_video(chat_id, file, reply_to_message_id=reply_to_id, reply_markup=get_support_buttons(user_lang))
                else:
                    bot.send_audio(chat_id, file, reply_to_message_id=reply_to_id, reply_markup=get_support_buttons(user_lang))
            bot.delete_message(chat_id, message_id)
        else:
            bot.edit_message_text("❌ Couldn't find the downloaded file.", chat_id=chat_id, message_id=message_id, reply_markup=get_support_buttons(user_lang))

    except Exception as e:
        print(f"Error: {e}")
        bot.edit_message_text("❌ Failed to download. Ensure the link is public.", chat_id=chat_id, message_id=message_id, reply_markup=get_support_buttons(user_lang))

    finally:
        # مسح الملف من السيرفر فور الانتهاء أو الفشل لتوفير المساحة
        if actual_filename and os.path.exists(actual_filename):
            try:
                os.remove(actual_filename)
            except Exception:
                pass

# --- تشغيل البوت ---
if __name__ == "__main__":
    try:
        bot.remove_webhook()
    except Exception as e:
        print(f"⚠️ تنبيه الويب هوك: {e}")
        
    set_bot_menu()
    print("🚀 البوت يعمل بنجاح...")
    bot.infinity_polling(skip_pending=True)
