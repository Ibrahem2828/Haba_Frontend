# ربط التطبيقين
المصدر التنفيذي [openapi.yaml](openapi.yaml). استورده في أداة اختبار API. العناوين تبدأ بـ /v1 دون شرطة نهائية. البيئة المحلية للمحاكي Android عبر 10.0.2.2:8000 عند تشغيل خادم التطوير المحلي. استخدم HTTPS في بيئة الخادم.

1. POST /v1/register ثم POST /v1/login بجسم username وpassword. التسجيل للزبون. خزّن token في المخزن الآمن للجهاز وأرسله في Authorization بصيغة Bearer متبوعة بمسافة والرمز. تحقق من role وgrants عبر GET /v1/me. عند 401 أعد الدخول. POST /v1/logout بجسم فارغ {}.
2. أرسل Content-Type بقيمة application/json ومفتاح Idempotency-Key فريداً مثل UUID لكل كتابة عدا الدخول والتسجيل والخروج. احتفظ بالمفتاح والجسم عند فقد الاستجابة. نجاح الكتابة 200. عند 409 اقرأ code، وعند 422 اعرض fieldErrors. لا تعاود محاولة 403 آلياً.
3. GET /v1/catalog?color=red ثم POST /v1/reservations بجسم {"variantId":1,"mode":"free"}. استخدم expiresAt وserverTime. عند النفاد POST /v1/product-requests بجسم {"variantId":1,"description":"أحمر","quantity":1}. اقرأ me/reservations وme/purchases وme/notifications. مرّر nextCursor باسم cursor للصفحات التالية.
4. تطبيق المحل يستخدم staff/categories ثم staff/products ثم staff/variants. سجّل staff/purchases/create وأكد staff/purchases/{id}/receive. اعرض staff/inventory واحتفظ بالحقل version.
5. مثال POST /v1/staff/sales
```json
{"lines":[{"variantId":1,"location":"shop","quantity":1,"baseVersion":2,"discount":"0.00"}],"settlement":"cash"}
```
أضف reservationId عند البيع من حجز واستعمل الموقع المخصص له. في تأكيد العربون لا يكفي HTTP 200. تحقق أن status يساوي active. تعني deposit_review تحويل الحالة للمدير دون وعد بالقطعة.
6. عند عودة الشبكة POST /v1/staff/sync بجسم operations كمصفوفة. أرسل operationId ثابتاً وdeviceId وoccurredAt بصيغة UTC وpayload مطابقاً لبيع نقدي مع baseVersion. عالج كل نتيجة منفردة. لا تحذف تعارضاً من الطابور قبل مراجعته. لا تعرض المبيعات المحلية كنهائية.
7. المبالغ النقدية عشرية. قد تظهر بعض المجاميع الصفرية كرقم. احتفظ بدقة عشرية. لا تعتمد على نوع الحقل لتحديد الصلاحية. بعض مخططات الاستجابة عامة، راجع اختبارات shop/tests.py لأمثلة فعلية.
