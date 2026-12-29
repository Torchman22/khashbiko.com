/* ==========================================================================
   بيانات الشريط الإعلاني
   ==========================================================================
   تم إنشاء/تحديث هذا الملف بواسطة لوحة تحكم خشبيكو (admin/index.html).
   ========================================================================== */

const ANNOUNCEMENT_BAR = {
  enabled: true,
  mode: "static",
  direction: "rtl",
  staticAlign: "center",
  speed: "medium",
  customSpeed: 60,
  bgColor: "#F1F1F1",
  textColor: "#303030",
  accentColor: "#777777",
  textSize: 17,
  textWeight: "bold",
  emojiSize: 19,
  imageSize: 20,
  borderRadius: 9
};

const ANNOUNCEMENTS = [
  { id: "a1", text: "اكتشف منتجات المتجر", emoji: "🎉", image: "", link: "", enabled: true },
  { id: "a2", text: "تصفّح المنتجات حسب القسم", emoji: "🚚", image: "", link: "", enabled: true },
  { id: "a3", text: "اكتشف منتجاتنا الجديدة", emoji: "✨", image: "", link: "index.html#products", enabled: true },
  { id: "a4", text: "أضف منتجاتك للسلة وأكّد الطلب عبر واتساب", emoji: "🛒", image: "", link: "", enabled: true }
];