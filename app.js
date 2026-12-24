(() => {
"use strict";
const $ = id => document.getElementById(id);
const state = {clientId:localStorage.getItem("twitch_client_id")||"", token:null, username:null, ws:null, channel:null, reconnect:false};
const redirectUri = location.origin + location.pathname;
$("redirectText").textContent = "Register this exact Redirect URL in your Twitch Developer Console: " + redirectUri;
$("clientId").value = state.clientId;
function setStatus(text, online=false){$("status").textContent=text;$("dot").classList.toggle("on",online);$("chatState").textContent=online?"● CONNECTED":"● OFFLINE";$("chatState").style.color=online?"#45c486":"#9299a8";}
function note(text, cls=""){const el=$("setupMessage");el.className="status "+cls;el.textContent=text;}
function controls(connected){$("join").disabled=!connected;$("connect").classList.toggle("hidden",connected);$("disconnect").classList.toggle("hidden",!connected);$("message").disabled=!connected||!state.channel;$("send").disabled=!connected||!state.channel;$("message").placeholder=connected?"Message Twitch chat…":"Connect and join a channel first…";}
function addMessage(user,text,tags={}) {
 const row=document.createElement("div");row.className="msg";
 const time=document.createElement("span");time.className="time";time.textContent=new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});
 const name=document.createElement("span");name.className="name";name.textContent=user;
 if(tags.mod==="1"||tags.badges?.includes("moderator/"))name.classList.add("mod");
 row.append(time);
 (tags.badges||"").split(",").filter(Boolean).slice(0,2).forEach(b=>{const badge=document.createElement("span");badge.className="badge";badge.textContent=b.split("/")[0];row.append(badge)});
 row.append(name,document.createTextNode(text));$("messages").append(row);$("messages").scrollTop=$("messages").scrollHeight;
 while($("messages").children.length>500)$("messages").firstElementChild.remove();
}
function parseLine(line){
 if(line.startsWith("PING")){state.ws?.send("PONG :tmi.twitch.tv");return;}
 let rest=line,tags={};
 if(rest.startsWith("@")){const i=rest.indexOf(" ");const raw=rest.slice(1,i);rest=rest.slice(i+1);raw.split(";").forEach(pair=>{const [k,v=""]=pair.split("=");tags[k]=v;});}
 const match=rest.match(/^:([^!]+)![^ ]+ PRIVMSG #([^ ]+) :(.*)$/);
 if(match){addMessage(match[1],match[3],{...tags,badges:tags.badges||""});return;}
 if(rest.includes(" 001 ")) {setStatus("Twitch connected",true);controls(true);note("Connected to Twitch as "+state.username+". Join a channel to start reading chat.","good");}
 if(rest.includes(" NOTICE ")) {const msg=rest.split(" :").slice(1).join(" :");if(msg)note("Twitch: "+msg,"error");}
 if(rest.includes(" 464 ")||rest.includes("Login authentication failed")){note("Twitch rejected the login token. Disconnect and reconnect.","error");}
}
function connectIrc(){
 if(!state.token||!state.username)return;
 if(state.ws)state.ws.close();
 const ws=new WebSocket("wss://irc-ws.chat.twitch.tv:443");state.ws=ws;
 setStatus("Connecting…");note("Opening secure Twitch chat connection…");
 ws.onopen=()=>{ws.send("CAP REQ :twitch.tv/tags twitch.tv/commands");ws.send("PASS oauth:"+state.token);ws.send("NICK "+state.username.toLowerCase());};
 ws.onmessage=e=>String(e.data).split("\r\n").filter(Boolean).forEach(parseLine);
 ws.onerror=()=>note("Could not connect to Twitch chat. Check your connection and try again.","error");
 ws.onclose=()=>{if(state.ws===ws){setStatus("Disconnected");controls(false);}};
}
function b64url(bytes){return btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");}
async function sha256(text){return crypto.subtle.digest("SHA-256",new TextEncoder().encode(text));}
async function startLogin(){
 if(!state.clientId){note("Enter and save your Twitch Client ID first.","error");return;}
 const verifier=b64url(crypto.getRandomValues(new Uint8Array(32)));
 const challenge=b64url(await sha256(verifier));
 const oauthState=b64url(crypto.getRandomValues(new Uint8Array(24)));
 sessionStorage.setItem("twitch_pkce_verifier",verifier);sessionStorage.setItem("twitch_oauth_state",oauthState);
 const params=new URLSearchParams({client_id:state.clientId,redirect_uri:redirectUri,response_type:"code",scope:"chat:read chat:edit",state:oauthState,code_challenge:challenge,code_challenge_method:"S256"});
 location.href="https://id.twitch.tv/oauth2/authorize?"+params.toString();
}
async function handleCallback(){
 const params=new URLSearchParams(location.search);const code=params.get("code");if(!code)return;
 const returnedState=params.get("state"),expected=sessionStorage.getItem("twitch_oauth_state"),verifier=sessionStorage.getItem("twitch_pkce_verifier");
 history.replaceState({},document.title,location.pathname);
 if(!expected||returnedState!==expected||!verifier){note("Sign-in state check failed. Please try connecting again.","error");return;}
 try{
  note("Completing Twitch sign-in…");
  const body=new URLSearchParams({client_id:state.clientId,code,grant_type:"authorization_code",redirect_uri:redirectUri,code_verifier:verifier});
  const tokenResponse=await fetch("https://id.twitch.tv/oauth2/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body});
  const tokenData=await tokenResponse.json();if(!tokenResponse.ok)throw new Error(tokenData.message||"Token exchange failed.");
  const validation=await fetch("https://id.twitch.tv/oauth2/validate",{headers:{Authorization:"OAuth "+tokenData.access_token}});
  const user=await validation.json();if(!validation.ok)throw new Error("Twitch token validation failed.");
  const scopes=user.scopes||[];if(!scopes.includes("chat:read")||!scopes.includes("chat:edit"))throw new Error("Twitch did not grant chat:read and chat:edit.");
  state.token=tokenData.access_token;state.username=user.login;
  sessionStorage.removeItem("twitch_pkce_verifier");sessionStorage.removeItem("twitch_oauth_state");
  connectIrc();
 }catch(e){note(e.message||"Twitch sign-in failed.","error");}
}
$("saveClient").onclick=()=>{state.clientId=$("clientId").value.trim();localStorage.setItem("twitch_client_id",state.clientId);$("connect").disabled=!state.clientId;note(state.clientId?"Client ID saved on this device.":"Enter a Client ID.","good");};
$("connect").onclick=startLogin;
$("disconnect").onclick=()=>{state.token=null;state.username=null;state.channel=null;if(state.ws){const ws=state.ws;state.ws=null;ws.close();}setStatus("Disconnected");controls(false);$("chatTitle").textContent="# no channel joined";note("Disconnected. Your access token was kept in memory only and has been cleared.","good");};
$("join").onclick=()=>{const channel=$("channel").value.trim().replace(/^#/,"").toLowerCase();if(!channel)return;if(!state.ws||state.ws.readyState!==WebSocket.OPEN){note("Twitch chat is not connected yet.","error");return;}if(state.channel)state.ws.send("PART #"+state.channel);state.channel=channel;state.ws.send("JOIN #"+channel);$("chatTitle").textContent="# "+channel;$("headline").textContent="Twitch · #"+channel;$("subline").textContent="Live messages will appear below."; $("messages").replaceChildren();controls(true);};
function sendMessage(){const text=$("message").value.trim();if(!text||!state.channel||!state.ws||state.ws.readyState!==WebSocket.OPEN)return;state.ws.send("PRIVMSG #"+state.channel+" :"+text);$("message").value="";}
$("send").onclick=sendMessage;$("message").addEventListener("keydown",e=>{if(e.key==="Enter")sendMessage();});
$("connect").disabled=!state.clientId;
handleCallback();
if("serviceWorker"in navigator&&location.protocol.startsWith("http"))navigator.serviceWorker.register("./sw.js").catch(()=>{});
})();