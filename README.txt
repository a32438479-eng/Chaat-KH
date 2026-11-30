Chat-KH - نسخة Firebase + Google Sign-In

الملفات:
- index.html / style.css / firebase.js / app.js: واجهة التطبيق.
- firestore.rules: قواعد أمان Firestore.
- manifest.json: إعدادات PWA.

قبل التشغيل:
1) في Firebase Console > Authentication > Sign-in method تأكد أن Google مفعّل.
2) في Authentication > Settings > Authorized domains أضف نطاق GitHub Pages بعد النشر:
   username.github.io
   (استبدل username باسم حساب GitHub، ولا تضع https:// ولا مسار المستودع).
3) في Firestore > Rules الصق محتوى firestore.rules ثم اضغط Publish.
4) ارفع ملفات الواجهة الخمسة: index.html, style.css, firebase.js, app.js, manifest.json
   إلى جذر مستودع GitHub الذي تفعّل له GitHub Pages.
5) افتح رابط GitHub Pages لتجربة تسجيل Google.

مهم:
- لا ترفع أي Service Account JSON أو private key إلى GitHub.
- إعدادات Firebase Web الظاهرة في firebase.js ليست مفتاح خدمة خاصًا؛ حماية البيانات تعتمد على Firestore Rules.
- يجب اختبار القواعد وتدفق المستخدمين قبل الاستخدام العام.
- النسخة الحالية تنشئ جهة الاتصال في قائمة المستخدم الذي أضاف الصديق فقط؛ لا يوجد قبول/رفض طلب صداقة.
- لا تدّعي هذه النسخة وجود تشفير طرفي End-to-End.
