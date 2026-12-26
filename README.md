# Melayu Thin (ภาษามลายูถิ่นเพื่อการสื่อสาร)

เว็บบน Vercel: โค้ดอยู่ที่รากของคลัง ข้อมูลเก็บใน Supabase คีย์ลับอยู่ใน Environment Variables ของ Vercel เท่านั้น

เมื่อแก้ไฟล์หน้าเว็บ ให้เปลี่ยนเลข V ใน sw.js
เมื่อแก้ chat.js หรือ content.json ให้สร้าง api/_bot.js และ api/_content.json ใหม่ (ใช้โดยบอต LINE)

## รุ่น v8: สมาชิก กิจกรรม แบบประเมิน ไฟล์
- ฐานข้อมูลเพิ่ม: app_users, app_user_sessions, app_events, app_responses, app_member_stats, app_dashboard() และ Storage bucket `app-files` (สาธารณะ, ไม่เกิน 50 MB ต่อไฟล์)
- เซิร์ฟเวอร์: api/_members.js  หน้าเว็บ: member.js, report.js  หลังบ้าน: admin2.js, admin3.js
- train.js คำนวณนาทีฝึก คลินิกภาษา ภารกิจ และแบบวัด 100 คะแนน จากรายการใน app_events (log, mission, self, clinic, speak)
- api/_forms.json คือแบบประเมินตั้งต้น ต้องตรงกับ forms ใน content.json
- plan.js แสดงกำหนดการรายหน่วยงานจาก schedule.plan

## สื่อและกิจกรรม (sw v19)
- `media.js` แสดงสื่อและกิจกรรมทั้งสองหน้า, `admin4.js` คือหน้าอัปโหลดและสร้างกิจกรรมในหลังบ้าน (`#backoffice-media`, `#backoffice-activities`)
- ไฟล์อยู่ในที่เก็บ `app-files` (ไม่เกิน 50 MB ต่อไฟล์) ข้อมูลอยู่ใน `app_content` หมวด `media` และ `activities`
- `sw.js` ใช้ไฟล์ในเครื่องก่อน ทุกครั้งที่แก้ไฟล์ต้องเปลี่ยนเลข V ไม่เช่นนั้นผู้เรียนจะไม่ได้ของใหม่

## รอบการเรียน (sw v23)
- `lock.js` กำหนดรอบ 1 2 3 (= `book` ของบทเรียน) จบรอบเมื่อสอบท้ายหน่วยผ่านเกณฑ์ครบทุกหน่วย และผู้ดูแลเปิดรอบให้ ตั้งค่าที่ `#backoffice-lock` เก็บใน `site.lock`
- หน่วยรอบที่ 3 ใช้ `use` ดึงคำจากบทเดิมมาทบทวนและสอบ เมื่อมีเอกสารรอบที่ 3 ให้เพิ่มหมวดคำและบทสนทนาในบทนั้นได้จากหลังบ้าน
- เป็นการล็อกหน้าจอเพื่อจัดลำดับการเรียน เนื้อหายังอยู่ใน `content.json` ที่เปิดอ่านได้
