// Cole aqui o link do checkout. Vazio = aparece "A compra abre em breve".
const CHECKOUT=''
// Cole aqui o número do Pixel da Meta. Vazio = nada é carregado.
const PIXEL=''
if(PIXEL){!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init',PIXEL);fbq('track','PageView')}
const avisar=(nome,padrao)=>{if(window.fbq)fbq(padrao?'track':'trackCustom',nome)}
// Leva os códigos do anúncio (utm, fbclid) até o checkout, para saber qual anúncio vendeu.
function linkDaCompra(){const u=new URL(CHECKOUT);new URLSearchParams(location.search).forEach((v,k)=>u.searchParams.set(k,v));return u.href}
// [pergunta, certa, o macete acerta?, assunto, A, B, C, D]
const TEMAS=['Placas','Infrações','Direção segura','Cuidados e socorro']
const data=[
["O formato circular com borda vermelha da placa indica", 0, 1, 0, "Uma proibição expressa ao condutor.", "Uma informação turística.", "Uma advertência temporária.", "Um serviço de utilidade pública."],
["Por quanto tempo a Permissão Para Dirigir (PPD) é válida?", 2, 1, 2, "5 (cinco) anos.", "6 (seis) meses.", "1 (um) ano inteiro.", "2 (dois) anos."],
["Uma vítima com suspeita de fratura de coluna deve ser:", 0, 1, 3, "Mantida imóvel até a chegada do socorro.", "Colocada de lado.", "Sentada para facilitar a respiração.", "Movimentada para avaliar os danos."],
["Qual é a idade mínima para uma criança andar na garupa de moto?", 0, 1, 1, "10 anos.", "5 anos.", "8 anos.", "7 anos."],
["O passageiro deve subir na motocicleta:", 2, 1, 2, "Por trás, segurando o baú.", "Pelo lado do escapamento.", "Pelo lado oposto ao escapamento.", "Pela frente da moto."],
["Qual é a classificação da infração por deixar de usar a seta para indicar uma mudança de faixa?", 2, 0, 1, "Leve", "Média", "Grave", "Gravíssima"],
["As placas brancas de indicação são usadas para:", 1, 1, 0, "Alertar sobre curvas.", "Informar nomes de ruas ou bairros.", "Informar velocidades máximas.", "Proibir estacionamento."],
["Qual alteração gera poluição sonora?", 2, 1, 3, "Luzes originais.", "Pneus calibrados.", "Escapamento alterado.", "Filtros trocados."],
["Ameaçar pedestres que atravessam a via ou outros veículos é uma infração de que tipo?", 2, 1, 1, "Grave", "Média", "Gravíssima", "Leve"],
["Altura correta do apoio de cabeça:", 3, 1, 2, "Sempre retirado.", "Abaixo da nuca, distante.", "No meio das costas.", "Entre o topo da cabeça e a nuca."],
["O que a linha de bordo amarela pode indicar?", 1, 1, 0, "Local de ultrapassagem permitida.", "Proibição de parada e estacionamento.", "Faixa de ônibus.", "Zona escolar."],
["Qual é o prazo de renovação da CNH para quem tem 70 anos ou mais?", 2, 0, 3, "Não pode renovar mais.", "A cada 10 anos.", "A cada 3 anos.", "A cada 5 anos."]]
const T=data.length,DELE=data.filter(d=>d[2]).length
// Desenho de cada assunto
const FIGURAS=['<img src="placas/p001.webp" alt=""><img src="placas/p019.webp" alt="">',
'<svg viewBox="0 0 64 64"><path d="M14 6h36v50l-6-4-6 4-6-4-6 4-6-4-6 4z" fill="#fff"/><path d="M21 17h22M21 25h14" stroke="#bea2ff" stroke-width="4" stroke-linecap="round"/><circle cx="42" cy="39" r="13" fill="#ee2039"/><path d="m37 34 10 10m0-10L37 44" stroke="#fff" stroke-width="4" stroke-linecap="round"/></svg>',
'<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="23" fill="none" stroke="#fff" stroke-width="7"/><path d="M12 30c12-5 28-5 40 0M32 38v16" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none"/><circle cx="32" cy="33" r="7" fill="#bea2ff"/></svg>',
'<svg viewBox="0 0 64 64"><path d="M23 18v-5q0-4 4-4h10q4 0 4 4v5" fill="none" stroke="#bea2ff" stroke-width="5"/><rect x="7" y="17" width="50" height="38" rx="9" fill="#fff"/><path d="M32 26v20M22 36h20" stroke="#16b062" stroke-width="7" stroke-linecap="round"/></svg>']
const $=sel=>document.querySelector(sel),card=$('.quiz'),audioButton=$('.mute'),reduce=matchMedia('(prefers-reduced-motion: reduce)')
let n=0,hits=[],mute=false,ctx,busy=false,seguidas=0

/* ---------- Sons ---------- */
// Uma nota de sino: fundamental mais dois brilhos, com ataque rápido e final macio
function sino(c,saida,f,t,dur,vol){
 for(const [m,v,d] of [[1,1,1],[2,.38,.7],[3.01,.13,.45]]){
  const o=c.createOscillator(),g=c.createGain()
  o.frequency.value=f*m;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol*v,t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+dur*d)
  o.connect(g).connect(saida);o.start(t);o.stop(t+dur*d+.02)
 }}
function som(c,tipo,t,seq=1){
 const saida=c.createGain();saida.gain.value=1;saida.connect(c.destination)
 if(tipo==='win'){
  // eco curtinho para dar brilho. A cada acerto seguido, o som sobe um pouco
  const eco=c.createDelay(),volta=c.createGain();eco.delayTime.value=.11;volta.gain.value=.2;saida.connect(eco);eco.connect(volta).connect(c.destination)
  const sobe=2**([0,2,4,5,7][Math.min(seq,5)-1]/12)
  sino(c,saida,659.25*sobe,t,.28,.17);sino(c,saida,987.77*sobe,t+.085,.6,.2);sino(c,saida,1318.5*sobe,t+.17,.5,.07)
 }else if(tipo==='lose'){
  const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=1100;f.connect(saida)
  for(const [hz,q] of [[233.1,0],[174.6,.13]])for(const d of [1,1.012]){
   const o=c.createOscillator(),g=c.createGain();o.type='sawtooth';o.frequency.setValueAtTime(hz*d,t+q);o.frequency.exponentialRampToValueAtTime(hz*d*.94,t+q+.24)
   g.gain.setValueAtTime(.0001,t+q);g.gain.exponentialRampToValueAtTime(.11,t+q+.012);g.gain.exponentialRampToValueAtTime(.0001,t+q+(q?.34:.15));o.connect(g).connect(f);o.start(t+q);o.stop(t+q+.36)}
  const o=c.createOscillator(),g=c.createGain();o.frequency.setValueAtTime(130,t);o.frequency.exponentialRampToValueAtTime(48,t+.16);g.gain.setValueAtTime(.3,t);g.gain.exponentialRampToValueAtTime(.0001,t+.2);o.connect(g).connect(saida);o.start(t);o.stop(t+.22)
 }else if(tipo==='fim'){[523.25,659.25,783.99,1046.5].forEach((f,i)=>sino(c,saida,f,t+i*.095,i===3?.95:.35,.16))
 }else{const o=c.createOscillator(),g=c.createGain();o.frequency.setValueAtTime(820,t);o.frequency.exponentialRampToValueAtTime(420,t+.04);g.gain.setValueAtTime(.07,t);g.gain.exponentialRampToValueAtTime(.0001,t+.05);o.connect(g).connect(saida);o.start(t);o.stop(t+.06)}
}
function play(tipo){
 const A=window.AudioContext||window.webkitAudioContext
 if(mute||!A)return
 try{ctx??=new A();if(ctx.state==='suspended')ctx.resume();som(ctx,tipo,ctx.currentTime+.01,seguidas)}catch{}
}
const treme=p=>{try{if(!mute&&!reduce.matches)navigator.vibrate?.(p)}catch{}}
audioButton.onclick=()=>{mute=!mute;audioButton.setAttribute('aria-pressed',mute);audioButton.setAttribute('aria-label',mute?'Ativar sons':'Silenciar sons');audioButton.firstChild.src='img/'+(mute?'mudo':'som')+'.webp';play('tap')}

/* ---------- Efeitos ---------- */
function festa(alvo,q=30){
 if(reduce.matches)return
 const c=card.getBoundingClientRect(),a=alvo.getBoundingClientRect(),x0=a.left-c.left+a.width/2,y0=a.top-c.top+a.height/2
 for(let i=0;i<q;i++){
  const p=document.createElement('i');p.className='particle';p.style.cssText='left:'+x0+'px;top:'+y0+'px;background:'+['#2be08a','#0fbf6a','#ffd84d','#fff','#bea2ff'][i%5]+(i%3?'':';border-radius:50%;height:8px;width:8px')
  card.append(p)
  const x=(Math.random()-.5)*c.width*1.05,y=-70-Math.random()*130
  p.animate([{transform:'translate(0,0) scale(.4)',opacity:1},{transform:'translate('+x*.7+'px,'+y+'px) rotate(220deg) scale(1)',opacity:1,offset:.4},{transform:'translate('+x+'px,'+(y+230)+'px) rotate(600deg)',opacity:0}],{duration:800+Math.random()*500,easing:'cubic-bezier(.2,.7,.4,1)'}).onfinish=()=>p.remove()
 }}
function steps(){
 $('.steps').innerHTML=data.map((_,i)=>'<i class="'+(i<hits.length?(hits[i]?'hit':'miss'):i===n?'here':'')+'"></i>').join('')
 $('.steps').setAttribute('aria-valuenow',hits.length)
}
function show(){
 busy=false;steps();card.classList.remove('revealed','ganhou','perdeu');$('#message').textContent=''
 $('.out').hidden=true;$('.result').hidden=true;$('#board').hidden=false;$('#question').textContent=data[n][0]
 $('.regra').textContent=(n+1)+' de '+T
 $('#answers').replaceChildren()
 data[n].slice(4).forEach((answer,i)=>{
 let b=document.createElement('button')
 b.innerHTML='<b>'+('ABCD'[i])+'</b><span></span>';b.lastChild.textContent=answer
 b.onclick=()=>choose(i)
 $('#answers').append(b)
 })
}
function see(){requestAnimationFrame(()=>{let r=card.getBoundingClientRect()
 if(r.top<0||r.bottom>innerHeight)card.scrollIntoView({block:r.height>innerHeight?'end':'center',behavior:reduce.matches?'instant':'smooth'})})}
function fala(dele){
 const t=['Errou!','Essa não!','Caiu nessa!'][n%3]
 const s=dele?'O macete acertaria essa.':'Essa é armadilha. O macete falha aqui.'
 $('#message').innerHTML='<strong></strong><span></span>';$('#message strong').textContent=t;$('#message span').textContent=s
}
function choose(i){
 if(busy)return;busy=true
 const right=data[n][1],dele=!!data[n][2],win=i===right
 hits.push(win);seguidas=win?seguidas+1:0;steps();if(hits.length===1)avisar('ComecouTeste')
 card.classList.add('revealed',win?'ganhou':'perdeu')
 const op=Array.from($('#answers').children)
 op.forEach((el,j)=>{
 el.disabled=true
 el.classList.add(j===right?'good':j===i?'bad':'fora')
 let q='';if(j===i)q+='<em class="quem">Você</em>'
 if(q)el.insertAdjacentHTML('beforeend','<span class="marcas">'+q+'</span>')
 if(j===right||j===i)el.firstChild.outerHTML='<b class="ic" role="img" aria-label="'+(j===right?'Certa':'Errada')+'"></b>'
 })
 play(win?'win':'lose');treme(win?18:[35,45,70])
 // Acertou: fica o verde e o som, e a próxima pergunta vem sozinha
 if(win){festa(op[i],seguidas>2?46:30);see();setTimeout(proxima,1000);return}
 $('.out').hidden=false;fala(dele)
 $('#next').textContent=n===T-1?'Ver minha nota':'Próxima'
 $('#next').focus({preventScroll:true});see()
}
$('#next').onclick=proxima
function proxima(){
 if(!busy||n>=T)return
 if(++n<T){show();$('#answers button').focus({preventScroll:true});see()}
 else{
 card.classList.remove('revealed','ganhou','perdeu');$('#board').hidden=true;$('.result').hidden=false
 let x=hits.filter(Boolean).length
 avisar('TerminouTeste')
 const nota=Math.floor(x/T*30),erros=T-x,salva=data.filter((d,j)=>!hits[j]&&d[2]).length,passa=nota>=20,tudo=x===T
 const por=TEMAS.map((t,k)=>({t,c:data.filter((d,j)=>d[3]===k&&hits[j]).length}))
 $('.result h2').textContent=tudo?'Você gabaritou.':!passa?'Hoje você reprovava.':nota<24?'Passava raspando.':'Hoje você passava.'
 $('.nota b').textContent=nota
 $('#resumo').textContent=tudo?'Agora faz isso com 60 minutos no relógio.':!passa?'Pra passar, são 20.':nota===20?'Mais um erro e já era.':nota<24?'Só '+(nota-20)+' acima do mínimo.':'Só que na prova são 30, não 12.'
 card.dataset.nota=!passa?'no':nota<24?'quase':'ok'
 const f=$('.virada p');f.textContent=''
 const poe=(a,b,c)=>{const e=document.createElement('b');e.textContent=b;f.append(a,e,c)}
 if(tudo)poe('Na prova são ','30 perguntas','. Aqui foram só 12.')
 else if(salva)poe(erros>1?'Das '+erros+' que você errou, o macete ':'A que você errou, o macete ',erros>1?'acertava '+(salva===erros?'todas':salva):'acertava','.')
 else poe(erros>1?'As '+erros+' que você errou são ':'A que você errou é ',erros>1?'armadilhas':'armadilha','. Aí o macete falha.')
 $('.virada small').textContent=tudo?'Treine com as 1.494 antes do dia.':salva?'E ele nem lê a pergunta.':'No Sabido tem um treino só delas.'
 $('.result h3').textContent=tudo?'Seus assuntos':'Onde você perde ponto'
 $('.temas').innerHTML=por.map((p,k)=>'<li class="'+['no','no','quase','ok'][p.c]+'"><span class="figura f'+k+'">'+FIGURAS[k]+'</span><strong>'+p.t+'</strong><span class="tres">'+[0,1,2].map(q=>'<i'+(q<p.c?' class="on"':'')+'></i>').join('')+'</span><em>'+['Perigo','Perigo','Atenção','Tá na mão'][p.c]+'</em></li>').join('')
 $('.result .btn').textContent=tudo?'Quero treinar tudo':'Quero esses macetes'
 // ponteiro sobe ate a nota
 const ag=$('.agulha');ag.style.transition='none';ag.style.transform='rotate(0deg)';void ag.getBoundingClientRect();ag.style.transition='';ag.style.transform='rotate('+nota*6+'deg)'
 $('.result h2').focus({preventScroll:true});seguidas=0
 if(x>=8){play('fim');festa($('.result h2'),60)}
 see()}
}
document.addEventListener('click',e=>{
 let a=e.target.closest('a'),b=e.target.closest('button')
 if(a||b&&!b.closest('#answers,.mute')&&!(b.id==='next'&&!$('.result').hidden))play('tap')
 if(!a)return
 let dest=a.getAttribute('href')
 if(dest==='#comprar'){e.preventDefault();avisar('InitiateCheckout',true);if(CHECKOUT)location.href=linkDaCompra();else $('dialog').showModal()}
 if(dest==='#teste'){e.preventDefault();if($('dialog').open)$('dialog').close();$('#teste').focus({preventScroll:true});$('#teste').scrollIntoView({block:'center'});card.classList.remove('shine');void card.offsetWidth;card.classList.add('shine')}
})
$('dialog').onclick=e=>{const r=$('dialog').getBoundingClientRect();if(e.target===$('dialog')&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))$('dialog').close()}
for(let name of ['mudo'])new Image().src='img/'+name+'.webp'
show()

// Barra de compra: só aparece depois de "O macete funciona? A gente testou." Some no preço e no final
const fixo=$('.fixo'),naTela=c=>{const r=$(c).getBoundingClientRect();return r.top<innerHeight*.85&&r.bottom>innerHeight*.15}
const barra=()=>{const on=$('#prova').getBoundingClientRect().bottom<innerHeight*.45&&!naTela('#preco')&&!naTela('.fim')
 fixo.classList.toggle('on',on);fixo.setAttribute('aria-hidden',!on);fixo.querySelector('a').tabIndex=on?0:-1}
addEventListener('scroll',barra,{passive:true});addEventListener('resize',barra);barra()
