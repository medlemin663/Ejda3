# Volumes A–K — Restoration Status

تمت استعادة النسخة الأفضل السابقة مع تحسينات محددة: تنسيق EventBus، إضافة PrismaModule/PrismaService وdatabase package، إضافة config/i18n/ui/schema package contracts، إضافة ملفات Frontend الأساسية، ونقل `apps/api/tsconfig.json` إلى Volume B مع إبقاء مرجع غير مكرر في Volume K.

`prisma/schema.prisma` الكامل لا يمكن توليده بأمان من Markdown وحده لأن نماذج Volumes B–I الكاملة وقيودها غير مرفقة؛ أُدرجت ملاحظة صريحة في Volume A بدلاً من إنشاء schema ناقص قد يكسر migration أو يخفي نواقص حرجة.

هذه حزمة وثائق وcode snippets مستعادة ومصححة. يلزم تشغيل build/type-check/test على المستودع الفعلي قبل اعتمادها إنتاجياً.
