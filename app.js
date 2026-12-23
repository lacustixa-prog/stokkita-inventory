
// Isi dua nilai ini dari Supabase Project Settings > API.
const SUPABASE_URL = "MASUKKAN_SUPABASE_URL_MILIKMU";
const SUPABASE_ANON_KEY = "MASUKKAN_SUPABASE_PUBLISHABLE_KEY_MILIKMU";

const $ = (id) => document.getElementById(id);
const authView = $("authView"), appView = $("appView");
let supabaseClient = null, currentUser = null, products = [], movements = [], scanner = null, scannerControls = null;

const money = n => new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(Number(n||0));
const dateFmt = v => new Date(v).toLocaleString("id-ID",{dateStyle:"medium",timeStyle:"short"});
const escapeHtml = s => String(s ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function toast(msg){const el=$("toast");el.textContent=msg;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2800)}
function configured(){return !SUPABASE_URL.includes("YOUR-PROJECT") && !SUPABASE_ANON_KEY.includes("YOUR_SUPABASE")}
function showAuth(msg=""){authView.classList.remove("hidden");appView.classList.add("hidden");$("authMessage").textContent=msg}
function showApp(){authView.classList.add("hidden");appView.classList.remove("hidden");$("adminEmail").textContent=currentUser?.email||""}
function setConnection(ok){$("connectionLabel").textContent=ok?"Cloud tersambung":"Cloud terputus";document.querySelector(".cloud-dot").style.background=ok?"#43d49b":"#f0a35a"}

async function authAction(kind){
  const email=$("email").value.trim(), password=$("password").value;
  if(!email||password.length<8){$("authMessage").textContent="Masukkan email dan password minimal 8 karakter.";return}
  $("authMessage").textContent="Memproses...";
  const result=kind==="signup"?await supabaseClient.auth.signUp({email,password}):await supabaseClient.auth.signInWithPassword({email,password});
  if(result.error){$("authMessage").textContent=result.error.message;return}
  if(kind==="signup"&&!result.data.session){$("authMessage").textContent="Akun dibuat. Periksa email untuk konfirmasi, lalu masuk.";return}
  currentUser=result.data.user;await bootApp();
}

async function bootApp(){
  showApp();$("todayLabel").textContent=new Date().toLocaleDateString("id-ID",{dateStyle:"full"});
  await loadAll();
}

async function loadAll(){
  if(!currentUser)return;
  const [p,m]=await Promise.all([
    supabaseClient.from("products").select("*").order("created_at",{ascending:false}),
    supabaseClient.from("stock_movements").select("*, products(name,sku)").order("created_at",{ascending:false}).limit(500)
  ]);
  if(p.error||m.error){setConnection(false);toast("Gagal memuat data: "+(p.error?.message||m.error?.message));return}
  products=p.data||[];movements=m.data||[];setConnection(true);renderAll();
}

function renderAll(){renderDashboard();renderProducts();renderMovementSelect();renderHistory()}
function status(p){return Number(p.stock)<=0?"out":Number(p.stock)<=Number(p.min_stock)?"low":"ok"}
function statusText(p){return status(p)==="out"?"Habis":status(p)==="low"?"Menipis":"Aman"}

function renderDashboard(){
  $("totalProducts").textContent=products.length;
  $("totalUnits").textContent=products.reduce((a,p)=>a+Number(p.stock||0),0).toLocaleString("id-ID");
  $("lowStock").textContent=products.filter(p=>status(p)==="low").length;
  $("outStock").textContent=products.filter(p=>status(p)==="out").length;
  const low=products.filter(p=>status(p)!=="ok");
  $("lowStockRows").innerHTML=low.length?low.map(p=>`<tr><td><b>${escapeHtml(p.name)}</b></td><td>${escapeHtml(p.sku)}</td><td>${p.stock} ${escapeHtml(p.unit)}</td><td>${p.min_stock}</td><td><span class="pill ${status(p)}">${statusText(p)}</span></td></tr>`).join(""):`<tr><td colspan="5" class="empty">Semua stok berada di atas batas minimum.</td></tr>`;
  $("recentActivity").innerHTML=movements.slice(0,5).map(m=>`<div class="activity"><div class="activity-icon ${m.kind==="out"?"out":""}">${m.kind==="in"?"＋":"−"}</div><div><b>${escapeHtml(m.products?.name||"Produk dihapus")}</b><small>${dateFmt(m.created_at)} · ${escapeHtml(m.note||"Tanpa catatan")}</small></div><strong>${m.kind==="in"?"+":"−"}${m.quantity}</strong></div>`).join("")||`<p class="empty">Belum ada transaksi.</p>`;
}

function renderProducts(){
  const q=($("productSearch")?.value||"").toLowerCase();
  const list=products.filter(p=>[p.name,p.sku,p.barcode,p.category].join(" ").toLowerCase().includes(q));
  $("productRows").innerHTML=list.map(p=>`<tr><td><b>${escapeHtml(p.name)}</b><br><span class="muted">${escapeHtml(p.category||"Tanpa kategori")}</span></td><td>${escapeHtml(p.sku)}</td><td>${escapeHtml(p.barcode||"—")}</td><td><b>${p.stock}</b> ${escapeHtml(p.unit)}</td><td>${p.min_stock}</td><td>${money(p.selling_price)}</td><td><button class="action-btn" data-edit="${p.id}">Edit</button><button class="action-btn" data-label="${p.id}">Label</button><button class="action-btn danger" data-delete="${p.id}">Hapus</button></td></tr>`).join("")||`<tr><td colspan="7" class="empty">Produk tidak ditemukan.</td></tr>`;
}

function renderMovementSelect(){
  const old=$("movementProduct").value;
  $("movementProduct").innerHTML='<option value="">Pilih produk</option>'+products.map(p=>`<option value="${p.id}">${escapeHtml(p.name)} — ${escapeHtml(p.sku)} (stok: ${p.stock})</option>`).join("");
  if(products.some(p=>p.id===old))$("movementProduct").value=old;
}

function renderHistory(){
  const q=($("historySearch")?.value||"").toLowerCase();
  const list=movements.filter(m=>[m.products?.name,m.products?.sku,m.note,m.kind].join(" ").toLowerCase().includes(q));
  $("historyRows").innerHTML=list.map(m=>`<tr><td>${dateFmt(m.created_at)}</td><td>${escapeHtml(m.products?.name||"Produk dihapus")}</td><td>${escapeHtml(m.products?.sku||"—")}</td><td><span class="pill ${m.kind==="in"?"ok":"out"}">${m.kind==="in"?"Stok masuk":"Stok keluar"}</span></td><td><b>${m.quantity}</b></td><td>${escapeHtml(m.note||"—")}</td></tr>`).join("")||`<tr><td colspan="6" class="empty">Belum ada transaksi.</td></tr>`;
}

function goto(page){
  document.querySelectorAll(".page").forEach(x=>x.classList.add("hidden"));
  $(page+"Page").classList.remove("hidden");
  document.querySelectorAll(".nav-item").forEach(x=>x.classList.toggle("active",x.dataset.page===page));
  $("pageTitle").textContent=({dashboard:"Dashboard",products:"Data Produk",movement:"Stok Masuk/Keluar",history:"Riwayat Stok"})[page];
  if(page==="movement")renderMovementSelect();
}

function openProduct(p=null){
  $("productForm").reset();$("editProductId").value=p?.id||"";
  $("dialogTitle").textContent=p?"Edit produk":"Tambah produk";
  $("pName").value=p?.name||"";$("pSku").value=p?.sku||"";$("pBarcode").value=p?.barcode||"";
  $("pCategory").value=p?.category||"";$("pUnit").value=p?.unit||"pcs";$("pStock").value=p?.stock??0;
  $("pMin").value=p?.min_stock??5;$("pCost").value=p?.cost_price??0;$("pPrice").value=p?.selling_price??0;
  $("pStock").disabled=!!p;$("printBarcode").disabled=!p?.barcode;$("productMessage").textContent="";
  $("productDialog").showModal();
  if(p?.barcode&&window.JsBarcode)JsBarcode("#barcodePreview",p.barcode,{format:"CODE128",width:1.5,height:42,displayValue:true});
  else $("barcodePreview").innerHTML="";
}

async function saveProduct(e){
  e.preventDefault();const id=$("editProductId").value,name=$("pName").value.trim();
  if(!name)return;
  const sku=$("pSku").value.trim()||("SKU-"+Date.now().toString().slice(-8));
  const barcode=$("pBarcode").value.trim()||sku;
  const payload={name,sku,barcode,category:$("pCategory").value.trim(),unit:$("pUnit").value.trim()||"pcs",min_stock:Number($("pMin").value||0),cost_price:Number($("pCost").value||0),selling_price:Number($("pPrice").value||0)};
  if(!id)payload.stock=Number($("pStock").value||0);
  $("productMessage").textContent="Menyimpan...";
  let result;
  if(id)result=await supabaseClient.from("products").update(payload).eq("id",id).select().single();
  else result=await supabaseClient.from("products").insert({...payload,user_id:currentUser.id}).select().single();
  if(result.error){$("productMessage").textContent=result.error.message;return}
  if(!id&&payload.stock>0){
    const mv=await supabaseClient.from("stock_movements").insert({user_id:currentUser.id,product_id:result.data.id,kind:"in",quantity:payload.stock,note:"Stok awal"});
    if(mv.error){toast("Produk tersimpan, tetapi transaksi stok awal gagal: "+mv.error.message)}
  }
  $("productDialog").close();await loadAll();toast("Produk berhasil disimpan.");
}

async function saveMovement(e){
  e.preventDefault();const productId=$("movementProduct").value,qty=Number($("movementQty").value),kind=document.querySelector('input[name="kind"]:checked').value;
  const p=products.find(x=>x.id===productId);if(!p||!Number.isInteger(qty)||qty<=0)return;
  if(kind==="out"&&qty>Number(p.stock)){ $("movementMessage").textContent="Stok tidak mencukupi. Stok tersedia: "+p.stock;return}
  $("movementMessage").textContent="Menyimpan...";
  const {data,error}=await supabaseClient.rpc("record_stock_movement",{p_product_id:productId,p_kind:kind,p_quantity:qty,p_note:$("movementNote").value.trim()||null});
  if(error){$("movementMessage").textContent="Gagal: "+error.message;return}
  $("movementForm").reset();$("movementMessage").textContent="";await loadAll();toast("Transaksi stok berhasil dicatat.");
}

function csvDownload(name,rows){
  const csv=rows.map(row=>row.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\n");
  const blob=new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);
}

function exportProducts(){csvDownload("stok-kita-produk.csv",[["Nama","SKU","Barcode","Kategori","Stok","Satuan","Stok Minimum","Harga Modal","Harga Jual"],...products.map(p=>[p.name,p.sku,p.barcode,p.category,p.stock,p.unit,p.min_stock,p.cost_price,p.selling_price])])}
function exportHistory(){csvDownload("stok-kita-riwayat.csv",[["Tanggal","Produk","SKU","Jenis","Jumlah","Catatan"],...movements.map(m=>[dateFmt(m.created_at),m.products?.name,m.products?.sku,m.kind,m.quantity,m.note])])}

function printLabel(p){
  if(!p)return;const win=window.open("","_blank","width=420,height=300");if(!win){toast("Izinkan pop-up untuk mencetak label.");return}
  win.document.write(`<html><head><title>Label ${escapeHtml(p.sku)}</title><style>body{font-family:Arial;text-align:center;padding:25px}.name{font-size:15px;font-weight:bold;margin-bottom:8px}.sku{font-size:11px;margin-top:4px}svg{max-width:100%;height:75px}</style></head><body><div class="name">${escapeHtml(p.name)}</div><svg id="b"></svg><div class="sku">${escapeHtml(p.sku)}</div><script src="https://cdn.jsdelivr.net/npm/jsbarcode@3.11.6/dist/JsBarcode.all.min.js"><\/script><script>JsBarcode("#b",${JSON.stringify(p.barcode||p.sku)},{format:"CODE128",displayValue:true,width:2,height:55});window.onload=()=>window.print();<\/script></body></html>`);
  win.document.close();
}

async function deleteProduct(id){
  const p=products.find(x=>x.id===id);if(!p||!confirm(`Hapus produk "${p.name}"? Riwayat transaksi tetap disimpan.`))return;
  const {error}=await supabaseClient.from("products").delete().eq("id",id);
  if(error){toast("Gagal menghapus: "+error.message);return}await loadAll();toast("Produk dihapus.");
}

async function startScanner(){
  if(!window.ZXingBrowser){$("scanMessage").textContent="Library scanner tidak termuat. Gunakan input produk manual.";return}
  try{
    scanner=new ZXingBrowser.BrowserMultiFormatReader();
    $("scannerPlaceholder").style.display="none";$("scannerVideo").style.display="block";
    scannerControls=await scanner.decodeFromVideoDevice(undefined,"scannerVideo",(result,err)=>{
      if(result){const code=result.getText(),p=products.find(x=>x.barcode===code||x.sku===code);
        if(p){$("movementProduct").value=p.id;$("scanMessage").textContent="Produk ditemukan: "+p.name;stopScanner()}
        else $("scanMessage").textContent="Barcode "+code+" belum terdaftar.";
      }
    });
    $("startScan").disabled=true;$("stopScan").disabled=false;
  }catch(e){$("scanMessage").textContent="Tidak dapat membuka kamera: "+e.message;$("scannerPlaceholder").style.display="grid";$("scannerVideo").style.display="none"}
}

function stopScanner(){if(scannerControls){scannerControls.stop();scannerControls=null}$("scannerVideo").style.display="none";$("scannerPlaceholder").style.display="grid";$("startScan").disabled=false;$("stopScan").disabled=true}

function wire(){
  $("loginBtn").onclick=()=>authAction("login");$("signupBtn").onclick=()=>authAction("signup");
  $("logoutBtn").onclick=async()=>{stopScanner();await supabaseClient.auth.signOut();currentUser=null;showAuth("Kamu telah keluar.")};
  document.querySelectorAll(".nav-item").forEach(b=>b.onclick=()=>goto(b.dataset.page));
  document.querySelectorAll("[data-goto]").forEach(b=>b.onclick=()=>goto(b.dataset.goto));
  $("addProductTop").onclick=$("addProductBtn").onclick=()=>openProduct();
  $("closeDialog").onclick=$("cancelProduct").onclick=()=>$("productDialog").close();
  $("productForm").onsubmit=saveProduct;$("movementForm").onsubmit=saveMovement;
  $("productSearch").oninput=renderProducts;$("historySearch").oninput=renderHistory;
  $("exportBtn").onclick=exportProducts;$("historyExport").onclick=exportHistory;
  $("startScan").onclick=startScanner;$("stopScan").onclick=stopScanner;
  $("productRows").onclick=e=>{const edit=e.target.dataset.edit,label=e.target.dataset.label,del=e.target.dataset.delete;if(edit)openProduct(products.find(p=>p.id===edit));if(label)printLabel(products.find(p=>p.id===label));if(del)deleteProduct(del)};
  $("printBarcode").onclick=()=>{const p=products.find(x=>x.id===$("editProductId").value);printLabel(p)};
}

async function init(){
  if(!configured()){showAuth("Aplikasi belum dikonfigurasi. Isi SUPABASE_URL dan SUPABASE_ANON_KEY pada app.js sesuai panduan README.");$("loginBtn").disabled=true;$("signupBtn").disabled=true;return}
  supabaseClient=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
  wire();
  const {data}=await supabaseClient.auth.getSession();
  if(data.session){currentUser=data.session.user;await bootApp()}else showAuth();
  supabaseClient.auth.onAuthStateChange(async(_event,session)=>{if(session&&!currentUser){currentUser=session.user;await bootApp()}});
}

document.addEventListener("DOMContentLoaded",init);
