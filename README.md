# ภาษามลายูถิ่นเพื่อการสื่อสาร

เว็บบน Vercel: โค้ดอยู่ที่รากของคลัง ข้อมูลเก็บใน Supabase คีย์ลับอยู่ใน Environment Variables ของ Vercel เท่านั้น

เมื่อแก้ไฟล์หน้าเว็บ ให้เปลี่ยนเลข V ใน sw.js
เมื่อแก้ chat.js หรือ content.json ให้สร้าง api/_bot.js และ api/_content.json ใหม่ (ใช้โดยบอต LINE)

## รุ่น v8: สมาชิก กิจกรรม แบบประเมิน ไฟล์
- ฐานข้อมูลเพิ่ม: app_users, app_user_sessions, app_events, app_responses, app_member_stats, app_dashboard() และ Storage bucket `app-files` (สาธารณะ, ไม่เกิน 50 MB ต่อไฟล์)
- เซิร์ฟเวอร์: api/_members.js  หน้าเว็บ: member.js, report.js  หลังบ้าน: admin2.js
- api/_forms.json คือแบบประเมินตั้งต้น ต้องตรงกับ forms ใน content.json
