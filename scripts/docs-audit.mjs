#!/usr/bin/env node
// Read-only static documentation inventory. No provider or database connections.
import { readFile, readdir, mkdir, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const out=path.join(root,"docs","generated");
const check=process.argv.includes("--check");
let generatedAt=new Date().toISOString();
if(process.argv.includes("--check") && existsSync(path.join(out,"repository-inventory.json"))){
 try{generatedAt=JSON.parse(await readFile(path.join(out,"repository-inventory.json"),"utf8")).generatedAt||generatedAt;}catch{}
}
const read=async p=>readFile(path.join(root,p),"utf8");
const walk=async(dir,accept=()=>true)=>{
 const abs=path.join(root,dir); if(!existsSync(abs)) return [];
 const result=[];
 for(const e of await readdir(abs,{withFileTypes:true})){
  if(["node_modules",".git","dist",".output","coverage"].includes(e.name)) continue;
  const p=path.posix.join(dir,e.name);
  if(e.isDirectory()) result.push(...await walk(p,accept));
  else if(e.isFile()&&accept(p)) result.push(p);
 }
 return result.sort();
};
const unique=a=>[...new Set(a)].sort();
const base=p=>path.basename(p).replace(/\.[^.]+$/,"");
let commit="unknown"; try{commit=execFileSync("git",["rev-parse","HEAD"],{cwd:root,encoding:"utf8"}).trim();}catch{}
const routes=await walk("src/routes",p=>/\.(tsx?|jsx?)$/.test(p)&&!p.endsWith("routeTree.gen.ts"));
const libs=await walk("src/lib",p=>/\.(tsx?|jsx?)$/.test(p));
const components=await walk("src/components",p=>/\.(tsx?|jsx?)$/.test(p));
const tests=await walk("src",p=>/\.(test|spec)\.[jt]sx?$/.test(p));
const migrations=unique([...(await walk("supabase/migrations",p=>/\.sql$/i.test(p))),...(await walk("drizzle/migrations",p=>/\.sql$/i.test(p)))]);
const scripts=await walk("scripts",p=>/\.(mjs|cjs|js|ts|sh)$/i.test(p));
const workflows=await walk(".github/workflows",p=>/\.ya?ml$/i.test(p));
const all=unique([...routes,...libs,...components,...tests,...migrations,...scripts,...workflows]);
const contents=new Map(await Promise.all(all.map(async p=>[p,await read(p)])));
const routeRows=routes.map(p=>{
 const raw=p.replace(/^src\/routes\//,"").replace(/\.(tsx?|jsx?)$/,"");
 const routeParts=raw.split("/").filter(part=>part&&!part.startsWith("_")&&part!=="index"&&part!=="route");
 const route=routeParts.length?"/"+routeParts.join("/").replace(/\$([A-Za-z0-9_]+)/g,":$1"):"/";
 const s=contents.get(p)||"";
 return {file:p,route,loader:/\b(loader|beforeLoad)\s*:/.test(s),serverFunction:/createServerFn|\.handler\s*\(/.test(s),form:/<form|useForm|handleSubmit/.test(s)};
});
const sql=migrations.map(p=>contents.get(p)||"").join("\n");
const extract=re=>unique([...sql.matchAll(re)].map(m=>m[1]));
const sqlObjects={
 tables:extract(/create\s+table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?["']?([a-zA-Z_][\w]*)/gi),
 functions:extract(/create\s+(?:or\s+replace\s+)?function\s+(?:public\.)?["']?([a-zA-Z_][\w]*)/gi),
 triggers:extract(/create\s+trigger\s+["']?([a-zA-Z_][\w]*)/gi),
 policies:extract(/create\s+policy\s+["']?([^"\s]+)["']?/gi),
 indexes:extract(/create\s+(?:unique\s+)?index\s+(?:if\s+not\s+exists\s+)?["']?([a-zA-Z_][\w]*)/gi),
 rlsEnabled:extract(/alter\s+table\s+(?:only\s+)?(?:public\.)?["']?([a-zA-Z_][\w]*)["']?\s+enable\s+row\s+level\s+security/gi),
 rlsForced:extract(/alter\s+table\s+(?:only\s+)?(?:public\.)?["']?([a-zA-Z_][\w]*)["']?\s+force\s+row\s+level\s+security/gi),
 grants:(sql.match(/\bgrant\b/gi)||[]).length, revokes:(sql.match(/\brevoke\b/gi)||[]).length,
 securityDefiner:extract(/create\s+(?:or\s+replace\s+)?function\s+(?:public\.)?["']?([a-zA-Z_][\w]*)[\s\S]{0,1800}?\bsecurity\s+definer\b/gi)
};
const moduleTestMap=libs.map(p=>{
 const stem=base(p).toLowerCase();
 const matches=tests.filter(t=>base(t).toLowerCase().includes(stem)||(contents.get(t)||"").toLowerCase().includes(stem));
 return {module:p,testFiles:matches,likelyTestReference:matches.length>0};
});
const symbols=[];
for(const p of [...routes,...libs,...components]){
 const s=contents.get(p)||"";
 for(const m of s.matchAll(/export\s+(?:async\s+)?(?:function|const|class)\s+([A-Za-z_$][\w$]*)/g)) symbols.push({file:p,name:m[1]});
}
const mdFiles=await walk("docs",p=>/\.md$/i.test(p));
const links=[];
for(const p of mdFiles){
 const s=await read(p);
 for(const m of s.matchAll(/\]\(([^)]+)\)/g)){
  const target=m[1].trim().split(/\s+/)[0];
  if(!target||/^(https?:|mailto:|#|data:)/i.test(target)) continue;
  const name=target.split("#")[0].split("?")[0]; if(!name) continue;
  const resolved=path.resolve(root,path.dirname(p),decodeURIComponent(name));
  links.push({from:p,target,exists:existsSync(resolved)||existsSync(resolved+".md")||existsSync(path.join(resolved,"README.md"))});
 }
}
const broken=links.filter(x=>!x.exists);
const pkg=JSON.parse(await read("package.json"));
const configs=[".env.example","package.json","tsconfig.json","vite.config.ts","vitest.config.ts","drizzle.config.ts","supabase/config.toml","wrangler.toml","netlify.toml","vercel.json"].filter(p=>existsSync(path.join(root,p)));
const inventory={
 schemaVersion:1,generatedAt,commit,repository:pkg.name,runtime:pkg.engines||{},
 stack:{framework:"TanStack Start",ui:"React",language:"TypeScript",build:"Vite",database:"Supabase / PostgreSQL",packageManager:"Bun lockfile"},
 counts:{routes:routes.length,libraries:libs.length,components:components.length,tests:tests.length,migrations:migrations.length,scripts:scripts.length,workflows:workflows.length,exportedSymbols:symbols.length,markdownFiles:mdFiles.length,localLinks:links.length,brokenLocalLinks:broken.length},
 routes:routeRows,libraries:libs,components,tests,moduleTestMap,exportedSymbols:symbols,
 migrations:migrations.map(p=>({file:p,history:p.startsWith("supabase/")?"supabase":"drizzle",timestamp:(p.match(/(\d{14})/)||[])[1]||null})),
 sqlObjects,packageScripts:Object.entries(pkg.scripts||{}).map(([name,command])=>({name,command})),
 workflows,configurationFiles:configs,brokenLinks:broken,
 limitations:["Static source scan only; no connection to Supabase, production, deployment providers, DNS, payment systems, or user data.","SQL extraction uses regular expressions, not a PostgreSQL parser; dynamic SQL and non-migration schema changes may be missed.","Module-to-test matches are heuristic and do not prove behavioral coverage.","RLS extraction is from migration text, not the live database catalog.","Deployment state, production migration state, runtime errors, secrets, and commercial metrics require separate authorized evidence."]
};
const lines=["# Generated code audit — TIMINIT","", "- Generated UTC: "+generatedAt,"- Commit: "+commit,"- Scope: static repository scan only; no external connections.","","## Summary","","| Metric | Count |","|---|---:|",...Object.entries(inventory.counts).map(([k,v])=>"| "+k+" | "+v+" |"),"","## Routes","","| Route | File | Loader | Server function | Form |","|---|---|---:|---:|---:|",...routeRows.map(r=>"| "+r.route+" | "+r.file+" | "+(r.loader?"yes":"—")+" | "+(r.serverFunction?"yes":"—")+" | "+(r.form?"yes":"—")+" |"),"","## Library modules and likely test references","","| Module | Test reference |","|---|---|",...moduleTestMap.map(m=>"| "+m.module+" | "+(m.testFiles.join(", ")||"No likely filename/content match; manual review required")+" |"),"","## SQL inventory","",...Object.entries(sqlObjects).map(([k,v])=>"### "+k+" ("+(Array.isArray(v)?v.length:v)+")\n\n"+(Array.isArray(v)?(v.length?v.map(x=>"- "+x).join("\n"):"- None extracted."):"Extracted statement count.")),"","## Migrations","","| History | File | Timestamp |","|---|---|---|",...inventory.migrations.map(m=>"| "+m.history+" | "+m.file+" | "+(m.timestamp||"unknown")+" |"),"","## Broken local documentation links","",broken.length?broken.map(x=>"- "+x.from+" → "+x.target).join("\n"):"No unresolved local links detected by the simple checker.","","## Limitations","",...inventory.limitations.map(x=>"- "+x),"","## Interpretation","","This is an inventory, not a quality or security certification. A route does not prove an end-to-end feature; extracted RLS statements do not prove policy correctness; a migration file does not prove it was applied."].join("\n")+"\n";
await mkdir(out,{recursive:true});
const outputs=[["repository-inventory.json",JSON.stringify(inventory,null,2)+"\n"],["platform-audit.md",lines]];
let stale=false;
for(const [name,content] of outputs){const file=path.join(out,name);if(check){if(!existsSync(file)||await readFile(file,"utf8")!==content){console.error("STALE: docs/generated/"+name);stale=true;}}else{await writeFile(file,content,"utf8");console.log("WROTE: docs/generated/"+name);}}
if(broken.length){console.warn("Unresolved local links: "+broken.length);for(const item of broken) console.warn(item.from+" -> "+item.target);}
if(check&&stale) process.exitCode=1; else console.log("Documentation audit "+(check?"check":"generation")+" complete.");
