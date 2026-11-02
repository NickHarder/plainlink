// P08: what URLSearchParams + new URL make of wrapper targets a content script would decode.
const wrapped = [
  "https://www.google.com/url?q=https%3A%2F%2Fexample.com%2Fa%3Fid%3D1%26utm_source%3Dx&sa=D",
  "https://www.google.com/url?q=javascript%3Aalert(document.domain)",
  "https://l.facebook.com/l.php?u=data%3Atext%2Fhtml%2C%3Cscript%3Ealert(1)%3C%2Fscript%3E",
  "https://www.youtube.com/redirect?q=https%253A%252F%252Fexample.com%252F",
  "https://www.google.com/url?q=%20JaVaScRiPt:alert(1)",
  "https://www.google.com/url?q=//evil.example/",
];
for (const w of wrapped) {
  const outer = new URL(w);
  const raw = outer.searchParams.get("q") ?? outer.searchParams.get("u");
  let parsed;
  try { const u = new URL(raw); parsed = { protocol: u.protocol, href: u.href.slice(0, 60) }; } catch (e) { parsed = { error: e.constructor.name }; }
  console.log(JSON.stringify({ decoded: raw.slice(0, 60), parsed }));
}
