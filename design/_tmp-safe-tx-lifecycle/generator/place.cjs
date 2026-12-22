// Places the Safe life cycle pages of canvas-layout.json the same way layout-canvas.cjs does (that script fails on main for an
// unrelated reason: two parts mounted by no prototype). Run from design/.
const fs=require("fs");
const layout=JSON.parse(fs.readFileSync("canvas-layout.json","utf8"));
const c=JSON.parse(fs.readFileSync("canvas/canvas.json","utf8"));
const LC=layout.pages.filter(p=>p.id.startsWith("safe-lifecycle"));
const noteId=id=>id.length<=40?id:`${id.slice(0,33)}-${require("crypto").createHash("sha256").update(id).digest("hex").slice(0,6)}`; // the canvas drops a note id over 40 characters
const slug=t=>t.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
for(const page of LC){
 for(const k of Object.keys(c.boards)) if(c.boards[k].page===page.id) delete c.boards[k];
 for(const k of Object.keys(c.notes)) if(c.notes[k].page===page.id) delete c.notes[k];
}
c.order=c.order.filter(f=>c.boards[f]); c.noteOrder=c.noteOrder.filter(n=>c.notes[n]);
// pages: Prototypes, then each prototype page, then Parts
const others=c.pages.filter(p=>!LC.some(q=>q.id===p.id));
const iParts=others.findIndex(p=>p.id==='parts');
c.pages=[...others.slice(0,iParts),...LC.map(({id,name})=>({id,name})),...others.slice(iParts)];
for(const page of LC){
 let y=0;
 for(const row of page.rows){let x=0;
  const hasNote=row.artboards.some(a=>a.note), hasLog=row.artboards.some(a=>a.changelog);
  for(const {file,title,note,changelog} of row.artboards){
   c.boards[file]={expand:"fill",h:900,is_interactive:true,page:page.id,title,w:1440,x,y:y+300};c.order.push(file);
   const base=file.replace(/\.dc\.html$/,"");
   if(note){const id=noteId(`${page.id}-note-${base}`);c.notes[id]={page:page.id,text:note,w:1440,x,y:y+1240};c.noteOrder.push(id);}
   if(changelog){const id=noteId(`${page.id}-changelog-${base}`);c.notes[id]={fill:"blue",page:page.id,text:changelog,w:1440,x,y:y+1240+(hasNote?420:0)};c.noteOrder.push(id);}
   x+=1520;}
  const id=noteId(`${page.id}-${slug(row.title)}`); c.notes[id]={kind:"title1",maxW:Math.min(Math.max(x-80,1440),8000),page:page.id,text:row.title,w:240,x:0,y}; c.noteOrder.push(id);
  y+=300+900+200+(hasNote?420:0)+(hasLog?260:0);}
 c.notes[`${page.id}-how-to`]={page:page.id,text:page.note,w:440,x:-560,y:300}; c.noteOrder.push(`${page.id}-how-to`);
}
fs.writeFileSync("canvas/canvas.json",JSON.stringify(c,null,2)+"\n");
console.log("placed", c.pages.map(p=>p.name).join(" | "));
