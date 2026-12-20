(() => {
  const $ = (id) => document.getElementById(id);
  const cfg = window.MEVA_MIX_CONFIG || {};
  const configured = cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY &&
    !cfg.SUPABASE_URL.includes("YOUR-PROJECT") && !cfg.SUPABASE_ANON_KEY.includes("YOUR_");
  let db = null, products = [], currentUser = null;
  const bucketImages = "product-images";
  const bucketModels = "product-models";

  const money = n => new Intl.NumberFormat("uz-UZ").format(Number(n || 0)) + " so‘m";
  const categoryName = c => ({mevalar:"Mevalar",shirinliklar:"Şirinliklar",ichimliklar:"Içimliklar",boshqa:"Boshqa"}[c] || c || "—");
  const statusName = s => ({available:"Mavjud",sold_out:"Tugagan",unavailable:"Mavjud emas"}[s] || "Mavjud");
  const escapeHtml = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function toast(msg){const el=$("toast");el.textContent=msg;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2600);}
  function showMessage(el,msg,isError=true){el.textContent=msg;el.style.color=isError?"#b64b42":"#39864b";}
  function setConnected(ok,msg){$("connectionText").textContent=msg;$("connectionText").parentElement.classList.toggle("online",ok);}

  if (configured && window.supabase) db = window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY);
  else {
    $("loginMessage").textContent = "Avval config.js fayliga Supabase URL va anon key kiriting.";
    setConnected(false,"Supabase sozlanmagan");
  }

  $("loginForm").addEventListener("submit", async e => {
    e.preventDefault();
    if(!db){showMessage($("loginMessage"),"config.js faylini sozlang.");return;}
    showMessage($("loginMessage"),"Tekshirilmoqda...",false);
    const {data,error}=await db.auth.signInWithPassword({email:$("email").value.trim(),password:$("password").value});
    if(error){showMessage($("loginMessage"),"Kirish amalga oshmadi: "+error.message);return;}
    currentUser=data.user; await enterApp();
  });
  $("logoutBtn").addEventListener("click",async()=>{if(db)await db.auth.signOut();location.reload();});
  async function enterApp(){
    $("loginView").classList.add("hidden");$("appView").classList.remove("hidden");
    $("adminEmail").textContent=currentUser?.email||"Admin";
    setConnected(true,"Ulandi");
    await loadProducts();
  }
  async function loadProducts(){
    if(!db)return;
    const {data,error}=await db.from("products").select("*").order("created_at",{ascending:false});
    if(error){setConnected(false,"Baza xatosi");$("productsTable").innerHTML=`<tr><td colspan="5" class="empty">Mahsulotlar olinmadi: ${escapeHtml(error.message)}. README faylidagi SQL va RLS sozlamalarini tekshiring.</td></tr>`;return;}
    products=data||[];render();
  }
  function render(){
    $("totalCount").textContent=products.length;
    $("availableCount").textContent=products.filter(p=>(p.status||"available")==="available").length;
    $("newCount").textContent=products.filter(p=>p.is_new).length;
    $("soldCount").textContent=products.filter(p=>p.status==="sold_out").length;
    $("recentProducts").innerHTML=products.slice(0,5).map(p=>`<div class="recent-row"><img class="thumb" src="${escapeHtml(p.image_url||"")}" onerror="this.style.visibility='hidden'"><div><strong>${escapeHtml(p.name)}</strong><small>${categoryName(p.category)} · ${escapeHtml(p.unit||"kg")}</small></div><span class="recent-price">${money(p.price)}</span></div>`).join("")||'<div class="empty">Hozircha mahsulot yo‘q.</div>';
    const q=$("searchInput").value.toLowerCase(),cat=$("categoryFilter").value,st=$("statusFilter").value;
    const filtered=products.filter(p=>(p.name||"").toLowerCase().includes(q)&&(!cat||p.category===cat)&&(!st||(p.status||"available")===st));
    $("productCountLabel").textContent=filtered.length+" ta mahsulot";
    $("productsTable").innerHTML=filtered.map(p=>`<tr>
      <td><div class="product-cell"><img class="thumb" src="${escapeHtml(p.image_url||"")}" onerror="this.style.visibility='hidden'"><div><strong>${escapeHtml(p.name)}</strong><small>${p.is_new?"✦ Yangi · ":""}${escapeHtml(p.unit||"kg")}</small></div></div></td>
      <td>${categoryName(p.category)}</td><td><b>${money(p.price)}</b></td>
      <td><span class="pill ${escapeHtml(p.status||"available")}">${statusName(p.status||"available")}</span></td>
      <td><div class="actions"><button class="mini-btn" data-edit="${escapeHtml(p.id)}">Tahrirlash</button><button class="mini-btn delete" data-delete="${escapeHtml(p.id)}">O‘chirish</button></div></td>
    </tr>`).join("")||'<tr><td colspan="5" class="empty">Mahsulot topilmadi.</td></tr>';
  }
  function switchPage(page){
    $("dashboardPage").classList.toggle("hidden",page!=="dashboard");
    $("productsPage").classList.toggle("hidden",page!=="products");
    $("pageTitle").textContent=page==="dashboard"?"Boshqaruv":"Mahsulotlar";
    document.querySelectorAll(".nav-item[data-page]").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
  }
  document.querySelectorAll("[data-page]").forEach(b=>b.addEventListener("click",()=>switchPage(b.dataset.page)));
  document.querySelectorAll("[data-goto]").forEach(b=>b.addEventListener("click",()=>switchPage(b.dataset.goto)));
  ["searchInput","categoryFilter","statusFilter"].forEach(id=>$(id).addEventListener("input",render));
  $("topAddBtn").addEventListener("click",openNew);
  $("addProductBtn").addEventListener("click",openNew);
  function openModal(){$("productModal").classList.remove("hidden");}
  function closeModal(){$("productModal").classList.add("hidden");$("productForm").reset();$("productId").value="";$("formMessage").textContent="";}
  document.querySelectorAll('[data-close="modal"]').forEach(b=>b.addEventListener("click",closeModal));
  function openNew(){$("productForm").reset();$("productId").value="";$("modalTitle").textContent="Yangi mahsulot";$("formMessage").textContent="";openModal();}
  function openEdit(p){
    $("productForm").reset();$("productId").value=p.id;$("modalTitle").textContent="Mahsulotni tahrirlash";
    $("productName").value=p.name||"";$("productPrice").value=p.price??"";
    $("productUnit").value=p.unit||"kg";$("productCategory").value=p.category||"mevalar";
    $("productStatus").value=p.status||"available";$("productDescription").value=p.description||"";
    $("productIsNew").checked=!!p.is_new;openModal();
  }
  $("productsTable").addEventListener("click",async e=>{
    const edit=e.target.closest("[data-edit]"),del=e.target.closest("[data-delete]");
    if(edit){const p=products.find(x=>String(x.id)===edit.dataset.edit);if(p)openEdit(p);}
    if(del){const p=products.find(x=>String(x.id)===del.dataset.delete);if(!p)return;
      if(!confirm(`“${p.name}” mahsuloti o‘chirilsinmi?`))return;
      const {error}=await db.from("products").delete().eq("id",p.id);
      if(error){toast("O‘chirish xatosi: "+error.message);return;}
      toast("Mahsulot o‘chirildi");await loadProducts();
    }
  });
  async function uploadFile(file,bucket){
    if(!file)return null;
    const safe=file.name.toLowerCase().replace(/[^a-z0-9._-]/g,"-");
    const path=`${Date.now()}-${Math.random().toString(36).slice(2,8)}-${safe}`;
    const {data,error}=await db.storage.from(bucket).upload(path,file,{upsert:false,cacheControl:"3600"});
    if(error)throw error;
    const {data:publicData}=db.storage.from(bucket).getPublicUrl(data.path);
    return publicData.publicUrl;
  }
  $("productForm").addEventListener("submit",async e=>{
    e.preventDefault();if(!db)return;
    const btn=$("saveProductBtn");btn.disabled=true;btn.textContent="Saqlanmoqda...";
    try{
      const id=$("productId").value;
      const old=products.find(p=>String(p.id)===String(id));
      const imageFile=$("productImage").files[0],modelFile=$("productModel").files[0];
      let image_url=old?.image_url||null,model_url=old?.model_url||null;
      if(imageFile)image_url=await uploadFile(imageFile,bucketImages);
      if(modelFile)model_url=await uploadFile(modelFile,bucketModels);
      const payload={
        name:$("productName").value.trim(),
        price:Number($("productPrice").value),
        unit:$("productUnit").value,
        category:$("productCategory").value,
        status:$("productStatus").value,
        description:$("productDescription").value.trim(),
        is_new:$("productIsNew").checked,
        image_url,model_url
      };
      if(!payload.name)throw new Error("Mahsulot nomini kiriting.");
      const result=id
        ? await db.from("products").update(payload).eq("id",id)
        : await db.from("products").insert(payload);
      if(result.error)throw result.error;
      closeModal();toast(id?"Mahsulot yangilandi":"Mahsulot qo‘shildi");await loadProducts();
    }catch(err){showMessage($("formMessage"),err.message||"Noma’lum xatolik");}
    finally{btn.disabled=false;btn.innerHTML='Saqlash <span>→</span>';}
  });
  if(db){
    db.auth.getSession().then(({data})=>{if(data.session){currentUser=data.session.user;enterApp();}});
    db.auth.onAuthStateChange((_event,session)=>{if(!session){$("appView").classList.add("hidden");$("loginView").classList.remove("hidden");}});
  }
})();