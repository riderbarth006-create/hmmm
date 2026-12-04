const socket=io(); const $=id=>document.getElementById(id); let joined=false,answered=false,lastCorrect=null,previousStatus=null,previousQuestion=-1; 
let playerId=null, selectedAvatar=0; const custom={hat:0,glasses:0,mustache:0,transforms:{}};
const clientKey=localStorage.getItem("broddsterClient")||Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-");localStorage.setItem("broddsterClient",clientKey);
$("avatarPicker").innerHTML=avatarNames.slice(0,15).map((n,i)=>`<button type="button" class="avatar-option" aria-label="${n}" data-avatar="${i}" aria-pressed="${i===0}">${avatarImg(i)}</button>`).join("");
$("avatarPicker").onclick=e=>{const b=e.target.closest("[data-avatar]");if(!b)return;const next=Number(b.dataset.avatar);if(!Number.isInteger(next)||next<0||next>=15)return;selectedAvatar=next;for(const x of $("avatarPicker").children)x.setAttribute("aria-pressed",String(x===b));updatePreview();};
let editTimer; let lobby=false; let serverAvatar=null;
function updatePreview(send=true){$("avatarPreview").innerHTML=avatarImg(selectedAvatar,custom);syncControls();if(send&&joined&&lobby){clearTimeout(editTimer);editTimer=setTimeout(()=>socket.emit("player:customize",{avatar:selectedAvatar,custom}),180);}}
$("accessoryPicker").innerHTML=Object.entries(accessoryOptions).map(([k,opts])=>`<div class="accessory-group"><strong>${k}</strong><div class="accessory-options" role="group" aria-label="${k}">${opts.map((v,i)=>`<button type="button" class="accessory-choice" data-accessory="${k}" data-value="${i}" aria-pressed="${i===0}" title="${v}">${accessoryIcon(k,i)}<small>${v}</small></button>`).join('')}</div></div>`).join('');
$("accessoryPicker").onclick=e=>{const b=e.target.closest('[data-accessory]');if(!b)return;const k=b.dataset.accessory;custom[k]=Number(b.dataset.value);for(const x of b.parentElement.children)x.setAttribute('aria-pressed',String(x===b));activeLayer=k;updatePreview();};
let activeLayer='hat';const defaults=()=>({x:0,y:0,rotation:0,scale:1});
const transformFor=k=>custom.transforms[k]||(custom.transforms[k]=defaults());
const editor=document.createElement('div');editor.className='placement-editor';editor.innerHTML=`<label>Adjust accessory <select id="layerSelect"><option value="hat">Hat</option><option value="glasses">Glasses</option><option value="mustache">Mustache</option></select></label>${[['x','Horizontal',-100,100,1],['y','Vertical',-100,100,1],['rotation','Rotation',-360,360,1],['scale','Size',.2,3,.05]].map(([k,n,min,max,step])=>`<label>${n}<input type="range" data-transform="${k}" min="${min}" max="${max}" step="${step}"></label>`).join('')}<button type="button" id="resetPlacement">Reset placement</button><p>Drag an accessory directly on the preview, or use these controls.</p>`;$('accessoryPicker').after(editor);
function syncControls(){const t=transformFor(activeLayer);$('layerSelect').value=activeLayer;editor.querySelectorAll('[data-transform]').forEach(el=>el.value=t[el.dataset.transform]);}
$('layerSelect').onchange=e=>{activeLayer=e.target.value;syncControls();};editor.oninput=e=>{if(e.target.dataset.transform){transformFor(activeLayer)[e.target.dataset.transform]=Number(e.target.value);updatePreview();}};$('resetPlacement').onclick=()=>{custom.transforms[activeLayer]=defaults();updatePreview();};
const customizer=document.querySelector(".customizer");const picker=$("avatarPicker");const lobbyEditor=document.createElement("div");lobbyEditor.className="card hidden";$("playCard").prepend(lobbyEditor);const preview=$('avatarPreview');let drag=null;preview.onpointerdown=e=>{const layer=e.target.closest('[data-layer]');if(!layer)return;activeLayer=layer.dataset.layer;const t=transformFor(activeLayer),rect=preview.querySelector('.avatar').getBoundingClientRect();drag={id:e.pointerId,x:e.clientX,y:e.clientY,ox:t.x,oy:t.y,w:rect.width};preview.setPointerCapture(e.pointerId);syncControls();e.preventDefault();};preview.onpointermove=e=>{if(!drag||drag.id!==e.pointerId)return;const t=transformFor(activeLayer);t.x=Math.max(-100,Math.min(100,drag.ox+(e.clientX-drag.x)*100/drag.w));t.y=Math.max(-100,Math.min(100,drag.oy+(e.clientY-drag.y)*100/drag.w));updatePreview();};preview.onpointerup=preview.onpointercancel=()=>drag=null;updatePreview();
function reaction(file,text){const box=$("reaction");if(!box)return; $("reactionImg").src="/assets/"+file; $("reactionText").textContent=text;box.classList.remove("hidden");}
function clearReaction(){ $("reaction")?.classList.add("hidden"); }
$("join").onclick=()=>{
 const pin=$("pinInput").value.trim(),name=$("nameInput").value.trim();
 if(!/^\d{6}$/.test(pin)){$("joinMsg").textContent="Enter the six-digit PIN.";return;}
 socket.emit("player:join",{pin,name,avatar:selectedAvatar,custom,clientKey},r=>{if(!r.ok){$("joinMsg").textContent=r.error;return;}joined=true;playerId=r.playerId;window.BroddsterAudio?.play("join");$("joinCard").classList.add("hidden");$("playCard").classList.remove("hidden");$("feedback").textContent="You're in! Wait for the host.";});
};
socket.on("state",s=>{
 if(!joined||!s.exists)return;
 if(s.status==="finished"&&previousStatus!=="finished")window.BroddsterAudio?.play("finish"); previousStatus=s.status;
 rankings($("playerScores"),s,{me:playerId}); podium($("finalPodium"),s,playerId); $("rankTitle").textContent=s.status==='finished'?'Final scores':'Leaderboard';
 const mine=s.players.find(p=>p.id===playerId); lobby=s.status==='lobby';
 lobbyEditor.classList.toggle('hidden',!lobby);
 if(lobby){lobbyEditor.append(picker,customizer);picker.classList.toggle('hidden',mine?.avatar>=15);}
 if(mine && serverAvatar!==mine.avatar){clearTimeout(editTimer);serverAvatar=mine.avatar;selectedAvatar=mine.avatar;Object.assign(custom,mine.custom);for(const b of picker.children)b.setAttribute('aria-pressed',String(Number(b.dataset.avatar)===selectedAvatar));for(const b of $('accessoryPicker').querySelectorAll('[data-accessory]'))b.setAttribute('aria-pressed',String(Number(b.dataset.value)===custom[b.dataset.accessory]));updatePreview(false);}
 if(mine)$("playerStatus").textContent=mine.name; $("playerScore").textContent=`${mine?mine.score:0} points`;

 if(s.status==="lobby"){reaction("broddster-face.webp","Getting the chaos ready…");$("round").textContent="Waiting room";$("question").textContent="You're in!";$("choices").innerHTML="";$("feedback").textContent="The host will start soon.";}
 if(s.status==="question"){
  const q=s.question;$("round").textContent=`Question ${s.questionIndex+1} of ${s.total}`;$("question").textContent=q.text;
  const player=s.players.find(p=>p.id===playerId); answered=!!player?.answered;
  $("choices").innerHTML=q.answers.map((a,i)=>`<button class="answer" data-choice="${i}" ${answered?"disabled":""}>${String.fromCharCode(65+i)}. ${esc(a)}</button>`).join("");
  [...$("choices").querySelectorAll("button")].forEach(b=>b.onclick=()=>{
   socket.emit("player:answer",{choice:Number(b.dataset.choice)},r=>{if(r.ok){answered=true;window.BroddsterAudio?.play("lock");reaction("locked-in.webp","LOCKED IN. Waiting for the reveal.");$("feedback").textContent="Answer locked in!";[...$("choices").children].forEach(x=>x.disabled=true);}else $("feedback").textContent=r.error;});
  });
  $("feedback").textContent=answered?"Answer submitted — wait for the reveal.":"Choose your answer before time runs out.";
  if(s.revealed){
   [...$("choices").children].forEach((b,i)=>{b.disabled=true;if(i===q.correct)b.classList.add("correct");});
   const player=s.players.find(p=>p.id===playerId);
   if(player && player.answer===q.correct){reaction("laying.webp","YOU GOT IT. ABSOLUTE LEGEND.");window.BroddsterAudio?.play("correct");}
   else {reaction("nooo.webp","NOOOOO. YOU FAILED.");window.BroddsterAudio?.play("wrong");}
   $("feedback").textContent=`Correct answer: ${q.answers[q.correct]}`;
 }
 }
 $("playCard").classList.toggle("finished",s.status==="finished"); if(s.status==="finished"){reaction("laying.webp","THE GAME IS OVER!");$("round").textContent="Final results";$("question").textContent="Game over!";$("choices").innerHTML="";$("feedback").textContent="Thanks for playing Broddster Trivia!";}
});
socket.on("reveal",r=>{lastCorrect=r.correct;});
function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}

function leaveGame(message){clearTimeout(editTimer);lobby=false;serverAvatar=null;selectedAvatar=0;Object.assign(custom,{hat:0,glasses:0,mustache:0,transforms:{}});picker.classList.remove("hidden");$("joinCard").insertBefore(picker,$("join"));$("joinCard").insertBefore(customizer,$("join"));updatePreview(false);joined=false;playerId=null;previousStatus=null;$("playCard").classList.add("hidden");$("joinCard").classList.remove("hidden");$("joinMsg").textContent=message;$("finalPodium").dataset.signature='';}
socket.on('player:kicked',()=>leaveGame('The host removed you from this game.'));
socket.on('room:closed',()=>{if(joined)leaveGame('The host started a new room. Enter the new PIN.');});
socket.on('disconnect',()=>{if(joined)leaveGame('Connection lost. Rejoin when the lobby is open.');});
