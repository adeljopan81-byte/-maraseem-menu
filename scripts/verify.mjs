import { readFileSync } from "node:fs";
import vm from "node:vm";

const fail = [];
const read = (path) => {
  try { return readFileSync(path, "utf8"); }
  catch { fail.push("Missing required file: " + path); return ""; }
};

function verifyHtml(path, html) {
  if (!html) return;
  const ids = [...html.matchAll(/\bid=["']([^"']+)["']/g)].map((m) => m[1]);
  const duplicates = [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
  if (duplicates.length) fail.push(path + ": duplicate HTML ids: " + duplicates.join(", "));

  const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
    .map((m) => m[1]).filter((s) => s.trim());
  scripts.forEach((source, index) => {
    try { new vm.Script(source, { filename: path + " inline script " + (index + 1) }); }
    catch (error) { fail.push(path + ": JavaScript syntax error in inline script " + (index + 1) + ": " + error.message); }
  });

  if (/SUPABASE_SERVICE_ROLE_KEY|service_role|-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----|eyJ[a-zA-Z0-9_-]{30,}\.[a-zA-Z0-9_-]{10,}\./.test(html)) {
    fail.push(path + ": possible server secret or private token found in public HTML");
  }
  if (/href\s*=\s*["']\s*javascript:/i.test(html)) fail.push(path + ": javascript: URL found");
}

const owner = read("owner.html");
const customer = read("index.html");
verifyHtml("owner.html", owner);
verifyHtml("index.html", customer);

const ownerRequirements = [
  ["owner login", /authForm["']\)\.onsubmit/],
  ["add dish button", /\$\(["']add["']\)\.onclick/],
  ["save dish form", /\$\(["']form["']\)\.onsubmit/],
  ["availability toggle", /data-toggle/],
  ["delete dish", /data-delete/],
  ["category management", /addCategory/],
  ["logout", /\$\(["']logout["']\)\.onclick/],
  ["server session validation", /session_expired/],
  ["compressed phone image upload", /max=640[\s\S]*toDataURL\("image\/jpeg",\.58\)/],
  ["upload progress feedback", /جارٍ رفع الصورة الجديدة/],
  ["image replacement and removal controls", /removeImage[\s\S]*imageRemoved/],
  ["existing uploaded image library button", /id="openImageLibrary"/],
  ["existing uploaded image library modal", /id="imageLibraryModal"/],
  ["existing uploaded image library API", /api\("list-images"\)/],
  ["selecting a stored image fills the HTTPS image URL", /imageUrl"\)\.value=url/],
  ["login pending feedback", /جارٍ التحقق/],
  ["form pending feedback", /جارٍ الحفظ/],
  ["reduced motion support", /prefers-reduced-motion/],
];
for (const [name, pattern] of ownerRequirements) if (!pattern.test(owner)) fail.push("owner.html: missing " + name + " flow");

const customerRequirements = [
  ["shared menu load", /loadSharedMaraseemMenu/],
  ["shared menu REST loading", /rest\/v1\/maraseem_menu_data/],
  ["shared menu refresh", /setInterval\([\s\S]*?\},3000\)/],
  ["lightweight version polling", /select=updated_at&id=eq\.main/],
  ["full menu fetched only after version changes", /if\(!force&&version===maraseemLastUpdated\)return/],
  ["empty shared menu is respected", /if\(Array\.isArray\(data\.dishes\)\)/],
  ["shared menu uses only the saved owner image", /return \{\.\.\.d,img:safePhoto\(d\.img\)\}/],
  ["missing image is not replaced by a stock photo", /Never generate, rotate, or substitute a stock photo/],
  ["customer waits for the real menu before showing demo dishes", /grid\.innerHTML='<div class="empty" role="status">جارٍ تحميل منيو المطعم/],
  ["dish details use the same saved image URL", /function show\(d\)\{const photo=safePhoto\(d\.img\)/],
  ["selected photo is never replaced on load failure", /Never replace a restaurant owner.s selected\/uploaded image[\s\S]*تعذر تحميل الصورة المختارة/],
  ["lightweight customer image loading", /w=420&q=55/],
  ["safe HTML escaping", /function escHTML/],
  ["safe HTTPS image validation", /function safePhoto/],
  ["dish availability filter", /d\.available!==false/],
];
for (const [name, pattern] of customerRequirements) if (!pattern.test(customer)) fail.push("index.html: missing " + name + " flow");

if (fail.length) {
  console.error("MARASEEM VERIFICATION FAILED");
  for (const issue of fail) console.error("- " + issue);
  process.exit(1);
}
console.log("MARASEEM VERIFICATION PASSED");
console.log("- Both public pages exist and have unique element IDs.");
console.log("- All inline JavaScript parses successfully.");
console.log("- No obvious server secrets or private tokens appear in public HTML.");
console.log("- Owner and customer menu flows contain their required handlers.");
