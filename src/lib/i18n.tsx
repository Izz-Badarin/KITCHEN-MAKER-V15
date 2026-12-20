import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type UiLang = "en" | "ar";

const LANG_STORAGE_KEY = "cnc-ui-lang";

/** Clean offline EN / AR dictionary for shell, tabs, catalog, swapper, and workshop pack. */
export const I18N_MESSAGES = {
  en: {
    // Language toggle
    "lang.toggle": "EN / عربي",
    "lang.en": "EN",
    "lang.ar": "عربي",
    "lang.switchToAr": "Switch interface to Arabic (RTL)",
    "lang.switchToEn": "Switch interface to English (LTR)",

    // Navigation & tabs
    "tab.project": "Project",
    "tab.plan": "Floor Plan",
    "tab.room": "Room Planner",
    "tab.edit": "Edit Cabinet",
    "tab.view3d": "3D View",
    "tab.view2d": "2D Drawings",
    "tab.cutlist": "Cut List",
    "tab.nesting": "Sheet Nesting",
    "tab.drill": "Drilling",
    "tab.dxf": "DXF Export",
    "tab.cnc": "CNC Sim",
    "tab.bom": "BOM & Quote",
    "tab.shop": "Shop Floor",
    "tab.settings": "Settings",

    // Common actions
    "action.save": "Save",
    "action.cancel": "Cancel",
    "action.close": "Close",
    "action.undo": "Undo",
    "action.redo": "Redo",
    "action.reset": "Reset",
    "action.resetFilter": "Reset Filter",
    "action.downloadZip": "Download ZIP",
    "action.workshopPack": "Workshop Pack (.zip)",
    "action.swapConfig": "Swap Configuration",
    "action.addUnit": "Add Unit",
    "action.search": "Search units (English / Arabic)…",
    "action.export": "Export",
    "action.print": "Print",

    // Catalog categories
    "cat.all": "All",
    "cat.base": "Kitchen Base",
    "cat.wall": "Wall & Glass",
    "cat.tall": "Tall & Towers",
    "cat.wardrobe": "Wardrobe & Dressing",
    "cat.bathroom": "Bathroom & Laundry",
    "cat.shoe": "Shoe & Entryway",
    "cat.bedroom": "Bedroom & Dressing",
    "cat.appliance": "Appliance Housings",
    "cat.office": "Bookcases & Office",
    "cat.media": "TV & Living",

    // Explorer & Quick Add
    "catalog.title": "Unit Catalog",
    "catalog.empty": "No matching units found.",
    "catalog.dragHint": "Click to add or drag onto plan",

    // In-place swapper
    "swap.title": "Swap Configuration",
    "swap.subtitle": "Replaces internal layout in place while keeping W×H×D, room pose, method, and finish.",
    "swap.apply": "Swap",
    "swap.done": "Swapped configuration in place.",
    "swap.filterAll": "All Layouts",
    "swap.empty": "No presets match your search.",
    "swap.currentSize": "Preserved size",

    // Workshop ZIP pack modal
    "pack.title": "Workshop Production Pack (.zip)",
    "pack.subtitle": "Bundle all offline production files into one ready-to-run archive.",
    "pack.includeCnc": "Include Syntec CNC programs (.TXT)",
    "pack.cncWarning": "Some sheets have CNC validation issues. You can still export paperwork without CNC files.",
    "pack.building": "Building ZIP archive…",
    "pack.ready": "files ready in archive",
    "pack.emptyProject": "Add at least one cabinet or panel before exporting a Workshop Pack.",
    "pack.success": "Workshop Pack downloaded.",
    "pack.file.cutCsv": "Cut List (CSV)",
    "pack.file.cutHtml": "Cut List (Printable HTML)",
    "pack.file.drillCsv": "Drilling List (CSV)",
    "pack.file.nestCsv": "Nesting Summary (CSV)",
    "pack.file.dxf": "Sheet DXF Layouts",
    "pack.file.labels": "Part Labels (HTML)",
    "pack.file.bom": "BOM & Materials Report (HTML)",
    "pack.file.quote": "Client Quote (HTML)",
    "pack.file.backup": "Project Backup (JSON)",
    "pack.file.summary": "Job Summary (TXT)",
    "pack.file.cnc": "Syntec CNC Programs (.TXT)",
  },
  ar: {
    // Language toggle
    "lang.toggle": "عربي / EN",
    "lang.en": "EN",
    "lang.ar": "عربي",
    "lang.switchToAr": "تحويل الواجهة إلى العربية",
    "lang.switchToEn": "تحويل الواجهة إلى الإنجليزية",

    // Navigation & tabs
    "tab.project": "المشروع",
    "tab.plan": "مخطط الأرضية",
    "tab.room": "تصميم الغرفة",
    "tab.edit": "تعديل الخزانة",
    "tab.view3d": "عرض 3D",
    "tab.view2d": "رسومات 2D",
    "tab.cutlist": "قائمة التقطيع",
    "tab.nesting": "توزيع الألواح",
    "tab.drill": "التثقيب",
    "tab.dxf": "تصدير DXF",
    "tab.cnc": "محاكاة CNC",
    "tab.bom": "المواد والتسعير",
    "tab.shop": "أرضية الورشة",
    "tab.settings": "الإعدادات",

    // Common actions
    "action.save": "حفظ",
    "action.cancel": "إلغاء",
    "action.close": "إغلاق",
    "action.undo": "تراجع",
    "action.redo": "إعادة",
    "action.reset": "إعادة ضبط",
    "action.resetFilter": "مسح التصفية",
    "action.downloadZip": "تنزيل ملف ZIP",
    "action.workshopPack": "حزمة الورشة (.zip)",
    "action.swapConfig": "تبديل التصميم",
    "action.addUnit": "إضافة وحدة",
    "action.search": "ابحث عن وحدة (عربي / English)…",
    "action.export": "تصدير",
    "action.print": "طباعة",

    // Catalog categories
    "cat.all": "الكل",
    "cat.base": "خزائن مطبخ سفلية",
    "cat.wall": "خزائن علوية وزجاج",
    "cat.tall": "خزائن طويلة وأبراج",
    "cat.wardrobe": "دواليب وغرف ملابس",
    "cat.bathroom": "حمام وغسيل",
    "cat.shoe": "أحذية ومدخل",
    "cat.bedroom": "نوم وتسريحة",
    "cat.appliance": "بيوت أجهزة المطبخ",
    "cat.office": "مكتبات ومكاتب",
    "cat.media": "تلفاز ومعيشة",

    // Explorer & Quick Add
    "catalog.title": "مكتبة الوحدات",
    "catalog.empty": "لا توجد وحدات مطابقة.",
    "catalog.dragHint": "اضغط للإضافة أو اسحب إلى المخطط",

    // In-place swapper
    "swap.title": "تبديل التصميم الداخلي",
    "swap.subtitle": "يستبدل التقسيم الداخلي في مكانه مع الحفاظ على الأبعاد والموقع والطريقة والخامة.",
    "swap.apply": "تبديل",
    "swap.done": "تم تبديل تصميم الخزانة في مكانها.",
    "swap.filterAll": "كل التصاميم",
    "swap.empty": "لا توجد وحدات مطابقة للبحث.",
    "swap.currentSize": "المقاس المحفوظ",

    // Workshop ZIP pack modal
    "pack.title": "حزمة إنتاج الورشة (.zip)",
    "pack.subtitle": "تجميع كل ملفات التصنيع أوفلاين في ملف مضغوط واحد جاهز للتنفيذ.",
    "pack.includeCnc": "تضمين برامج CNC سنتك (.TXT)",
    "pack.cncWarning": "توجد ملاحظات تحقق في بعض الألواح. يمكنك تنزيل بقية ملفات الورشة بدون CNC.",
    "pack.building": "جارٍ تجهيز ملف ZIP…",
    "pack.ready": "ملفات جاهزة في الحزمة",
    "pack.emptyProject": "أضف خزانة أو لوحاً واحداً على الأقل قبل تصدير حزمة الورشة.",
    "pack.success": "تم تنزيل حزمة الورشة بنجاح.",
    "pack.file.cutCsv": "قائمة التقطيع (CSV)",
    "pack.file.cutHtml": "قائمة التقطيع (HTML للطباعة)",
    "pack.file.drillCsv": "قائمة التثقيب (CSV)",
    "pack.file.nestCsv": "ملخص توزيع الألواح (CSV)",
    "pack.file.dxf": "مخططات الألواح (DXF)",
    "pack.file.labels": "ملصقات القطع (HTML)",
    "pack.file.bom": "تقرير المواد والكميات (HTML)",
    "pack.file.quote": "عرض سعر العميل (HTML)",
    "pack.file.backup": "نسخة احتياطية للمشروع (JSON)",
    "pack.file.summary": "ملخص أمر العمل (TXT)",
    "pack.file.cnc": "برامج CNC سنتك (.TXT)",
  },
} as const;

export type I18nKey = keyof typeof I18N_MESSAGES.en;

export function readStoredLang(): UiLang {
  try {
    return localStorage.getItem(LANG_STORAGE_KEY) === "ar" ? "ar" : "en";
  } catch {
    return "en";
  }
}

export function applyDocumentLang(lang: UiLang): void {
  if (typeof document === "undefined") return;
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
}

export function translate(lang: UiLang, key: I18nKey): string {
  return I18N_MESSAGES[lang][key] ?? I18N_MESSAGES.en[key] ?? key;
}

interface I18nContextValue {
  lang: UiLang;
  isRtl: boolean;
  setLang: (next: UiLang) => void;
  toggleLang: () => void;
  t: (key: I18nKey) => string;
}

const I18nContext = createContext<I18nContextValue>({
  lang: "en",
  isRtl: false,
  setLang: () => {},
  toggleLang: () => {},
  t: (key) => translate("en", key),
});

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<UiLang>(() => readStoredLang());

  useEffect(() => {
    applyDocumentLang(lang);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {}
  }, [lang]);

  const setLang = useCallback((next: UiLang) => {
    setLangState(next);
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => (prev === "en" ? "ar" : "en"));
  }, []);

  const t = useCallback((key: I18nKey) => translate(lang, key), [lang]);

  const value = useMemo<I18nContextValue>(
    () => ({ lang, isRtl: lang === "ar", setLang, toggleLang, t }),
    [lang, setLang, toggleLang, t],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
