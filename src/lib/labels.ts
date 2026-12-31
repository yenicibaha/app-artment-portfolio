/** Every word of the interface that is not in apps.json. Add a language by copying a block; `"language"` in apps.json picks it. */
const en = {
  apps: "Apps", window: "window", floor: "Floor", house: "Building", glass: "m² of glass",
  open: "open", close: "close", website: "Website", code: "Code", music: "Music", fly: "Fly", stop: "Stop", flyStork: "Fly the stork", flyBird: "Fly the bird", scroll: "or scroll",
  empty: "This flat is empty. Try the lit ones.", toLet: "TO LET", emptyFlat: "Empty flat", idea: "Got an idea? Write", ring: "Ring the bell", all: "Open or close every window",
  hintShutters: "Tap the shutters. The door works them all.", hintScreens: "Tap a screen to slide it. The front door works them all.",
  email: "Email", copyEmail: "Copy my email", copied: "Email copied", adapted: "adapted", notFound: "Page not found", home: "Go to the home page", more: "and more",
  count: (n: number) => `${n} ${n === 1 ? "app" : "apps"}`, one: "one building", street: "one street", by: (name: string) => `Apps by ${name}`,
};
const tr: typeof en = {
  apps: "Uygulamalar", window: "penceresi", floor: "Kat", house: "Bina", glass: "m² cam",
  open: "aç", close: "kapat", website: "Siteyi aç", code: "Kod", music: "Müzik", fly: "Uçur", stop: "Durdur", flyStork: "Leyleği uçur", flyBird: "Kuşu uçur", scroll: "ya da kaydır",
  empty: "Bu daire boş. Işığı yananlara uğra.", toLet: "KİRALIK", emptyFlat: "Boş daire", idea: "Fikrin mi var? Yaz", ring: "Zile bas", all: "Bütün pencereleri aç veya kapat",
  hintShutters: "Pencerelere dokun. Kapı hepsini açıp kapatır.", hintScreens: "Panjura dokun, pencere açılıp kapansın. Kapı hepsini birden çalıştırır.",
  email: "E-posta", copyEmail: "E-postamı kopyala", copied: "E-posta kopyalandı", adapted: "uyarlandı", notFound: "Sayfa bulunamadı", home: "Ana sayfaya git", more: "ve diğerleri",
  count: (n: number) => `${n} uygulama`, one: "tek bina", street: "tek sokak", by: (name: string) => `Uygulamalar: ${name}`,
};
export const languages: Record<string, typeof en> = { en, tr };
