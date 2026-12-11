const names=['База данных','Приложение','Веб-сервер'],sizes=[300,150,50],roles=['Хранит записи. В плане восстановления запускается первой.','Обрабатывает запросы и обращается к базе данных.','Принимает запросы пользователей после запуска приложения.']
const $=id=>document.getElementById(id)
const netHelp='В этом примере сеть vApp напрямую подключена к сети организации (Direct). На каждой площадке свой шлюз Edge и своя подсеть. Между площадками передаются данные дисков. Расширения локальной сети между ними нет.\n\nRecovery Settings → Migrate/failover\nPROD-A  10.10.1.0/24  ⇄  PROD-B  10.20.1.0/24\nШлюзы 10.10.1.1 и 10.20.1.1. Адреса заданы вручную для каждой площадки. Проверьте Connect at Power On для каждого сетевого адаптера.\n\nRecovery Settings → Test\nВ примере TEST-A или TEST-B изолирована. У неё нет выхода к пользователям. После Test Cleanup временный vApp удаляется.\n\nReverse меняет направление репликации. При однозначном соответствии сопоставление сетей обращается. В остальных случаях проверьте результат автоматического выбора.\n\nA-01, B-01 и A-02 — условные идентификаторы. Появление рабочих ВМ зависит от способа размещения реплики. Повторное использование исходных дисков само по себе не гарантирует сохранения объекта vApp.\n\nРуководство VMware Cloud Director Availability 4.7, стр. 225–227, таблица 12.'
const conditions=['На обеих площадках vCAV 4.3 или новее','Выполнен Migrate, а не аварийный Failover','Используется Classic Data Engine','После Migrate исходные ВМ ни разу не включали','Исходные диски и их блоки не менялись','Срок Optimized Reverse ещё не истёк']
const data=[['Создание защиты','New Protection'],['Синхронизация','Sync'],['Пауза репликации','Pause'],['Тест восстановления','Test'],['Плановый перенос','Migrate'],['Аварийный запуск','Failover'],['Обратная защита','Reverse'],['Снятие защиты','Delete replication']]
data.push(['Очистка теста','Test Cleanup'])
const key='vcav-audit-v2',L=i=>'AB'[i],clone=x=>JSON.parse(JSON.stringify(x)),esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'),fmt=n=>(n>=1440?'День '+(1+Math.floor(n/1440))+' · ':'')+String(Math.floor(n%1440/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
const help='VMware Cloud Director Availability 4.7 · руководство, стр. 200–208 (восстановление, Reverse, RT), 232–238 (сети), 241–247 (планы).\n\nЦветные ячейки условно показывают состояние блоков. Объём изменений не равен приросту занятого места или измеренному сетевому трафику. Время, адреса и объёмы приведены для примера.\n\nУчебная модель облако → облако. Выберите операцию, настройте её и пройдите шаги. Только последний шаг сохраняет результат. Нажатие на другую операцию прерывает незавершённый показ.\n\nЗелёный — ВМ включена, красный — выключена, серый — реплика, фиолетовый — тест. Оранжевые блоки показывают изменения без масштаба. Размер дисков, объём данных, трафик и время условны. Изменения в лаборатории не управляют реальной инфраструктурой.\n\nСостояния Recovery State и Data Connection State разделены. Для простоты показаны три машины и общая точка времени. Адреса и обозначения vApp условны, совпадение идентификаторов не гарантируется.\n\nПауза передачи не удаляет точки. Запуск из сохранённой точки при паузе показан как учебный вариант. Доступность конкретных команд зависит от состояния, прав и сборки. Версию 4.7.1 необходимо проверить на стенде.\n\nVMware Cloud Director Availability 4.7 · стр. 200–208, 225–227, 232–238, 241–247.'
const guide='Арендатор не выбирает размещение. В основной модели на обеих площадках предполагается VMware Cloud Director 10.5.1 или новее. Скрытые объекты показаны для объяснения работы сервиса. Только провайдер может перевести существующую репликацию с независимых дисков на RT VM. Вернуться к независимым дискам после этого нельзя (руководство 4.7, стр. 207–208).\n\nReplication Tracking (RT) · при vCAV 4.7 и VMware Cloud Director 10.5.1 или новее на целевой стороне новые репликации автоматически используют RT VM. Теневые ВМ объединены в RT vApp при настройке и скрыты от арендатора. При восстановлении они становятся рабочими.\n\nIndependent disk · пример ранее созданной репликации. При восстановлении импортируем ВМ из реплики. Показан возможный новый контейнер. Не делаем вывод о сохранении или смене реального идентификатора.\n\nНастройка размещения доступна провайдеру. Реальное преобразование RT VM обратно в независимые диски не поддерживается. Смешанное размещение внутри репликации vApp препятствует восстановлению. Сброс только меняет учебный пример.\n\nReverse перезаписывает исходную среду. Если она нужна в исходном виде, сохраните отдельно проверенную копию до Reverse.\n\nРуководство 4.7 · стр. 206–208.'
const obj=(id,kind,used,net)=>({id,kind,used,net,on:kind==='work'?3:0,bad:false,access:kind==='work',invalid:false})
const point=(at,u,bad=false)=>({at,u,bad})
function initial(rt=true,bare=false){
return {rt,a:0,phase:bare?'none':'protected',rev:false,paused:false,clock:645,sync:bare?null:645,delta:0,sites:[obj('A-01','work',320,'A'),obj('',bare?'empty':'rep',bare?0:320,'B')],points:bare?[]:[600,615,630,645].map((t,i)=>point(t,305+i*5)),test:null,log:[],down:[false,false],link:true,space:true,classic:true,matching:true,copies:0,last:null,deadline:null,changed:false,booted:false,kept:false}
}
let lab=initial(),saved=true,j=4,k=0,scene=[],run=false,timer,done=false,wait=10,plan=false,parallel=false,autoPower=true,network='local',seed=false,manual=false,latest=false,selected=0,notice='',legacy=false
const moved=d=>['over','back'].includes(d.phase)
function read(){
 try{const raw=localStorage.getItem(key);if(raw){lab=JSON.parse(raw);return}
 let v=JSON.parse(localStorage.getItem('vcav-lab-state-1'));if(!v)return
 let d=initial(v.rt!==false,v.phase==='none'),a=v.active,b=1-a;d.a=a;d.delta=v.delta;d.paused=v.phase==='paused';d.log=v.log||[];d.last=v.last;d.kept=v.kept
 if(v.phase==='moved')d.phase='over'
 d.sites=[0,1].map(i=>obj(L(i)+'-'+String(v.ids[i]).padStart(2,'0'),i===a?'work':moved(d)||v.detached?'old':v.phase==='none'?'empty':'rep',v.used[i],L(i)))
 d.down[b]=(moved(d)&&v.last==='Failover')||v.detached==='lost'
 d.points=d.phase==='protected'?[point(d.clock,v.used[b])]:[]
 d.sync=d.points.length?d.clock:null;d.uncertain=true;lab=d;legacy=true
 }catch{saved=false}
}
read()
function persist(){if(tour)return;try{localStorage.setItem(key,JSON.stringify(lab));saved=true}catch{saved=false}}
const rstate=d=>d.test?'Test Image Ready':({none:'—',over:'Failed-Over',back:'Failed-Back',protected:d.rev?'Reversed':'Not started'})[d.phase]
const connection=d=>d.phase==='none'?'—':moved(d)?'Finished':d.paused?'Paused':d.down.some(Boolean)||!d.link?'Unknown':!d.space?'Error':!d.sites[d.a].on?'Powered Off':'Healthy'
function record(d,text){d.log.push(fmt(d.clock)+' · '+text);if(d.log.length>100)d.log.shift()}
function snap(d){
 let w=d.sites[d.a],r=d.sites[1-d.a];r.used=w.used;r.bad=w.bad;d.sync=d.clock;d.delta=0
 d.points=[...d.points.filter(p=>p.at!==d.clock),point(d.clock,w.used,w.bad)].slice(-6)
}
function eligibility(d){return [true,d.last==='Migrate',d.classic,!d.booted,!d.changed,d.deadline!=null&&d.clock<d.deadline]}
function recommended(d=lab){return d.test?8:moved(d)?6:d.phase==='none'?0:d.paused?2:3}
function reason(i,d=lab){
 let a=d.a,b=1-a
 if(d.phase==='back'&&i!==6)return 'После возврата состояние Failed-Back. Следующая операция для этой репликации — Reverse (стр. 207).'
 if(i===8)return d.test?'':'Сначала выполните Test. Очистка доступна после создания тестовых ВМ.'
 if(d.test&&![3,8,7,4,5].includes(i))return 'В учебной модели сначала завершите тест через Test Cleanup. Работающая среда останется без изменений.'
 if(i===0&&d.phase!=='none')return 'Защита уже существует. Для отдельного примера используйте «Начать заново → Без защиты».'
 if(d.phase==='none'&&i!==0)return 'Сначала создайте защиту через New Protection.'
 if(i===6&&!moved(d))return 'Reverse доступен после Migrate или Failover. Сама пауза не меняет направление защиты.'
 if(moved(d)&&![6,7].includes(i))return 'Рабочая среда уже переключена. Для возобновления защиты выполните Reverse.'
 if(i===7)return ''
 if(i===1&&d.paused)return 'В этом примере сначала возобновите передачу через Resume.'
 if([3,5].includes(i)&&!d.points.length)return 'Нужна завершённая точка восстановления.'
 if(d.down[b])return 'Недоступна площадка '+L(b)+'. Восстановите её в панели условий.'
 if(!d.space&&[0,1,3,4,5,6].includes(i))return 'В модели на целевой стороне недостаточно места. Проверьте хранилище. Для Test и Reverse руководство требует свободное место не менее двух выделенных объёмов.'
 if([0,1,4,6].includes(i)||i===2&&d.paused){
 if(d.down[a]||!d.link)return 'Для синхронизации восстановите связь и доступность обеих площадок.'
 }
 if(i===6&&!d.matching)return 'Число дисков seed и исходной ВМ не совпадает. Reverse завершится ошибкой. Исправьте конфигурацию.'
 return ''
}
let syncDelay=0
function defaults(){syncDelay=0;plan=parallel=seed=manual=latest=false;manual=j===1;autoPower=true;network=j===3?'isolated':'local';selected=lab.points.length-1}
function prepare(){
 let d=clone(lab),a=d.a,b=1-a,A=L(a),B=L(b),w=d.sites[a],r=d.sites[b],dir=a?-1:1,op=data[j][1],test=j===3,mig=j===4,fail=j===5,src=w.id
 scene=[];k=0;done=false;wait=10;run=false;clearTimeout(timer)
 function step(h,desc,opts={}){scene.push({h,desc,who:'vCAV',flow:0,caption:test&&connection(d)==='Healthy'?'Защита продолжается':'Нет передачи',d:clone(d),...opts})}
 function tx(h,n,desc){let before=r.used;snap(d);step(h,desc,{flow:dir,caption:n+' ГБ блоков',sync:'Synchronizing',before,dirty:n})}
 function clean(){step('Удаление тестовой среды','Удаляются только тестовые ВМ и временные записи. Реплика остаётся на месте.',{cleanup:true});d.test=null;step('Тестовая среда удалена','Test Cleanup удаляет восстановленные тестовые vApp, ВМ и временные записи. Рабочие диски и реплика остаются. Удерживаемые тестом точки возвращаются под действие политики хранения.',{command:'Test Cleanup'})}
 const baseline='Рабочая среда '+src+' на '+A+'. '+(d.paused?'Передача приостановлена.':d.phase==='protected'?'Данные защищены на '+B+'.':'')
 if(j===0){
 d.rt=true
 step('Создание защиты '+A+' → '+B,seed?'Используем подготовленную выключенную копию. В модели проверены совпадение дисков и двойной запас места.':'Выбираем vApp, целевое хранилище и политику защиты.',{who:'Администратор'})
 if(r.kind==='old'){d.detached={...r,site:b};step('Старая среда остаётся отдельно','Для новой реплики в примере выбрано другое размещение. Исходные диски не считаются seed автоматически.')}
 if(seed)step('Configure seed VMs','Settings → Advanced disk settings → Configure seed VMs. Выбранная копия будет снята с регистрации и использована как основа. Она не останется отдельной резервной копией.',{who:'Администратор'})
 d.sites[b]=r=obj('','rep',0,B)
 step(d.rt?'Создан теневой RT vApp':'Подготовлены независимые диски',d.rt?'Теневые ВМ скрыты от арендатора. Рабочие ВМ ещё не запущены на целевой стороне.':'Контейнер рабочих ВМ на целевой стороне ещё не создан.',{event:d.rt?'Новый RT vApp · скрыт':'Диски реплики',sync:'Initial Synchronizing'})
 if(seed){r.used=Math.max(0,w.used-8);step('Сравниваем блоки с Seed','В примере отличается 20 ГБ блоков, включая перезаписанные. Передаём только отличия. Требования к свободному месту сохраняются.',{flow:dir,dirty:20,caption:'20 ГБ отличий',sync:'Initial Synchronizing'})}
 else for(let p of [.3,.7]){r.used=Math.round(w.used*p);step('Первичная синхронизация','Учебный прогресс копирования занятого пространства. Фактический объём трафика зависит от данных.',{flow:dir,caption:Math.round(100*p)+'%',sync:'Initial Synchronizing'})}
 d.phase='protected';d.paused=d.rev=false;d.points=[];snap(d);step('Реплика готова','Сохранена первая точка. Последующие точки появятся по мере синхронизации.')
 }else if(j===1){
 step(manual?'Внеочередная синхронизация':'Регулярная репликация',baseline+(manual?' Администратор выбирает Sync.':' Целевой интервал потери данных (RPO) в модели — 15 минут.'))
 d.delta=Math.min(500,d.delta+8);d.clock+=manual?1:15
 step('Перезапись блоков','Изменилось ещё 8 ГБ существующих данных. Занятое место не увеличилось.',{dirty:d.delta,who:'Приложение'})
 tx('Синхронизация',d.delta,'Передаём изменения и обновляем точку восстановления.')
 step('Копия обновлена','Время точки — '+fmt(d.sync)+'.')
 }else if(j===2){
 step(d.paused?'Возобновляем передачу':'Приостанавливаем передачу',baseline)
 d.paused=!d.paused
 if(d.paused){d.clock+=20;d.delta=Math.min(500,d.delta+6);step('Репликация на паузе','Прошло 20 минут, перезаписано 6 ГБ. Точки на '+B+' не обновляются. Возможна потеря данных сверх RPO.',{dirty:d.delta})}
 else{tx('Передаём накопленные изменения',d.delta,'В модели начинается очередной цикл.');step('Передача возобновлена','Проверьте время последней точки.')}
 }else if(j===7){
 step('Удаление репликации','Будут удалены сохранённые точки и результаты теста. Рабочий vApp остаётся. В модели удаление не выполняет обратную передачу.',{who:'Администратор'})
 if(!moved(d))d.sites[b]=obj('','empty',0,B)
 d.phase='none';d.test=null;d.rev=d.paused=false;d.points=[];d.sync=null;d.delta=0
 step('Защита снята','Сервис остаётся на '+A+'. '+(r.kind==='old'?'Исходная среда показана отдельно. Её фактическое состояние проверьте в Cloud Director.':'Диски реплики удалены.'))
 }else if(j===8){step('Удалить тестовые ВМ?','Временных изменений — '+d.test.delta+' ГБ. Они будут отброшены. На рабочие диски эти записи не переносятся.',{who:'Администратор'});clean()}
 else if(j===6){
 let fast=eligibility(d).every(Boolean)
 step('До Reverse · обратной передачи нет','На '+A+' размещён '+src+'. Reverse перезапишет исходную среду на '+B+'. Для сохранения прежней версии заранее создайте отдельную проверенную копию.',{who:'Администратор',dirty:d.delta})
 step('Проверка исходной среды','Проверены доступность, число дисков и свободное место на целевом хранилище (не менее 2 × 500 ГБ в этом примере). '+(fast?'Условия Optimized Reverse выполнены.':'Оптимизация недоступна. Будет выполнена полная синхронизация.'),{gate:'Подтверждаю перезапись в модели',who:'Администратор'})
 let before=r.used;d.sites[b]=r=obj('','rep',w.used,B);r.bad=w.bad
 step(fast?'Обновляем только изменённые блоки':'Полная синхронизация',fast?'Прежние диски используются как основа. Изменённые блоки заменяются.':'Полная синхронизация не задаёт точный объём трафика. В модели он неизвестен.',{flow:dir,caption:fast?d.delta+' ГБ изменений':'Полная синхронизация',sync:'Synchronizing',dirty:fast?d.delta:500,before,event:'Исходная среда перезаписывается'})
 d.rev=true;d.phase='protected';d.kept=false;d.paused=false;d.points=[];snap(d);d.deadline=null
 step('Reversed · защита '+A+' → '+B,'Сервис остался на '+A+'. Предыдущая версия на '+B+' больше не является самостоятельной копией. Для переноса сервиса выполните Migrate.',{recovery:'Reversed'})
 }else{
 const net=network==='same'?w.net:network==='isolated'?'TEST-'+B:B
 const power=plan||autoPower
 step(data[j][0]+' · '+A+' → '+B,baseline+(plan?' Группы состоят из отдельных репликаций ВМ. В каждом шаге они выполняются параллельно.':' Выбрана одна репликация vApp.'),{who:'Администратор'})
 if(d.test){if(!test)step('Завершение теста','В этом маршруте администратор сначала выполняет Test Cleanup. Тестовые записи будут удалены.',{who:'Администратор',gate:'Выполнить Test Cleanup'});clean()}
 if(mig&&d.paused){d.paused=false;tx('Resume · подготовка к миграции',d.delta,'Оператор возобновил передачу перед переносом. Это выбор учебного сценария.');}
 if(mig&&plan&&syncDelay){d.clock+=syncDelay;tx('Delayed synchronization · '+fmt(d.clock),d.delta,'По расписанию синхронизируются все репликации плана. Переключение запускает оператор отдельно.');step('Ожидание запуска плана','Время синхронизации не задаёт время отключения ВМ.',{gate:'Запустить миграцию',who:'Администратор'})}
 if(fail&&!latest){d.down[a]=true;w.access=false;step('Источник недоступен','Состояние питания неизвестно. В примере оператор изолирует источник до запуска копии, чтобы исключить одновременную работу.',{who:'Администратор'})}
 if(mig){
 w.access=false;d.clock++;if(w.on)d.delta=Math.min(500,d.delta+8)
 tx(w.on?'1 · Синхронизация включённых ВМ':'1 · Синхронизация выключенных ВМ',d.delta,'Передаём накопленные изменения. В примере доступ ограничен на время работ.')
 }else if(!plan&&latest){d.clock++;tx('Synchronize all VMs to their current state',d.delta,'Доступный источник синхронизируется до восстановления.')}
 if(fail&&latest){w.on=0;w.access=false;step('Изоляция источника','Оператор выключает исходные ВМ после синхронизации. В примере эта мера исключает конфликт адресов.',{who:'Администратор'})}
 const p=mig?point(d.clock,w.used,w.bad):d.points[plan||latest?d.points.length-1:selected]
 if(!mig)step('Recovery Instance · '+fmt(p.at),plan?'План применяет последнюю доступную точку каждой репликации. В примере время совпадает.':'Состояние на '+fmt(p.at)+'. Позднейшие записи в этой версии отсутствуют. Целостность приложения проверяет администратор.',{who:plan?'vCAV':'Администратор'})
 let id=test?B+'-TEST':d.rt?B+' · RT':B+'-R'+(++d.copies)
 let dest=obj(id,test?'test':'work',p.u,net);dest.on=0;dest.access=false;dest.bad=p.bad;dest.invalid=network==='broken';dest.at=p.at;dest.delta=0
 const groups=plan?(parallel?[[0,1],[2]]:[[0],[1],[2]]):[[0,1,2]]
 let count=0
 for(let g=0;g<groups.length;g++){
 const group=g+1,items=groups[g],title=items.map(i=>names[i]).join(' + '),label=plan?'Группа '+group+' · ':''
 if(mig){
 if(g){d.clock++;step(label+'Синхронизация до остановки','Передаём изменения работающей группы.',{flow:dir,caption:'Синхронизация',sync:'Synchronizing',group})}
 d.delta=w.on?(plan?1:4):0;w.on=Math.max(0,w.on-items.length)
 step(label+'Выключение на '+A,'Останавливаем запись для выбранных ВМ. На '+A+' ещё включено '+w.on+' из 3.',{group,dirty:d.delta})
 step(label+'2 · Финальная синхронизация','После выключения передаём последние изменения. Только затем импортируем восстановленные ВМ.',{flow:dir,caption:d.delta+' ГБ блоков',dirty:d.delta,sync:'Synchronizing',group})
 d.delta=0
 }
 if(g===0){if(test)d.test=dest;else d.sites[b]=dest}
 let event=test?'Временный vApp '+id:d.rt?'RT vApp · использование подготовленных ВМ':'Новый vApp '+id+' в примере'
 step(label+(test?'Подготовка тестовой среды':d.rt?'Восстановление из RT vApp':'Импорт ВМ из реплики'),title+'. '+(test?'Записи теста остаются во временной среде.':d.rt?'Теневые ВМ подготовлены заранее. Появление ВМ у арендатора не означает повторного копирования дисков.':'В этом варианте создаётся контейнер с дисками из ранее переданной реплики.')+' Сеть '+netName(dest)+'.',{group,event:g===0?event:'Группа из реплики',recovery:'Recovering'})
 count+=items.length;dest.on=power?count:0
 step(label+(power?'Включение на '+B:'ВМ оставлены выключенными'),title+'. '+(power?'Загрузка ВМ не подтверждает готовность приложения.':'В Power settings отключено включение после операции.'),{group,recovery:'Recovering'})
 if(plan&&g===0)step('Delay · ожидание 10 секунд','Задержка начинается после выполнения всей группы. Готовность служб автоматически не проверяется.',{wait:true,group})
 if(plan&&g===groups.length-2)step('Prompt · проверка группы','Проверьте готовность запущенных служб перед продолжением. В модели подтверждение даёт оператор.',{gate:'Подтвердить готовность группы',group,who:'Администратор'})
 }
 if(test){
 step('Test Image Ready · тест сохранён','Рабочие ВМ остаются на '+A+'. Для проверки можно записать данные в тестовую среду. Для удаления используйте Test Cleanup.',{event:'Тестовый vApp доступен до очистки'})
 }else{
 d.a=b;w.kind='old';w.access=false;d.phase=d.rev?'back':'over';d.last=op;d.paused=false;d.kept=false;d.booted=d.changed=false;d.deadline=mig?d.clock+10080:null;d.delta=0;d.sync=null
 step(rstate(d)+' · операция vCAV завершена','Пользовательский доступ ещё не открыт. Оператор проверяет питание, сеть, базу данных и приложение.',{who:'Администратор'})
 if(power&&!dest.bad&&!dest.invalid&&!net.startsWith('TEST'))step('Открыть доступ к площадке '+B,'ВМ включены. Администратор проверяет приложение и переключает внешний доступ по схеме заказчика (DNS, NAT или маршруты). Это отдельное действие вне vCAV.',{who:'Администратор',gate:'Подтвердить проверку и переключить доступ'})
 dest.access=power&&!dest.bad&&!dest.invalid&&!net.startsWith('TEST')
 if(dest.access){let add=Math.min(12,500-dest.used);dest.used+=add;d.delta=add+8;d.clock+=5
 step('Пользователи работают на '+B,'Добавлено '+add+' ГБ, перезаписано 8 ГБ. Обратной передачи нет. Для обратной защиты нужен Reverse.',{who:'Администратор',dirty:d.delta,before:p.u,write:true})}
 else step('Сервис недоступен · '+rstate(d),!power?'Включите ВМ вручную в панели условий.':dest.bad?'Оператор обнаружил повреждение базы. Успешный запуск ВМ не устраняет ошибку. Откат состояния vCAV не выполняется.':'Проверьте подключение сети, Edge, NAT, правила Firewall и DNS. Измените сеть в панели условий.',{who:'Администратор'})
 }
 }
}
function netName(o){return o.invalid?'Нет привязки':o.net.startsWith('TEST')?o.net:'PROD-'+o.net}
function check(d){
 let o=d.sites[d.a]
 o.access=!!o.on&&!d.down[d.a]&&!o.bad&&!o.invalid&&!o.net.startsWith('TEST')
}
function fault(action){
 if(!tour)undoState=clone(lab);let d=lab,a=d.a,b=1-a,w=d.sites[a],r=d.sites[b],message=''
 if(action==='write'||action==='bad'){
 if(d.down[a]||!w.on)return info('Источник недоступен','Сначала включите рабочие ВМ и восстановите площадку.')
 d.clock++;let add=action==='bad'?0:Math.min(5,500-w.used);w.used+=add;d.delta=Math.min(500,d.delta+add+3)
 if(action==='bad')w.bad=true
 message=action==='bad'?'Повреждение базы на '+L(a):'Запись на '+L(a)+' · +'+add+' ГБ и 3 ГБ перезаписи'
 }else if(action==='testwrite'){if(!d.test?.on||d.down[b])return;d.test.delta+=5;message='Тестовые записи · +5 ГБ'}
 else if(action==='power'){w.on=3;message='ВМ включены вручную'}
 else if(action==='testpower'){d.test.on=3;message='Тестовые ВМ включены'}
 else if(action==='network'){w.net=L(a);w.invalid=false;message='Оператор восстановил сеть PROD-'+L(a)}
 else if(action==='oldboot'){d.booted=true;d.changed=true;message='Старые ВМ включали в изоляции и снова выключили. Оптимизация исключена.'}
 else if(action==='oldchange'){d.changed=true;message='Исходный диск изменён. Оптимизация исключена.'}
 else if(action==='recover'){w.bad=false;message='Оператор восстановил базу из независимой резервной копии в учебной модели';d.delta=Math.min(500,d.delta+10)}
 else if(action==='isolate'){r.on=0;d.isolated=true;message='Старые ВМ проверены и выключены'}
 else if(action==='A'||action==='B'){
 let i=action==='A'?0:1;d.down[i]=!d.down[i];message='Площадка '+action+(d.down[i]?' недоступна':' доступна')
 if(!d.down[i]&&moved(d)&&i===b){r.on=0;message+=' · оператор подтвердил изоляцию и выключение старых ВМ'}
 }else if(['link','space','classic','matching'].includes(action)){
 d[action]=!d[action];message=({link:'Связь',space:'Достаточно места',classic:'Classic Data Engine',matching:'Диски совпадают'})[action]+(d[action]?' · да':' · нет')
 }else{
 let minutes=Number(action);d.clock+=minutes;message='Прошло '+minutes+' мин'
 if(d.phase==='protected'&&!d.paused&&d.link&&d.space&&!d.down.some(Boolean)&&w.on){
 const end=d.clock,start=Math.max(d.sync??0,end-minutes-((end-minutes-(d.sync??0))%15)),cycles=Math.floor((end-start)/15)
 for(let c=Math.max(1,cycles-5);c<=cycles;c++){d.clock=start+c*15;snap(d)}
 d.clock=end
 }
 }
 check(d);record(d,message);persist();$('labdialog').close();home(message)
}
function btn(label,fn,cl=''){return `<button class="${cl}" onclick="${fn}">${label}</button>`}
function toolsPanel(){
 stop();let d=lab,a=d.a,b=1-a,w=d.sites[a],f=(t,id)=>btn(t,"fault('"+id+"')")
 $('labtools').innerHTML=`<p>Действие применяется к последнему сохранённому состоянию. Незавершённый показ будет остановлен.</p>
 <h3>Время · ${fmt(d.clock)}</h3>${f('+15 мин',15)+f('+1 сутки',1440)+f('+7 суток',10080)}<small>При исправной защите в модели каждые 15 минут появляется точка. Храним шесть последних точек. Реальный RPO не задаёт точное расписание.</small>
 <h3>Рабочие ВМ · ${L(a)}</h3>${!w.on?f('Включить ВМ','power'):''}${f('Добавить записи','write')+f(w.bad?'Восстановить базу из копии':'Смоделировать повреждение БД',w.bad?'recover':'bad')}${w.invalid||w.net.startsWith('TEST')?f('Подключить PROD-'+L(a),'network'):''}
 ${d.test?'<h3>Тестовая среда · '+L(b)+'</h3>'+f(d.test.on?'Записать 5 ГБ в тест':'Включить тестовые ВМ',d.test.on?'testwrite':'testpower'):''}
 <h3>Инфраструктура</h3>${[0,1].map(i=>f((d.down[i]?'Восстановить ':'Отключить ')+L(i),L(i))).join('')}${f(d.link?'Разорвать канал':'Восстановить канал','link')+f(d.space?'Заполнить хранилище':'Освободить место','space')}
 ${moved(d)?'<h3>До Reverse · площадка '+L(b)+'</h3>'+f('Исходные ВМ включали и выключили','oldboot')+f('Изменить исходный диск','oldchange')+f(d.matching?'Изменить число дисков':'Восстановить число дисков','matching'):''}
 <h3>Допущение сценария</h3>${f(d.classic?'Моделировать другой Data Engine':'Моделировать Classic Data Engine','classic')}<small>Меняется только пример. Это не переключатель реального движка в интерфейсе vCAV.</small>`
 $('labdialog').showModal()
}
function showRules(){
 stop();let ok=eligibility(lab)
 $('options').innerHTML=conditions.map((s,i)=>`<div class="${ok[i]?'pass':'warn'}">${ok[i]?'✓':'×'}　${s}</div>`).join('')
 $('verdict').textContent=reason(6)|| (ok.every(Boolean)?'Optimized Reverse · только отличия':'Reverse · полная синхронизация')
 $('rules').showModal()
}
function info(t,p){stop();$('mt').textContent=t;$('mp').textContent=p;$('modal').showModal()}
function commandList(){stop();$('cmdlist').showModal()}
function networks(){info('Recovery Settings · Networks / NICs',netHelp+'\n\nВ этом примере соответствие сетей задаётся для каждого запуска отдельно. При сохранении адреса предполагается заранее подготовленная сеть с той же подсетью. Трансляцию адресов (NAT), правила Edge и DNS проверяет оператор.')}
function openReset(){stop();$('restart').showModal()}
function resetLab(bare){undoState=null;if(tour)leave();lab=initial(true,bare);legacy=false;persist();home()}
function stop(){clearTimeout(timer);run=false;$('board').classList.add('paused');if(scene.length)controls()}
function home(msg=''){committed=false;
 clearTimeout(timer);run=done=plan=false;k=0;j=-1;notice=msg
 let d=clone(lab),a=d.a,b=1-a
 scene=[{d,h:msg||'Выберите операцию',desc:d.test?'Тестовая среда сохранена. Запишите временные данные или выполните Test Cleanup.':moved(d)?'Обратная передача не выполняется. Reverse заменит исходную версию.':d.phase==='none'?'Для первой синхронизации выберите New Protection.':'Операции меняют общее состояние площадок. Условия и модельное время можно менять в панели «События».',who:'Симулятор',flow:0,dirty:d.delta,caption:d.test?'Тест готов':moved(d)?'Без Reverse':connection(d)}]
 render()
}
let undoState=null,committed=false
function restoreBase(){clearTimeout(timer);if(tour){lab=backup;tour=backup=null}}
function selectOp(i){restoreBase();choose(i)}
function undoLast(){restoreBase();if(undoState){lab=undoState;undoState=null;persist()}home('Последнее действие отменено')}
function choose(i){
 if(i<0)return home()
 const why=reason(i)
 if(why){

 if(!tour)backup=clone(lab)
 tour={i:-1,n:0,why:why.split('.')[0],op:i}
 lab=initial(true,i===0)
 if(i===6||i===8){j=i===6?4:3;defaults();prepare();lab=clone(scene[scene.length-1].d)}
 }
 j=i;defaults();prepare();committed=false;run=!expert||!!tour;render();schedule()
}
function config(id,val){if(id==='plan')latest=false;
 if(done)return
 if(id==='plan'){plan=val;parallel=false;latest=false}
 if(id==='delay')syncDelay=Number(val)
 if(id==='network')network=val
 if(id==='power')autoPower=val
 if(id==='parallel')parallel=val
 if(id==='seed')seed=val
 if(id==='manual')manual=val
 if(id==='point'){latest=val<0;selected=latest?lab.points.length-1:val}
 prepare();committed=false;run=!expert||!!tour;render();schedule()
}
function menu(){
 data[2]=lab.paused?['Возобновить','Resume']:['Пауза репликации','Pause']
 let nav='<small>Операции</small>',opts='<option value="-1">Обзор площадок</option>'
 for(let i of [0,1,2,3,8,4,5,6,7]){
 let [name,en]=data[i],hint=reason(i);name=labels[i]||name
 nav+=`<button class="${j===i?'sel':hint&&expert?'requires':''}" onclick="selectOp(${i})"><div>${name}<small>${en}</small></div>${hint&&expert?'<em>ⓘ</em>':''}</button>`
 opts+=`<option value="${i}">${name} · ${en}${hint&&expert?' · Условия':''}</option>`
 }
 $('nav').innerHTML=nav;$('mobile').innerHTML=opts;$('mobile').value=j
 $('statusbar').innerHTML=btn('Обзор','home()')+btn('События и время','toolsPanel()','eventbutton')+btn('Журнал · '+lab.log.length,"info('Журнал',lab.log.slice().reverse().join('\\n\\n')||'Операций пока нет')")+btn('Начать заново','openReset()')
 $('notice').textContent=(legacy?'Импортирован предыдущий сеанс. Для полной истории начните заново. ':'')+(saved?'Завершённые операции сохраняются в этом браузере. ':'Сохранение недоступно. ')+'События и смена операции отменяют незавершённый показ. Отметки ошибок приложения — учебная диагностика.'
}
function settings(x){
 let html='',d=lab
 const option=(s,id,val,yes)=>`<button aria-pressed="${yes}" onclick="config('${id}',${val})">${s}</button>`
 if(!done&&[3,4,5].includes(j)){
 html=`<div class="modebox"><div class=modehead><b>Режим выполнения</b><div>${option('Одиночная операция','plan',false,!plan)+option('По плану','plan',true,plan)}</div></div>
 <div class=expl>${plan?'ВМ внутри группы восстанавливаются параллельно. Группы включаются по очереди. В примере используются отдельные репликации ВМ.':'Одна репликация vApp. По плану можно автоматически включать группы ВМ в заданном порядке.'}</div>
 <div class=configs><label>Сеть · Recovery Settings<select onchange="config('network',this.value)">${Object.entries({local:'Новая подсеть',same:'Сохранить адреса',isolated:'Изолированная сеть',broken:'Ошибка привязки'}).map(([v,t])=>`<option value="${v}" ${network===v?'selected':''}>${t}</option>`).join('')}</select></label>
 ${plan?'<label>Порядок групп<select onchange="config(\'parallel\',this.value===\'two\')"><option>1 → 2 → 3</option><option value="two" '+(parallel?'selected':'')+'>1 + 2 → 3</option></select></label>':'<label><input type=checkbox '+(autoPower?'checked':'')+' onchange="config(\'power\',this.checked)"> Power settings · включить ВМ</label>'}</div>
 ${plan&&j===4?`<label>Синхронизация до запуска плана<select onchange="config('delay',this.value)">${[0,15,60].map(n=>`<option value="${n}" ${syncDelay===n?'selected':''}>${n?'Через '+n+' мин':'Без расписания'}</option>`).join('')}</select></label>`:''}
 <small>${({same:'Требуется подготовленная сеть той же подсети и исключение конфликтов IP.',local:'Подсеть подготовлена заранее. Новые адреса заданы в примере вручную.',isolated:'Внешнего маршрута нет. Пользователи не подключатся.',broken:'В учебном примере адаптер остаётся без подключения.'})[network]}${j===3&&network!=='isolated'?' Внимание! Для теста рекомендуем изоляцию от рабочей сети.':''}</small>
 ${plan?`<div class=groups>${(parallel?['База и приложение','Веб-сервер']:names).map((n,i)=>`<div class="${x.group===i+1?'current':x.group>i+1?'passed':''}">${i+1} · ${n}</div>`).join('')}</div>`:''}</div>`
 if(!plan&&j!==4)html+=`<div class=pit><div class=pithead><b>Recovery Instance · ${latest?'Текущее состояние':fmt(d.points[selected].at)}</b></div><input aria-label="Выбрать точку восстановления" class=slider type=range min=0 max="${d.points.length-1}" value="${selected}" oninput="previewPoint(+this.value)" onchange="config('point',+this.value)"><div id=pointText></div><div class=points>${d.points.map((p,i)=>option(fmt(p.at)+(p.bad?' · ошибка':''),'point',i,!latest&&selected===i)).join('')}${d.link&&!d.down[d.a]&&!d.paused?option('Синхронизировать сейчас','point',-1,latest):''}</div><div class=pitnote>${latest?'Synchronize all VMs to their current state':'Manually select existing instance · позднейшие записи не войдут в эту версию.'} ${j===5?(latest?'Источник доступен для синхронизации. Оператор должен исключить параллельную работу копий.':'В этом варианте аварии источник недоступен.'):''}</div></div>`
 }
 if(expert&&!done&&[0,1].includes(j))html='<div class=points>'+(j===0?option('Без Seed','seed',false,!seed)+option('Configure seed VMs','seed',true,seed):option('По политике RPO','manual',false,!manual)+option('Вручную · Sync','manual',true,manual))+'</div>'
 if(expert&&j===6&&!done)html='<div class=line><b>'+ (eligibility(lab).every(Boolean)?'Optimized Reverse':'Полная синхронизация')+'</b>'+btn('Условия Reverse','showRules()')+'</div>'
 $('extra').innerHTML=(!done&&k===0?html:'')
}
function objectGuide(){
 info('vApp и данные на дисках','vApp объединяет ВМ и их сетевые настройки. Данные хранятся на дисках. Появление vApp в интерфейсе не означает повторную передачу всех дисков. Обозначения A-01 и B-01 условны, это не идентификаторы VMware.\n\nReplication Tracking (RT) · для новых репликаций с vCAV 4.7 и VMware Cloud Director 10.5.1 или новее на целевой стороне RT vApp формируется при настройке. До восстановления тенант не видит теневые ВМ. При восстановлении они становятся рабочими.\n\nНезависимые диски · в показанном варианте при восстановлении создаётся целевой vApp с дисками из уже переданной реплики. Сохранение прежнего объекта и его идентификатора не гарантировано.\n\nБез Reverse новые записи остаются на рабочей площадке. Старая версия не обновляется. Не включайте её параллельно в рабочей сети. Чтобы сохранить её перед Reverse, нужна отдельно проверенная независимая копия.\n\nReverse перезаписывает исходную рабочую среду. Optimized Reverse уменьшает объём передачи, но тоже обновляет исходные диски.\n\nРуководство vCAV 4.7, стр. 201–208. Вариант размещения для существующей репликации уточните у провайдера. Смена примера в симуляторе не меняет настройки vCAV.')
}
function addr(o,i){return (o.invalid?'—':(o.net.startsWith('TEST')?'192.168.50.':o.net==='A'?'10.10.1.':'10.20.1.')+10*(i+1))}
function site(i,x){
 const d=x.d,b=!!i,side=L(i),test=d.test&&i!==d.a,o=test?d.test:d.sites[i],lost=d.down[i],draft=o.kind==='rep',empty=o.kind==='empty',live=o.kind==='work',ok=!lost&&o.access&&o.on===3&&!o.bad&&!o.invalid,theme=lost?'unknown':empty||draft?'standby':!o.on?'offline':test?'testing':o.on===3?'online':'unknown'
 const label=lost?'Состояние неизвестно':empty?'Нет копии':draft?'Реплика · без запуска':!o.on?'ВЫКЛЮЧЕНЫ · 3 из 3':(test?'ТЕСТ · ':'ВКЛЮЧЕНО · ')+o.on+' из 3'
 let rows=names.map((n,u)=>{
 let on=!lost&&(o.kind==='old'&&x.group?u>=3-o.on:live&&x.group&&i!==x.d.a?u<o.on:live&&x.group&&i===x.d.a&&j===4&&!moved(d)?u>=3-o.on:u<o.on),cl=lost?'unknown':draft||empty?'standby':on?test?'testing':'online':'offline'
 return `<button class="machine ${cl}" onclick="detail(${i},${u})"><svg width="29" height="27" viewBox="0 0 30 28" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="2" width="26" height="19" rx="4"/><path d="M9 25h12M15 21v4"/><path d="M15 5v6m-4-4a6 6 0 1 0 8 0" class="${on?'led':''}"/></svg><div class=grow><strong>${n}</strong><div class=ip>${empty?'—':draft?'План · '+addr(o,u):addr(o,u)}</div></div><span class=chip>${lost?'?':draft?'Реплика':empty?'—':on?'● ВКЛ':'■ ВЫКЛ'}</span></button>`}).join('')
 const preview=i!==d.a&&k===0&&!plan&&!latest&&[3,5].includes(j)?d.points[selected]:null;const blocks=Array.from({length:20},(_,z)=>`<i class="${!lost&&o.bad&&z===1?'corrupt':test&&o.delta&&z===0?'temp':''} ${!empty&&!lost&&z<Math.ceil(o.used/25)?'full':''} ${(x.dirty||d.delta&&i===d.a)&&[2,7,10,11].includes(z)&&!lost&&!empty?(x.dirty===500?'scan':i===d.a?'dirty':x.flow?'received':''):''}"></i>`).join('')
 const start=x.before!=null&&(x.write?i===d.a:i!==d.a)?x.before:o.used
 return `<div class="site ${x.cleanup&&test?'cleaning':''} ${lost?'lost':''}" style="--accent:${b?'#009e91':'#4865fa'};--pale:${b?'#d8f7f1':'#e4ebff'}"><div class=row><b class=letter>${side}</b><div><h2>Площадка ${side}</h2><small>${empty?'Нет реплики':draft?d.rt?'RT vApp · скрыт от арендатора':'Независимые диски':(test?'Тестовый ':o.kind==='old'?'Исходный ':'')+'vApp '+o.id}</small></div></div>
 ${empty||draft&&!d.rt?'<div class=vacant>'+ (empty?'Здесь пока нет реплики':'Независимые диски · рабочих ВМ нет')+'</div>':`<div class="frame ${draft?'shadow':test?'trial':o.kind==='old'?'previous':!o.on?'off':''} ${x.event&&i!==d.a?'appear':''}"><div class=cap>${draft?'RT vApp · скрыт':(test?'Тест · ':'')+'vApp '+o.id} ${x.event&&i!==d.a&&(/Новый|Временный|Создан/.test(x.event))?' · NEW':''}</div><div class="power ${theme}">⏻　${label}</div>${rows}</div>`}
 ${preview?'<div class=preview id=forecast></div>':''}
 ${o.at!=null&&!draft?`<div class="stamp ${o.bad?'bad':''}">Основа · ${fmt(o.at)} ${o.bad?'· ошибка базы':''}</div>`:''}
 <div class=disk><div class=row><b>${draft?'Диски реплики':test?'Реплика + тест':'Диски ВМ'}</b><span class=grow></span>${lost?'—':empty?'0 ГБ':'500 ГБ'}</div><div class=blocks>${blocks}</div>
 ${empty||lost?'':`<div class=usage><div class=row><b>Занято <span data-start="${start}" data-end="${o.used}">${start}</span> ГБ</b><small>${test?'Тест +'+o.delta+' ГБ':i===d.a&&d.delta?d.delta+' ГБ изменений':draft?'Копия':''}</small></div><div class=volume><i style="width:${o.used/5}%"></i></div></div>`}</div>
 <button class="net ${draft?'draft':test?'test':ok?'connected':''}" onclick="networks()"><div class=route>${draft||empty?'План':'vApp'}<i class=wire></i>${netName(o)}<i class=wire></i>${o.net.startsWith('TEST')||o.invalid?'Нет выхода':'Edge'}</div><small>${o.invalid?'Проверьте Network Mapping':addr(o,0).slice(0,-2)+'0/24'+(o.net.startsWith('TEST')?' · изоляция':' · шлюз '+addr(o,0).slice(0,-2)+'1')}</small></button>
 <div class="access ${ok?'yes':lost||o.bad||o.invalid?'no':test?'purple':''}">${lost?'Нет связи':empty||draft?'Нет рабочего подключения':!o.on?'Нет доступа · ВМ выключены':o.bad?'Ошибка БД · доступа нет':o.invalid?'Ошибка сети':test?'Тест · рабочий трафик не переключён':ok?'● Пользователи подключены':'Доступ не открыт'}</div>
 ${test?'<small>Основная реплика · '+d.sites[i].used+' ГБ. Тестовые изменения хранятся отдельно.</small>':''}
 ${d.detached?.site===i?'<small>Отдельно от защиты · '+d.detached.id+' · '+d.detached.used+' ГБ</small>':''}</div>`
}
function detail(i,u){let d=scene[k].d,o=d.test&&i!==d.a?d.test:d.sites[i];info(names[u]+' · '+L(i),roles[u]+'\n\nДиск · '+sizes[u]+' ГБ\nСеть · '+netName(o)+'\nАдрес · '+addr(o,u)+'\n\nПитание ВМ, запуск службы и доступность пользователям проверяются отдельно.')}
function summary(x){
 let d=x.d,a=d.a,b=1-a,o=d.sites[a],age=d.sync===null?null:d.clock-d.sync
 let items=[['Recovery State',x.recovery||rstate(d)],['Data Connection State',x.sync||connection(d)],['Передача',x.flow?x.flow>0?'A → B':'B → A':d.phase==='protected'&&!d.paused&&!d.down.some(Boolean)&&d.link?'По политике '+L(a)+' → '+L(b):'Нет'],['Приложение',d.down[a]?'Нет связи':!o.on?'Выключено':o.bad?'Ошибка БД':o.access?'Доступно · '+L(a):'Доступ закрыт'],['Модельное время',fmt(d.clock)],['Последняя синхронизация',age==null?'—':fmt(d.sync)],['RPO · 15 мин',age==null?'—':age>15?'Нарушен · '+age+' мин':'Возраст '+age+' мин'],['Data Engine',d.classic?'Classic':'Другой'],['Optimized Reverse',moved(d)&&d.deadline?(eligibility(d).every(Boolean)?'До '+fmt(d.deadline):'Недоступен'):'—']]
 $('metrics').innerHTML=items.map(([l,v])=>`<div><small>${l}</small><b>${v}</b></div>`).join('')
}
function showDecision(x){
 let d=x.d,html=''
 if(done||j<0){
 if(d.test)html=btn('Test Cleanup','choose(8)','primary')+btn(d.test.on?'Записать 5 ГБ в тест':'Включить тестовые ВМ',d.test.on?"fault('testwrite')":"fault('testpower')")
 else if(moved(d))html=btn('Условия Reverse','showRules()')+btn('Открыть Reverse','choose(6)','primary')+(d.kept?'':btn('Оставить без Reverse','keepHere()'))
 else html=btn('Открыть '+data[recommended()][1],'choose(recommended())','primary')
 if(d.down.some(Boolean)||!d.sites[d.a].access)html+=btn('Проверить условия','toolsPanel()')
 }
 $('decision').innerHTML=html?'<div class=decisions>'+html+'</div>':''
}
function keepHere(){lab.kept=true;record(lab,'Оставлено без Reverse');persist();home('Новые записи остаются только на '+L(lab.a))}
let anim
function render(){
 let x=scene[k],d=x.d
 if(j>=0&&k===scene.length-1){done=true;run=false}
 if(done&&j>=0&&!committed){committed=true;if(!tour)undoState=clone(lab)
 done=true;run=false;clearTimeout(timer)
 const log=(plan?(j===4?'Migration Plan':'Recovery Plan')+' · ':'')+(j===1&&!manual?'Репликация по RPO':data[j][1])+' · '+L(lab.a)+' → '+L(1-lab.a)+' · '+rstate(d)
 lab=clone(d);record(lab,log);persist()
 }
 menu();summary(x);settings(x);showDecision(x)
 let title=j<0?'Состояние площадок':(j===1&&!manual?'Регулярная репликация':j===2?(scene[0].d.paused?'Resume':'Pause'):data[j][1])+' · '+L(scene[0].d.a)+' → '+L(1-scene[0].d.a)
 $('title').textContent=title
 let cmd=x.command||(j===2?(scene[0].d.paused?'Resume':'Pause'):data[j]?.[1])
 $('commandbar').innerHTML='<div class=commandrow><span>vCAV 4.7</span><div>'+(j<0?'Обзор':j===1&&!manual?'Автоматическая репликация по RPO':plan?'Replications → Recovery Plans → '+(j===4?'Migration Plan':'Recovery Plan')+' · '+cmd:'All Actions → '+cmd)+'</div>'+btn('Все команды ↗','commandList()')+'</div>'
 $('objects').innerHTML=`<div class="objectnote ${x.event?'created':j===6?'risk':''}"><div><b>${x.event|| (d.test?'Test · рабочая реплика сохранена':moved(d)?'Без обратной передачи':d.phase==='none'?'Без защиты':d.rt?'RT vApp подготовлен при настройке':'Реплика на независимых дисках')}</b><p>${d.test?'Тестовые записи не попадут на источник.':moved(d)?'Старая версия не обновляется. Reverse перезапишет исходную среду.':d.phase==='none'?'При создании защиты выберите способ начального заполнения.':'Наличие контейнера vApp не определяет объём передачи дисков.'}</p></div>${btn(d.rt?'RT VM · ⓘ':'Independent disk · ⓘ','objectGuide()')}</div>`
 $('board').classList.remove('paused');$('board').classList.toggle('changed',!!x.dirty)
 $('board').innerHTML=site(0,x)+`<div class=center><div class="track ${x.flow<0?'reverse':''}">${x.flow&&x.dirty!==500&&!(x.dirty===0)?Array.from({length:5},(_,i)=>'<i style="animation-delay:-'+i*.48+'s"></i>').join(''):''}</div><button class=hub onclick="info('Справка',help)">vCAV</button><div class=caption><strong>${x.flow>0?'A → B':x.flow<0?'B → A':''}</strong>${x.caption}</div><button class=map onclick="networks()">Сети · Recovery Settings ↗</button></div>`+site(1,x)
 cancelAnimationFrame(anim)
 let nodes=[...document.querySelectorAll('[data-start]')].filter(e=>e.dataset.start!==e.dataset.end),elapsed=0,last=0
 function draw(t){if(last&&!$('board').classList.contains('paused'))elapsed+=(t-last)*Number($('speed').value);last=t;for(let e of nodes)e.textContent=Math.round(+e.dataset.start+(e.dataset.end-e.dataset.start)*Math.min(1,elapsed/1800));if(elapsed<1800)anim=requestAnimationFrame(draw)}
 if(nodes.length)anim=requestAnimationFrame(draw)
 $('count').textContent=(j<0?'Обзор':'Шаг '+(k+1)+' из '+scene.length)+' · '+x.who
 $('heading').textContent=x.h;$('desc').textContent=x.desc
 $('checkpoint').innerHTML=x.gate?'<div class=confirm><b>Нужно подтверждение</b>'+btn(x.gate,'advance(true)','primary')+'</div>':x.wait?'<div class=confirm>Delay · ожидание <b id=clock>'+wait+' с</b></div>':''
 $('steps').innerHTML=j<0?'':scene.map((s,i)=>`<button ${done||i>k+1||i>k&&(x.gate||x.wait)?'disabled':''} title="${esc(s.h)}" aria-label="${esc(s.h)}" class="${i<=k?'done':''}" onclick="jump(${i})"></button>`).join('')
 decorate(x);controls()
}
function more(){return !!tour&&tour.i>=0&&tour.n+1<routes[tour.i][1].length&&(done||j<0)}
function player(){return j>=0&&!done||more()}
function controls(){
 let x=scene[k],auto=!expert||!!tour,waiting=x.gate&&!auto,has=more()
 $('rewind').disabled=$('prev').disabled=j<0||!k
 $('next').disabled=!player()
 $('play').disabled=false
 $('play').classList.remove('guided')
 $('play').textContent=has?(run?'Ⅱ　Пауза':'▶　Продолжить'):done||j<0&&tour?'↻　Повторить':j<0?'▶　'+(expert?'Открыть '+data[recommended()][1]:'Туда и обратно'):waiting?'Подтвердить':run?'Ⅱ　Пауза':'▶　'+(k?'Продолжить':'Запустить')
 $('badge').textContent=has?'Следующий этап':done?'Готово':j<0?'Обзор':waiting?'Подтверждение':run?'Идёт показ':'Пауза'
 $('steps').innerHTML=j<0?'':scene.map((s,i)=>'<button title="'+esc(s.h)+'" aria-label="'+esc(s.h)+'" class="'+(i<=k?'done':'')+'" onclick="jump('+i+')"></button>').join('')
 $('skip').innerHTML=player()&&!has?btn('К результату','jump(scene.length-1)'):''
 $('checkpoint').innerHTML=waiting?'<div class=confirm>'+btn(x.gate,'advance(true)','primary')+'</div>':''
 $('cue').textContent=x.gate&&auto?'В реальной среде этот шаг подтверждает администратор. В показе он выполняется автоматически.':x.wait?'Время ожидания плана показано в ускоренном виде.':''
 if(has||done||j<0)$('play').classList.remove('guided')
}
function advance(approved=false){
 if(more()){nextTour();return}
 if(done||j<0)return
 clearTimeout(timer);k++;if(approved)run=true
 if(scene[k].gate&&expert&&!tour)run=false
 render();if(more())run=true;controls();schedule()
}
function schedule(){
 clearTimeout(timer)
 if(!run||!player())return
 timer=setTimeout(()=>advance(),(more()?3000:scene[k].gate?4800:k===0&&[3,5].includes(j)?5300:3400)/Number($('speed').value))
}
function toggle(){
 if(run)return stop()
 if(more()){run=true;controls();schedule();return}
 if(done||j<0&&tour){if(tour&&tour.i>=0)return startTour(tour.i);jump(0)}
 if(j<0)return expert?choose(recommended()):startTour(3)
 if(scene[k].gate&&expert&&!tour)return advance(true)
 run=true;$('board').classList.remove('paused');controls();schedule()
}
function jump(i){
 if(more()&&i===k+1)return nextTour()
 if(expert&&!tour&&j>=0&&scene[k].gate&&i===k+1)return advance(true)
 if(j<0||i<0||i>=scene.length)return
 if(expert&&!tour&&i>k&&!committed){let gate=scene.findIndex((x,n)=>n>=k&&n<i&&x.gate);if(gate>=0)i=gate}
 clearTimeout(timer);k=i;done=false;run=false;render()
}
document.onkeydown=e=>{if(document.querySelector('dialog[open]')||e.target.tagName==='SELECT'||e.target.tagName==='INPUT')return;if(e.key==='ArrowRight')jump(k+1);if(e.key==='ArrowLeft')jump(k-1);if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();toggle()}}
let expert=false,tour=null,backup=null
const labels=['Настроить защиту','Передать изменения','','Проверить резерв','Перенести сервис','Запустить при аварии','Развернуть защиту','Снять защиту','Завершить тест']
const routes=[
 ['Первая репликация',[0,1],'Первая копия, затем изменения блоков.'],
 ['Проверка резерва',[3,'testwrite',8],'Запишите 5 ГБ в тест и удалите временную среду.'],
 ['Переезд в другой ЦОД',[4],'Пример ранее созданной репликации на независимых дисках. При восстановлении создаётся vApp.'],
 ['Туда и обратно',[4,6,4,6],'Верните работу на A и снова защитите её.'],
 ['Авария площадки',['A',5,'A',6],'Используйте сохранённую точку и восстановите связь.'],
 ['Повреждение базы',['bad',15,5],'После повреждения выберите последнюю исправную точку.'],
 ['Оптимизированный Reverse',[4,6],'Проследите за передачей изменённых блоков.'],
 ['Включили старую ВМ',[4,'oldboot',6],'Узнайте, почему потребуется полная синхронизация.'],
 ['ВМ работают, сервис недоступен',[4,'network'],'Исправьте подключение к рабочей сети.'],
 ['Планы для нескольких ВМ',[3,8,4],'Сравните Recovery Plan и Migration Plan. Следите за группами, Delay и Prompt.'],
 ['Сохранить старую версию',[4,'keep'],'Оставьте площадку B без обратной передачи. Старая версия не заменяет резервную копию.']
]
const acts={testwrite:'Записать 5 ГБ в тест',A:'Изменить доступность A',bad:'Повредить базу',15:'Подождать 15 минут',oldboot:'Включить и выключить старые ВМ',network:'Подключить рабочую сеть',keep:'Оставить без Reverse'}
function pick(){stop();$('routes').innerHTML=routes.map(([t,a,p],i)=>btn('<b>'+String(i+1).padStart(2,'0')+'　'+t+'</b><small>'+p+'</small>','startTour('+i+')')).join('');$('tours').showModal()}
function startTour(i){clearTimeout(timer);$('tours').close();if(!tour)backup=clone(lab);tour={i,n:-1};lab=initial(i!==2,i===0);nextTour()}
function leave(){lab=backup;tour=backup=null;home()}
function nextTour(){
 let i=tour.i,v=routes[i][1][++tour.n]
 if(acts[v]){if(v==='keep')keepHere();else fault(v);run=more();controls();schedule();return}
 choose(v)
 if(i===5&&v===5)config('point',lab.points.map(p=>p.bad).lastIndexOf(false))
 if(i===8)config('network','broken')
 if(i===9&&v!==8){config('plan',true);config('parallel',true)}
}
function lesson(){
 let demo=tour&&tour.i<0,show=tour&&tour.i>=0
 $('lesson').innerHTML=!tour?'':'<div class=way>'+ (demo?'<b>Отдельный пример</b> · '+esc(tour.why)+'. Ваша схема сохранена.':'<b>'+routes[tour.i][0]+'</b>　'+(tour.n+1)+' из '+routes[tour.i][1].length+'　·　'+routes[tour.i][1].map((v,n)=>'<span class="'+(tour.n===n?'now':'')+'">'+(acts[v]||data[v][1])+'</span>').join(' → '))+'</div>'
 $('exit').innerHTML=tour?btn('Вернуться к своей схеме','leave()'):j>=0?btn('Обзор','home()'):''
 $('quick').innerHTML=expert?'':btn('▷　Проверка резерва','startTour(1)')+btn('⇄　Туда и обратно','startTour(3)')+btn('⚡　Авария площадки','startTour(4)')
 $('after').innerHTML=tour?(player()?'':btn('К своей схеме','leave()')+btn('Другой сценарий','pick()')):((done||j<0)&&undoState?btn('↶　Отменить последнее действие','undoLast()'):'')
 if(!tour&&(done||j<0&&(lab.test||moved(lab)||lab.paused||lab.phase==='none'))&&!expert){
 let n=lab.test?8:moved(lab)?6:lab.phase==='none'?0:lab.paused?2:4
 $('after').innerHTML=btn('Далее · '+data[n][1],'choose('+n+')','primary')+$('after').innerHTML
 }
 if(!expert&&!tour&&j<0&&!notice){
 $('heading').textContent=lab.test?'Тест работает отдельно':moved(lab)?'Сервис перенесён на '+L(lab.a):lab.phase==='none'?'Защита ещё не настроена':lab.paused?'Передача приостановлена':lab.down.some(Boolean)?'Связь с площадкой потеряна':'Как работает репликация?'
 $('desc').textContent='Действия меняют Вашу схему. Готовые сценарии идут автоматически в отдельном примере.'
 }
 if(show&&j<0)$('desc').textContent=routes[tour.i][2]
 if(!expert&&scene[k].event)$('count').textContent+=' · '+scene[k].event
 if(!expert&&j===6&&k===1)$('desc').textContent=eligibility(scene[0].d).every(Boolean)?'Диски на исходной площадке не менялись. vCAV передаст только изменённые блоки и перезапишет предыдущую версию.':'Нужна полная синхронизация. Причина — '+conditions.filter((c,n)=>!eligibility(scene[0].d)[n]).map(c=>'не выполнено условие «'+c+'»').join(', ')+'.'
 if(!expert&&j===6&&k===0)$('desc').textContent='Рабочие ВМ остаются на '+L(scene[0].d.a)+'. Обратная репликация обновит исходные диски на '+L(1-scene[0].d.a)+'.'
 if(!expert&&j===4&&k===0&&autoPower)$('desc').textContent='Сначала передаём изменения, затем выключаем исходные ВМ и завершаем синхронизацию. После этого запускаем копию.'
 if(!expert&&j===3&&k===0&&network==='isolated')$('desc').textContent='Пользователи продолжат работать. Для проверки запустим отдельную копию в изолированной сети.'
 if(!expert&&j===5&&k===0)$('desc').textContent=latest?'Перед запуском копии синхронизируем доступный источник.':'Запускаем копию из выбранной точки. Более поздние записи в неё не попадут.'
 if(!expert&&show&&j<0&&tour.n===routes[tour.i][1].length-1)$('desc').textContent='Показ завершён. Ваша исходная схема сохранена.'
}
function blocked(i,t,p){
 info(t,p)
 let choices=lab.test?[8]:lab.phase==='none'?[0]:i===6&&!moved(lab)?[4,5]:[recommended()]
 $('mp').innerHTML=esc(p)+'<br>'+choices.filter(n=>!reason(n)).map(n=>btn(data[n][1],"$('modal').close();choose("+n+")")).join('')+btn('Условия',"$('modal').close();toolsPanel()")
}
function mode(v){expert=v;document.body.classList.toggle('easy',!v);$('tech').open=v;if(v&&!tour)run=false;else if(!v&&player())run=true;render();schedule()}
function previewPoint(n){
 let p=lab.points[n],a=lab.clock-p.at
 $('pointText').textContent=fmt(p.at)+' · '+p.u+' ГБ · '+(p.bad?'база повреждена':'база исправна')+' · '+(j===3?'возраст копии ':'записи за этот период не войдут в восстановление · ')+a+' мин'
 if($('forecast'))$('forecast').textContent='К восстановлению · '+p.u+' ГБ · '+fmt(p.at)+(p.bad?' · ошибка БД':'')
}
function decorate(x){
 $('board').classList.toggle('scanning',x.dirty===500)
 $('board').classList.toggle('hasFlow',!!x.flow)
 $('board').classList.toggle('routing',!!x.group)
 $('board').classList.toggle('newFlow',!!x.write)
 $('board').classList.toggle('migrating',j===4)
 $('board').classList.toggle('removing',!!x.cleanup)
 let d=x.d,a=d.a,w=d.sites[a],ok=w.access&&!d.down[a]&&w.on===3&&!w.bad&&!w.invalid,age=d.sync==null?null:d.clock-d.sync,dir=L(a)+' → '+L(1-a),active=connection(d)==='Healthy',tr=x.flow?(x.flow===1?'A → B':'B → A'):null
 $('modes').innerHTML=btn('Обучение','mode(false)',expert?'':'chosen')+btn('Эксперт','mode(true)',expert?'chosen':'')
 $('nav').classList.remove('guided')
 $('mobile').disabled=false
 $('statusbar').classList.toggle('guided',!!tour)
 $('extra').classList.toggle('simple',!expert)
 $('objects').classList.toggle('simple',!expert&&!x.event)
 $('decision').classList.toggle('guided',!!tour)
 let card=(n,t,b,c)=>'<div class="stat '+c+'"><span>'+n+'</span><b>'+t+'</b><small>'+b+'</small></div>'
 $('brief').innerHTML=card('Сервис',ok?'Работает на '+L(a):d.down[a]?'Нет связи':'Нет доступа',d.down[a]?'Питание неизвестно':w.on+' из 3 ВМ на '+L(a)+' включено',ok?'green':'amber')+card('Репликация',tr|| (active?dir:d.paused?'На паузе':moved(d)?'Без защиты':d.phase==='none'?'Не настроена':'Приостановлена'),tr?x.caption:active?'По политике · RPO 15 мин':moved(d)?'Требуется Reverse':connection(d),active||tr?'blue':'amber')+card(age==null?'Изменения на '+L(a):'Последняя копия',age==null?d.delta+' ГБ':age===0?'Только что':age+' мин назад',age==null?'Обратной передачи нет':fmt(d.sync)+(age>15?' · RPO превышен':' · в пределах RPO'),age>15?'amber':'blue')
 $('traffic').innerHTML='<div class="users '+(ok?'linked side'+a:'broken')+'"><svg width="24" height="20" viewBox="0 0 24 20" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="10" cy="5" r="3.5"/><path d="M2 18v-2q0-5 8-5t8 5v2M16 2q6 3 0 6m2 3q5 0 5 6"/></svg>Пользователи · '+(ok?'Edge '+L(a)+' → '+netName(w):'доступ закрыт')+'</div>'
 $('legend').innerHTML='<span>Копия</span><span>Изменения</span><span>Принято</span><span>Тест</span><span>Повреждение</span><span>Свободно</span>'
 if(k===0&&!done&&[3,5].includes(j)&&!plan&&!latest)previewPoint(selected)
 if(tour&&tour.i===9&&plan&&k===0)$('extra').innerHTML='<div class=result>Отдельные репликации ВМ · база и приложение параллельно → Delay → Prompt → веб-сервер</div>'
 if(expert&&j===6&&!done&&k<=1){let flags=eligibility(lab);$('extra').innerHTML='<div class=checks>'+conditions.map((c,i)=>'<span class="'+(flags[i]?'pass':'warn')+'" style="animation-delay:'+i*.1+'s">'+(flags[i]?'✓ ':'× ')+c+'</span>').join('')+'</div><div class=result>'+(flags.every(Boolean)?'Optimized Reverse · '+lab.delta+' ГБ изменённых блоков':'Полная синхронизация · объём трафика заранее неизвестен')+'</div>'}
 if(j<0&&!tour&&!moved(d)&&!d.test&&active&&!notice){$('heading').textContent='Рабочие ВМ на '+L(a)+', копия на '+L(1-a);$('desc').textContent='Начните с Test, чтобы проверить резерв без остановки сервиса, или выберите учебный сценарий.'}
 if(x.flow||x.dirty){$('legend').innerHTML+='<b>'+ (x.flow?(x.dirty===500?'Сравнение всех блоков · трафик неизвестен':'Передача · '+x.caption):'Изменено · '+x.dirty+' ГБ')+'</b>'}
 $('play').disabled=!!x.gate
 $('play').classList.toggle('guided',!!tour&&(done||j<0))
 if(j<0&&!tour&&!d.test&&!moved(d)&&active)$('decision').innerHTML=''
 if(j<0&&moved(d)&&d.kept)$('desc').textContent='Передача остановлена. Исходная версия оставлена отдельно. Новые записи рабочей площадки пока не защищены.'

 lesson()
 if(plan&&j>=0)$('title').textContent=(j===4?'Migration Plan':'Recovery Plan')+' · '+data[j][1]+' · '+L(scene[0].d.a)+' → '+L(1-scene[0].d.a)
 if(tour)$('notice').textContent='Учебная среда · при выходе восстановится Ваша схема.'
}
home()
