// Extract the four visible fields from the documented portfolio HTML structure.
// This is a deliberately small, non-executing reader, not a browser or sanitizer.
import { username } from "./rules.mjs";
const entities={amp:"&",lt:"<",gt:">",quot:'"',apos:"'",nbsp:" ",middot:"·",ndash:"–",mdash:"—",rsquo:"’",lsquo:"‘",rdquo:"”",ldquo:"“",copy:"©",reg:"®"};
function text(value){
  return value.replace(/<br\s*\/?\s*>/gi," ").replace(/<[^>]*>/g,"")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]+);/gi,(full,key)=>{
      if(key[0]==="#"){
        const code=key[1].toLowerCase()==="x"?Number.parseInt(key.slice(2),16):Number(key.slice(1));
        if(!Number.isInteger(code)||code<1||code>0x10ffff||(code>=0xd800&&code<=0xdfff))throw Error("Invalid HTML character entity.");
        return String.fromCodePoint(code);
      }
      if(Object.hasOwn(entities,key))return entities[key];
      throw Error("Use the actual character instead of unsupported HTML entity "+full+".");
    }).replace(/\s+/g," ").trim();
}
function classList(attrs){
  const m=attrs.match(/(?:^|\s)class\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
  return (m?.[1]??m?.[2]??m?.[3]??"").split(/\s+/);
}
function elements(html,tag,cls){
  const pattern=new RegExp("<"+tag+"\\b((?:[^>\\x22\\x27]|\\x22[^\\x22]*\\x22|\\x27[^\\x27]*\\x27)*)>([\\s\\S]*?)<\\/"+tag+"\\s*>","gi");
  return [...html.matchAll(pattern)].filter(m=>!cls||classList(m[1]).includes(cls)).map(m=>m[2]);
}
function one(html,tag,cls,label){
  const matches=elements(html,tag,cls);
  if(matches.length!==1)throw Error("Keep one "+label+" in index.html (use the provided template).");
  return matches[0];
}
export function profileFromHtml(html,owner){
  if(username(owner)!==owner||typeof html!=="string")throw Error("Invalid profile HTML or username.");
  // Ignore comments and non-visible source in scripts, styles, head and templates.
  const visible=html.replace(/<!--[\s\S]*?-->/g,"")
    .replace(/<(head|script|style|template|svg)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,"");
  const name=text(one(visible,"h1",null,"name heading (<h1>)"));
  const role=text(one(visible,"p","role","role paragraph (class role)"));
  const about=one(visible,"section","about","About section (class about)");
  const paragraphs=elements(about,"p");
  if(!paragraphs.length)throw Error("Keep an About paragraph inside the About section.");
  const bio=paragraphs.map(text).filter(Boolean).join(" ");
  const list=one(visible,"ul","skills","skills list (class skills)");
  const skills=elements(list,"li").map(text);
  if(!skills.length)throw Error("Add at least one skill as a list item (<li>).");
  return {username:owner,name,role,bio,skills};
}
