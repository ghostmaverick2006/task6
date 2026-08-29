const KEY = "noteflow_v1";
const THEME_KEY = "noteflow_theme";

const $ = id => document.getElementById(id);
const els = {
  grid:$("notesGrid"), empty:$("emptyState"), modal:$("modal"), form:$("noteForm"),
  id:$("noteId"), title:$("noteTitle"), content:$("noteContent"), tag:$("noteTag"),
  favorite:$("noteFavorite"), modalTitle:$("modalTitle"), search:$("searchInput"),
  sort:$("sortSelect"), viewTitle:$("viewTitle"), viewSubtitle:$("viewSubtitle"),
  tagList:$("tagList"), toast:$("toast"), sidebar:$("sidebar")
};

let notes = load();
let view = "all";
let selectedTag = "";

function load(){
  try { return JSON.parse(localStorage.getItem(KEY)) || []; }
  catch { return []; }
}
function persist(){ localStorage.setItem(KEY, JSON.stringify(notes)); }
function uid(){ return crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36)+Math.random().toString(36).slice(2); }
function esc(text){
  const d=document.createElement("div"); d.textContent=text; return d.innerHTML;
}
function dateText(iso){
  return new Intl.DateTimeFormat("en-IN",{dateStyle:"medium",timeStyle:"short"}).format(new Date(iso));
}
function showToast(message){
  els.toast.textContent=message; els.toast.classList.add("show");
  clearTimeout(showToast.timer); showToast.timer=setTimeout(()=>els.toast.classList.remove("show"),1800);
}
function openModal(note=null){
  els.form.reset();
  els.id.value=note?.id || "";
  els.title.value=note?.title || "";
  els.content.value=note?.content || "";
  els.tag.value=note?.tag || "";
  els.favorite.checked=!!note?.favorite;
  els.modalTitle.textContent=note ? "Edit Note" : "New Note";
  els.modal.classList.remove("hidden");
  setTimeout(()=>els.title.focus(),0);
}
function closeModal(){ els.modal.classList.add("hidden"); }

function filteredNotes(){
  const q=els.search.value.trim().toLowerCase();
  let result=notes.filter(n=>{
    if(view==="favorites" && !n.favorite) return false;
    if(view==="archived" && !n.archived) return false;
    if(view==="all" && n.archived) return false;
    if(selectedTag && n.tag.toLowerCase()!==selectedTag.toLowerCase()) return false;
    if(q && !(`${n.title} ${n.content} ${n.tag}`).toLowerCase().includes(q)) return false;
    return true;
  });
  result.sort((a,b)=>{
    if(els.sort.value==="az") return a.title.localeCompare(b.title);
    if(els.sort.value==="za") return b.title.localeCompare(a.title);
    const key=els.sort.value==="created" ? "createdAt" : "updatedAt";
    return new Date(b[key])-new Date(a[key]);
  });
  return result;
}

function render(){
  const visible=filteredNotes();
  els.grid.innerHTML="";
  visible.forEach(n=>{
    const card=document.createElement("article");
    card.className="note-card";
    card.innerHTML=`
      <div class="note-top">
        <h3>${esc(n.title)}</h3>
        <button class="star" data-action="favorite" data-id="${n.id}" aria-label="Toggle favorite">${n.favorite?"⭐":"☆"}</button>
      </div>
      <p class="note-content">${esc(n.content)}</p>
      <div class="note-meta">
        <span class="tag">${esc(n.tag || "General")}</span>
        <span>${dateText(n.updatedAt)}</span>
      </div>
      <div class="note-actions">
        <button data-action="edit" data-id="${n.id}">Edit</button>
        <button data-action="archive" data-id="${n.id}">${n.archived?"Unarchive":"Archive"}</button>
        <button class="delete" data-action="delete" data-id="${n.id}">Delete</button>
      </div>`;
    els.grid.appendChild(card);
  });
  els.empty.classList.toggle("hidden", visible.length!==0);
  updateStats();
  renderTags();
}

function updateStats(){
  const active=notes.filter(n=>!n.archived);
  $("allCount").textContent=active.length;
  $("favoriteCount").textContent=notes.filter(n=>n.favorite && !n.archived).length;
  $("archiveCount").textContent=notes.filter(n=>n.archived).length;
  $("statTotal").textContent=active.length;
  $("statFavorites").textContent=notes.filter(n=>n.favorite).length;
  $("statArchived").textContent=notes.filter(n=>n.archived).length;
}

function renderTags(){
  const tags=[...new Set(notes.filter(n=>n.tag).map(n=>n.tag.trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
  els.tagList.innerHTML=tags.map(t=>`<button class="tag-filter ${selectedTag===t?"active":""}" data-tag="${esc(t)}">${esc(t)}</button>`).join("");
}

function setView(next){
  view=next; selectedTag="";
  document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.view===view));
  const titles={all:["All Notes","Your ideas, tasks and memories in one place."],favorites:["Favorites","Notes you marked as important."],archived:["Archived","Keep old notes without deleting them."]};
  els.viewTitle.textContent=titles[view][0]; els.viewSubtitle.textContent=titles[view][1];
  render();
}

els.form.addEventListener("submit",e=>{
  e.preventDefault();
  const title=els.title.value.trim(), content=els.content.value.trim(), tag=els.tag.value.trim();
  if(!title || !content) return;
  const now=new Date().toISOString();
  if(els.id.value){
    const n=notes.find(x=>x.id===els.id.value);
    if(n){n.title=title;n.content=content;n.tag=tag;n.favorite=els.favorite.checked;n.updatedAt=now;}
    showToast("Note updated");
  }else{
    notes.push({id:uid(),title,content,tag,favorite:els.favorite.checked,archived:false,createdAt:now,updatedAt:now});
    showToast("Note saved");
  }
  persist(); closeModal(); render();
});

els.grid.addEventListener("click",e=>{
  const btn=e.target.closest("button"); if(!btn) return;
  const id=btn.dataset.id, action=btn.dataset.action, n=notes.find(x=>x.id===id);
  if(!n) return;
  if(action==="edit") openModal(n);
  if(action==="favorite"){n.favorite=!n.favorite;n.updatedAt=new Date().toISOString();persist();render();}
  if(action==="archive"){n.archived=!n.archived;n.updatedAt=new Date().toISOString();persist();render();showToast(n.archived?"Note archived":"Note unarchived");}
  if(action==="delete" && confirm(`Delete "${n.title}"?`)){notes=notes.filter(x=>x.id!==id);persist();render();showToast("Note deleted");}
});

els.tagList.addEventListener("click",e=>{
  const btn=e.target.closest("[data-tag]"); if(!btn) return;
  selectedTag=selectedTag===btn.dataset.tag ? "" : btn.dataset.tag;
  render();
});

document.querySelectorAll(".nav-item").forEach(b=>b.addEventListener("click",()=>setView(b.dataset.view)));
$("newNoteBtn").addEventListener("click",()=>openModal());
$("emptyNewBtn").addEventListener("click",()=>openModal());
$("closeModal").addEventListener("click",closeModal);
$("cancelBtn").addEventListener("click",closeModal);
els.modal.addEventListener("click",e=>{if(e.target===els.modal)closeModal();});
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeModal();});
els.search.addEventListener("input",render);
els.sort.addEventListener("change",render);

$("themeBtn").addEventListener("click",()=>{
  document.body.classList.toggle("dark");
  localStorage.setItem(THEME_KEY,document.body.classList.contains("dark")?"dark":"light");
});
$("menuBtn").addEventListener("click",()=>els.sidebar.classList.toggle("open"));
$("clearBtn").addEventListener("click",()=>{
  if(!notes.length) return showToast("No notes to clear");
  if(confirm("Delete all notes permanently?")){notes=[];persist();render();showToast("All notes deleted");}
});

if(localStorage.getItem(THEME_KEY)==="dark") document.body.classList.add("dark");
render();
