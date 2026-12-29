const $=s=>document.querySelector(s)
const titles=['Конкурсы','Стажировки','Гранты на поездки','Стипендиальные программы','Стартап-акселераторы','Вакансии управляющего']
const icons=['trophy','briefcase-business','plane','graduation-cap','rocket','briefcase']
const icon=name=>'<i data-lucide="'+name+'"></i>'
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const format=(s,year=false)=>new Date(s+'T00:00:00').toLocaleDateString('ru',{day:'numeric',month:'long',year:year?'numeric':undefined}).replace(' г.','')
const plural=(n,forms)=>forms[n%100>10&&n%100<15?2:n%10===1?0:[2,3,4].includes(n%10)?1:2]
const today=()=>new Date().toLocaleDateString('sv-SE')
const days=x=>x.end?(Date.parse(x.end)-Date.parse(today()))/86400000:null
const stale=x=>x.cat===5&&Date.parse(today())-Date.parse(x.published||x.found)>30*86400000
const closed=x=>stale(x)||days(x)<0||(!x.start&&x.open===false)
let data=[],tab=0,filters={},timer
const saved=new Set(JSON.parse(localStorage.getItem('saved')||'[]'))
const fields=[
 ['topic','place','mode','money'],['topic','place','money'],['place','money'],['topic','place','money'],['topic','place','mode'],['topic','city','mode','size']
]
const labels={size:'Компания',city:'Город',topic:'Направление',place:'География',mode:'Формат',money:'Финансирование'}
const value=(x,f)=>f==='money'&&x.cat===0?(x.money?'С призовым фондом':'Без суммы'):x[f]
function base(){
 return data.filter(x=>(tab===-1?saved.has(x.url):x.cat===tab)&&(!$('#active').checked||(!closed(x)&&!x.missing)))
}
function label(select){
 select.previousElementSibling.textContent=select.selectedOptions[0].textContent
 select.parentNode.classList.toggle('picked',select.selectedIndex!==0)
}
const defaultSort=$('#sort').innerHTML
function controls(){
 const jobs=tab===5
 if(jobs!==($('#sort').dataset.jobs==='yes')){
  $('#sort').dataset.jobs=jobs?'yes':'no'
  $('#sort').innerHTML=jobs?'<option value="recent">Сначала свежие</option><option value="paid">Сначала с зарплатой</option>':defaultSort
 }
 $('#q').placeholder=jobs?'Должность или компания':'Поиск по возможностям'

 $('#fav').classList.toggle('on',tab===-1)
 $('nav').innerHTML=titles.map((t,i)=>'<button data-tab="'+i+'" class="'+(tab===i?'on':'')+'">'+icon(icons[i])+t+'</button>').join('')
 $('#filters').innerHTML=(fields[tab]||['place','mode']).map(f=>{
 const options=[...new Set(base().flatMap(x=>f==='place'?x.places:value(x,f)).filter(Boolean))].sort()
 if(!options.includes(filters[f]))delete filters[f]
 const title=jobs&&f==='topic'?'Должность':f==='money'&&tab===0?'Призовой фонд':f==='topic'&&tab===3?'Программа':labels[f]
 return '<label><span></span><select aria-label="'+title+'" data-name="'+f+'"><option value="">'+title+'</option>'+options.map(v=>'<option '+(filters[f]===v?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select>'+icon('chevron-down')+'</label>'
 }).join('')
 document.querySelectorAll('select').forEach(label)
 render()
}
function switchTo(i){
 tab=i
 filters={}
 $('#q').value=''
 controls()
 $('nav .on')?.scrollIntoView({inline:'nearest',block:'nearest'})
}
function local(x,dict,index){
 const raw=x.org+' '+x.title
 const ru=dict[x.url]||x.ru||{}
 const places=ru.places||[/[а-я]/i.test(x.place)?x.place:'За рубежом']
 const fallback=['p8','p6','p10','p3','p14'][x.cat]
 const employerPhoto=x.cat===5?dict.employers?.[x.companyUrl]:null
 const legal=x.cat===5?(dict.legalEntities?.[x.companyUrl]||dict.legalEntities?.[x.url]):null
 const photo=ru.photo||fallback
 const photoSource=ru.photoUrl||Object.values(dict).find(a=>a.photo===photo)?.photoUrl
 const title=ru.title||(/^[^a-z]+$/i.test(x.title)?x.title:titles[x.cat]+' · '+x.topic+' № '+(index+1))
 const org=dict[x.url]?.org||x.org||['Девпост','Стажировка','Грант','Учебная программа','Акселератор'][x.cat]
 const location=ru.locations?.join(' · ')||(ru.city?ru.city+', ':'')+places.join(', ')
 const imagePath=x.cat===5?(employerPhoto?.file||'0.svg'):'photos/'+photo+'.jpg'
 return {...x,...ru,raw,title,org,places,location,index,legal,imagePath,photoSource:x.cat===5?employerPhoto?.url:photoSource,illustrative:x.cat===5?false:ru.illustrative??true,
 place:places.length>2?places.length+' страны':location,
 topic:x.topic==='AR/VR'?'Виртуальная реальность':x.topic}
}
function statusOf(x){
 if(x.cat===5)return stale(x)?'В архиве':x.open===false?'Закрыта':'Проверить набор'
 return closed(x)?'Приём завершён':x.start>today()?'Скоро открытие':x.missing||x.open===null?'Уточнить набор':'Приём открыт'
}
function feeTag(x){
 if(!x.fee)return ''
 const hint='Подача заявки · '+x.fee.price+'. '+x.fee.note
 return '<span class="fee" title="'+esc(hint)+'" aria-label="'+esc(hint)+'">'+esc(x.fee.price)+'</span>'
}
function employer(x){
 if(x.cat!==5)return esc(x.org)
 if(!/^https?:\/\//.test(x.companyUrl||''))return '<div class="unnamed">'+esc(x.org)+'<small>Сайт не указан</small></div>'
 return '<a class="employer" href="'+esc(x.companyUrl)+'" target="_blank" rel="noopener noreferrer" title="'+(x.companyUrl.startsWith('https://t.me/')?'Канал компании':'Сайт компании')+'" >'+esc(x.org)+icon('arrow-up-right')+'</a>'
}
function legalEntity(x){
 if(!x.legal)return '<div class="legal-entity">Юрлицо не подтверждено</div>'
 const {name,inn,url,individual,financials}=x.legal
 let note=individual?'Реквизиты ИП':'Нет опубликованных данных о выручке и прибыли'
 if(financials){
  const rubles=value=>new Intl.NumberFormat('ru-RU').format(value)+' ₽'
  const profitLabel=financials.netProfit<0?'Чистый убыток':'Чистая прибыль'
  note=financials.year+' · Выручка '+rubles(financials.revenue)+' · '+profitLabel+' '+rubles(Math.abs(financials.netProfit))
 }
 return '<div class="legal-entity"><a target="_blank" rel="noopener noreferrer" href="'+esc(financials?.source||url)+'">'+esc(name)+icon('arrow-up-right')+'</a><small>ИНН '+esc(inn)+' · '+esc(note)+'</small></div>'
}
function jobSummary(x){
 const block=(name,body)=>'<div><strong>'+name+'</strong>'+esc(body||'В объявлении не указаны')+'</div>'
 return '<div class="job-summary">'+block('Задачи',x.tasks||x.about)+block('Требования',x.requirements||x.experience)+'</div>'
}
document.addEventListener('error',e=>{
 const img=e.target
 if(img.tagName==='IMG'&&img.getAttribute('src')?.startsWith('employers/')){
  img.src='0.svg'
  img.closest('.hero')?.querySelector('a')?.remove()
 }
},true)
function card(x){
 const n=days(x), isSaved=saved.has(x.url), unknown=x.missing||x.open===null
 const status=statusOf(x)
 const left=n===0?'Сегодня':n===1?'Завтра':n+' '+plural(n,['день','дня','дней'])
 const url=x.official||x.url
 const job=x.cat===5
 const tag=(i,t)=>'<span>'+icon(i)+esc(t)+'</span>'
 return '<article data-index="'+x.index+'"><div class="cover"><img loading="lazy" alt="" src="'+esc(x.imagePath)+'"><button class="save '+(isSaved?'on':'')+'" data-url="'+esc(x.url)+'" aria-label="'+(isSaved?'Убрать из избранного':'Добавить в избранное')+'" aria-pressed="'+isSaved+'">'+icon('bookmark')+'</button></div>'+
 '<div class="content"><div class="meta">'+employer(x)+'<span class="'+(unknown||closed(x)?'':'green')+'">'+status+'</span></div>'+
 '<h2><button class="show" aria-haspopup="dialog">'+esc(x.title)+'</button></h2><div class="tags">'+tag('layers-2',job?x.size:x.topic)+tag('map-pin',x.place)+tag('monitor',x.mode)+feeTag(x)+'</div>'+
 (job?legalEntity(x)+jobSummary(x):'')+
 '<div class="info money">'+icon(x.cat===0?'trophy':'wallet')+(job?'Зарплата':x.cat===0?'Призовой фонд':'Финансирование')+' <strong>'+esc(x.money||(job?'Не указана':'Не указано'))+'</strong></div>'+
 (job?'<div class="info experience">'+icon('briefcase')+'Опыт <strong>'+esc(x.experience||'Не указан')+'</strong></div></div>':
 '<div class="info">'+icon('calendar-days')+'<strong>'+(x.end?'До '+format(x.end,true):'Срок не указан')+'</strong>'+(n!==null&&!closed(x)?'<span class="days '+(n<=7?'soon':'')+'">'+left+'</span>':'')+'</div></div>')+
 '<footer>'+(job&&x.published?'Опубликовано ':'Найдено ')+format(x.published||x.found,true)+'<a href="'+esc(/^https?:\/\//.test(url)?url:'#')+'" rel="noopener noreferrer" target="_blank">'+(job?'Вакансия':'На сайт')+' '+icon('arrow-up-right')+'</a></footer></article>'
}
function render(){
 $('#num').textContent=saved.size
 const q=$('#q').value.trim().toLowerCase(),sort=$('#sort').value
 let items=base().filter(x=>[x.raw,x.legal?.name,x.legal?.inn,x.about,x.tasks,x.requirements,x.org,x.title,x.places,x.location,x.place,x.topic,x.mode,x.details,x.criteria,titles[x.cat],x.cat===0?'хакатон':''].join(' ').toLowerCase().includes(q)&&Object.entries(filters).every(([f,v])=>!v||(f==='place'?x.places.includes(v):value(x,f)===v)))
 if(tab===5)items.sort((a,b)=>(sort==='paid'?Number(!!b.money)-Number(!!a.money):0)||(b.published||b.found).localeCompare(a.published||a.found))
 else items.sort((a,b)=>sort==='new'?b.found.localeCompare(a.found):(!a.end)-(!b.end)||a.end.localeCompare(b.end)*(sort==='early'?1:-1))
 if(tab===5&&items.length<31&&!q&&!Object.values(filters).some(Boolean))$('#count').title='Подходящих вакансий сейчас меньше 31'
 else $('#count').removeAttribute('title')
 $('#reset').hidden=!q&&!Object.values(filters).some(Boolean)
 $('#count').textContent=(tab===-1?'Избранное · ':'')+items.length+' '+plural(items.length,tab===5?['вакансия','вакансии','вакансий']:['возможность','возможности','возможностей'])
 $('section').innerHTML=items.map(card).join('')||'<div class="empty">'+(tab===-1&&!saved.size?'Здесь появятся сохранённые возможности':'Ничего не найдено. Измените условия поиска.')+'</div>'
 lucide.createIcons()
}
$('nav').onclick=e=>{let b=e.target.closest('button');if(b)switchTo(+b.dataset.tab)}
$('#home').onclick=()=>switchTo(0)
$('#fav').onclick=()=>switchTo(tab===-1?0:-1)
$('#active').onchange=controls
$('#reset').onclick=()=>switchTo(tab)
$('#q').oninput=render
$('#sort').insertAdjacentHTML('beforebegin','<span></span>')
$('#sort').onchange=e=>{label(e.target);render()}
$('#filters').onchange=e=>{filters[e.target.dataset.name]=e.target.value;label(e.target);render()}
$('section').onclick=e=>{
 const b=e.target.closest('.save')
 if(!b){
  const card=e.target.closest('article')
  if(card&&!e.target.closest('a'))showDetails(data[card.dataset.index])
  return
 }
 const u=b.dataset.url
 if(saved.has(u))saved.delete(u)
 else saved.add(u)
 localStorage.setItem('saved',JSON.stringify([...saved]))
 render()
}
const modal=$('dialog')
const tips=[
 'Изучите правила и критерии оценки. Проверьте ограничения по странам, состав команды и требования к демонстрации. Дата в карточке относится к отправке проекта.',
 'Сверьте требования к курсу и праву на работу. Подготовьте резюме и проверьте, потребуются ли выписка оценок, портфолио или тестовое задание.',
 'Уточните, покрываются ли билеты, проживание и виза. Проверьте, нужно ли сначала получить приглашение и когда возмещают расходы.',
 'Проверьте требования к гражданству, курсу и языку. Уточните, подаются ли документы на обучение и стипендию отдельно и что входит в покрытие.',
 'Уточните стадию проекта, требования к команде и необходимость поездки. Проверьте условия инвестиций и подготовьте описание продукта.'
]
function showDetails(x){
 const job=x.cat===5
 const link=(url,label)=>'<a target="_blank" rel="noopener noreferrer" href="'+esc(/^https?:\/\//.test(url)?url:'#')+'">'+label+icon('arrow-up-right')+'</a>'
 const fact=(name,text)=>'<div><dt>'+name+'</dt><dd>'+esc(text)+'</dd></div>'
 const deadline=x.end?format(x.end,true):'Уточнить у организатора'
 const n=days(x)
 modal.innerHTML=`
 <button class="close" autofocus aria-label="Закрыть">${icon('x')}</button>
 <div class="hero"><img src="${esc(x.imagePath)}" alt="">
 ${x.photoSource?link(x.photoSource,x.illustrative?'Тематическое фото':job?'Фото с сайта компании':'Фото с сайта организации'):''}</div>
 <div class="body"><div class="main">
 <div class="eyebrow">${esc(titles[x.cat])} · ${employer(x)}</div>
 <h1 id="detail-title">${esc(x.title)}</h1>
 ${job?legalEntity(x)+jobSummary(x):''}
 ${job&&x.legal?link(x.legal.source,'Источник реквизитов'):''}
 <h3>${job?'Об объявлении':'О программе и участниках'}</h3>
 <p>${esc(x.newCriteria||x.about||(job?'Описание доступно в объявлении работодателя.':'Подробные условия участия доступны на странице организатора.'))}</p>
 ${x.fee?'<h3>Сбор за подачу заявки '+feeTag(x)+'</h3><p>'+esc(x.fee.note)+'</p>'+link(x.fee.url,'Условия оплаты'):''}
 <h3>${job?'Перед откликом':'Перед подачей заявки'}</h3><p>${job?'Проверьте, открыт ли набор. Уточните численность команды, полномочия, фиксированную часть зарплаты и условия премирования.':tips[x.cat]}</p>
 <div class="source">Найдено ${format(x.found,true)} ${x.official?link(x.url,'Источник условий'):''}</div>
 </div><aside>
 <div class="meta"><span class="${statusOf(x)==='Приём открыт'?'green':''}">${statusOf(x)}</span>
 ${n!==null&&!closed(x)?'<b class="days">'+(n===0?'Сегодня':n+' '+plural(n,['день','дня','дней']))+'</b>':''}</div>
 <dl>${job?fact('Компания',x.size)+fact('Опыт',x.experience||'Не указан')+(x.published?fact('Опубликовано',format(x.published,true)):''):fact(x.cat===0?'Сдать проект до':'Подать заявку до',deadline)}
 ${fact('География',x.location)}${fact('Формат',x.mode)}
 ${fact(job?'Зарплата':x.cat===0?'Призовой фонд':'Финансирование',x.money||(job?'Не указана':'Не указано'))}</dl>
 ${link(x.official||x.url,job?'Открыть вакансию':x.official||!x.url.includes('opportunitiescircle.com')?'На сайт программы':'Открыть источник')}
 <button class="toggle"></button>
 </aside></div>`
 const toggle=modal.querySelector('.toggle')
 function paint(){
  toggle.innerHTML=icon('bookmark')+(saved.has(x.url)?'Убрать из избранного':'В избранное')
  toggle.setAttribute('aria-pressed',saved.has(x.url))
  lucide.createIcons()
 }
 toggle.onclick=()=>{
  if(saved.has(x.url))saved.delete(x.url)
  else saved.add(x.url)
  localStorage.setItem('saved',JSON.stringify([...saved]))
  paint()
  render()
 }
 paint()
 modal.querySelector('.close').onclick=()=>modal.close()
 modal.showModal()
 modal.scrollTop=0
}
modal.onclick=e=>{if(e.target===modal){
 const rect=modal.getBoundingClientRect()
 if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)modal.close()
}}

const hosted=document.documentElement.hasAttribute('data-static')
if(hosted){
 $('#refresh').title='Загрузить последнюю опубликованную версию'
 $('#refresh').setAttribute('aria-label',$('#refresh').title)
}
async function load(refresh=false){
 clearTimeout(timer)
 try{
 if(refresh&&!hosted)await fetch('/refresh',{method:'POST',headers:{'X-Refresh':'1'}})
 const db=await (await fetch(hosted?'catalog.json':'/data',{cache:'no-store'})).json()
 $('#refresh').disabled=db.busy
 $('#stamp').textContent=db.busy?'Обновляем базу…':db.updated?'Обновлено '+new Date(db.updated).toLocaleString('ru',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'}):'Нет обновлений'
 $('#warning').textContent=db.failed?.length?'Не удалось обновить часть базы ('+db.failed.join(', ')+'). Сохранены прошлые данные.':''
 if(!db.busy||!data.length){
 const dict=await (await fetch('ru.json',{cache:'no-store'})).json()
 data=db.items.map((x,i)=>local(x,dict,i))
 controls()
 }
 timer=setTimeout(()=>load(),db.busy?2000:300000)
 }catch(e){console.error(e);$('#warning').textContent='Нет связи с локальным сервисом. Повторите обновление.';$('#refresh').disabled=false}
}
$('#refresh').onclick=()=>load(true)
load()
