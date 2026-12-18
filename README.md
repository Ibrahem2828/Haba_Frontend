# حبّة رمان | الدورة الأولى
تطبيقان مستقلان لأندرويد بالعربية مع واجهة مشتركة وهوية وصلاحيات منفصلة. فرع التطوير لا ينشر أي خدمة ولا يتضمن عنواناً حقيقياً أو مفاتيح. ملفات التصدير المحلية JavaScript للاختبار، وليست APK.

## التشغيل
استخدم Node 24 وبيئة Expo SDK 54. ثبّت الحزم باستخدام npm install في الجذر. شغّل npm run check ثم npm test. حدّد EXPO_PUBLIC_APP بالقيمة staff أو customer قبل كل تشغيل. ضع في EXPO_PUBLIC_API_URL أصل HTTPS لبيئة اختبار معزولة دون مسار، عبر إعداد محلي خارج Git. العنوان المضمّن في أي تطبيق جوال قابل للاستخراج ولا يصلح لإخفاء خادم الإنتاج. لا تستخدم بيئة الإنتاج.

```powershell
$env:EXPO_PUBLIC_APP='staff'
npx expo export --platform android --output-dir dist/staff --max-workers 1 --no-bytecode
$env:EXPO_PUBLIC_APP='customer'
npx expo export --platform android --output-dir dist/customer --max-workers 1 --no-bytecode
```

للبناء على جهاز مجهز بـ Android SDK وJDK استخدم نسختين منفصلتين نظيفتين من المصدر واضبط متغير التطبيق في كل واحدة قبل npx expo run:android. تحقق من ظهور com.habatrumman.staff وcom.habatrumman.customer. يمنع خلط مجلد android الناتج بين النسختين. لا ترفع مفاتيح التوقيع.

## نطاق القبول
- U01-01…03 تسجيل دخول منفصل وتسجيل الزبون واستعادة الحساب. التحقق بالرسائل مؤجل، واستجابة OTP_UNAVAILABLE متوقعة حتى اعتماد مزود.
- U01-04…06 الموظفون والصلاحيات والأجهزة والتدقيق والتشخيص. ينشئ المدير الموظف من التطبيق. ينشأ المدير والدعم بأمر provision_account من الباك.
- U01-07 إدارة الجلسة وتغيير كلمة المرور واختبار الطابور. يحمي SecureStore الجلسة ببصمة عند توفر المصادقة الحيوية. محفوظات الاختبار محصورة بأربعين معرفاً لكل حساب ولا تنفذ بيعاً أو مزامنة مالية.
- T01-01…05 راجع اختبارات الباك. T01-06 اختبر في جهاز حقيقي بعد تسجيل الدخول وفصل الإنترنت وحفظ معرفات وإغلاق التطبيق ثم استعادة الاتصال وفتح الحساب ومطابقة العدد. اختبارات Node تقيس منطق الحفظ بمخزن بديل فقط. فتح جلسة كاملة دون اتصال وحصص البيع خارج هذا الإصدار.
- افحص يدوياً حجم الخط الكبير وRTL وقارئ الشاشة ومفاتيح الرجوع وفقدان الشبكة وإبطال الجهاز. خط Cairo غير مرفق ويستخدم خط النظام مؤقتاً. الانتقال للدورة التالية بقرار بعد المراجعة.

[عقد الدورة](packages/contracts/cycle01.json) · [الهوية](assets/brand/Guide.html) · [الشاشات](docs/screens.md)

## دورة المنتجات HR-SRS-C02
من حساب المدير افتح المنتجات ثم أضف تصنيفاً وموقعاً فرعياً عند الحاجة. أنشئ بطاقة ثم أضف المقاس واللون والقماش والموقع والسعر. يظهر الرمز الداخلي بعد الحفظ. انشر بعد إضافة متغير صالح. استخدم اختيار صورة عبر منتقي ملفات أندرويد. خيار إزالة الخلفية يناسب الصور ذات الخلفية الموحّدة. لا تتطلب الدورة كاميرا أو باركود.

عقد الدورة في packages/contracts/cycle02.json. البحث المحلي T02-06 يستخدم آخر نسخة للقراءة مرتبطة بالحساب ويعرض توقيت التحديث. يحتاج فتح جلسة جديدة إلى الشبكة. اختبر على جهاز فعلي بعد تحديث البيانات ثم افصل الاتصال وابحث بالرمز وتحقق من السعر والموقع. لا تعدّل الرصيد بهذه الدورة.

## دورة المشتريات HR-SRS-C03
ادخل من تطبيق المحل إلى المخزون والمشتريات. أنشئ مورداً ثم اختر شراء جديد. للشراء بالسيري أدخل عدد السيريات وسعر السيري الواحد ثم أضف المقاسات بعددها داخل سيري واحد. اضغط احتساب التكلفة لمراجعة إجمالي القطع والنقل قبل حفظ المسودة. من فواتير الموردين اختر الموقع والعدد المستلم من كل مقاس ثم اعتمد الاستلام. السداد والمرتجع يحتاجان مرجعاً فريداً. يختار المدير طريقة احتساب التكلفة مع سبب التغيير.

تقبل المعاينة ملف Excel بصف عناوين sku وqty وunit_cost. الاستيراد لبنود شراء بالقطعة ولا ينشئ منتجات أو يزيد المخزون مباشرة. يمكنك إنشاء منتج من داخل الفاتورة. عقد الدورة packages/contracts/cycle03.json. اختبر على جهازين قبل الاعتماد، وراجع آخر حركة عند انقطاع الشبكة قبل تكرار إجراء من جلسة جديدة. مفتاح إعادة الإرسال محفوظ في ذاكرة الشاشة لنفس الطلب. لا تُسجل مبيعات من حصة الجهاز في هذه الدورة.


## HR-SRS-C04 · Retail checkout

One shared till, retail prices in SYP, manager-defined staff discount ceilings.
Cash and manually confirmed Sham Cash references are recorded. No payment gateway.
Use the paired cycle04.json contract. Apply migration 0009 before updating staff devices.
Legacy sale and sync endpoints are disabled. Reconcile outstanding legacy queues before upgrading.

| Acceptance | Evidence |
| --- | --- |
| T04-01 and T04-06 | Checkout.test_once, test_offline and RaceCheckout.test_concurrent_replay (PostgreSQL) |
| T04-02 and T04-03 | test_markup, test_limit_combines_both and mobile cash math |
| T04-04 and T04-05 | test_offline, test_expired and mobile quota and storage recovery tests |
| T04-07 | test_pdf, test_employee_cannot_administer_shared_register |

Offline cash requires a previously refreshed device quota and open till.
Provisional operations retry in the register with an empty cart. Review conflicts manually.
Sync every device before closing. Reopening the app offline, Android PDF storage,
physical device network transitions and PostgreSQL concurrency require acceptance on target infrastructure.
