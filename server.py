import jobs
import json, re, threading, time, os
from datetime import datetime, timedelta
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from urllib.parse import urljoin, urlencode
import requests
from bs4 import BeautifulSoup

os.chdir(Path(__file__).resolve().parent)
file=Path('catalog.json')
db=json.loads(file.read_text()) if file.exists() else dict(items=[],updated=None)
lock=threading.Lock()
def get(url):
    r=requests.get(url,headers={'Accept-Encoding':'identity'},timeout=30)
    r.raise_for_status()
    return r
def soup(url):
    return BeautifulSoup(get(url).content,'html.parser')
def row(cat,url,title,org,end='',place='Международный',mode='Онлайн',topic='',money='',open=None,**kw):
    return dict(cat=cat,url=url,title=title,org=org,end=end,place=place,mode=mode,topic=topic,money=money,open=open,**kw)

def contests():
    for x in get('https://devpost.com/api/hackathons').json()['hackathons']:
        try:
            period=x['submission_period_dates']
            last=period.split(' - ')[-1]
            if last[0].isdigit():last=period[:4]+last
            end=datetime.strptime(last,'%b %d, %Y').date().isoformat()
        except ValueError:continue
        loc=x['displayed_location']['location']
        themes=[i['name'] for i in x['themes']]
        topic=next((b for a,b in [('Gaming','Геймдев'),('Communication','Связь'),('AR/VR','AR/VR'),('Education','Образование'),('Machine Learning/AI','ИИ'),('Web','Веб')] if a in themes),'Разработка')
        money=BeautifulSoup(x['prize_amount'],'html.parser').text.replace(',',' ')
        yield row(0,x['url'],x['title'],x['organization_name'] if x['organization_name']!='nill' else 'Devpost',end,
                  'Международный' if loc=='Online' else loc,'Онлайн' if loc=='Online' else 'Очно',topic,
                  money if money!='$0' else '',x['open_state']=='open',details=themes)
def circle(cat,path):
    page=soup('https://www.opportunitiescircle.com/'+path+'/')
    for p in page.select('.elementor-post'):
        a=p.select_one('h3 a')
        parts=list(p.stripped_strings)
        if not a or len(parts)<3:continue
        if path.endswith('undergraduate-scholarship') and not any(k in a['href'] for k in ('debrecen','pecs-scholarship','kaist-undergraduate')):continue
        try:end=datetime.strptime(parts[-2],'%B %d, %Y').date().isoformat()
        except ValueError:continue
        money={'Paid':'Оплачивается','Fully funded':'Полное покрытие','Partial Funded':'Частичное покрытие'}.get(parts[-1],'')
        if cat!=1 and not money:continue
        title=parts[0].split('|')[0].strip()
        if cat==2 and ('British Academy' in title or not money):continue
        place=parts[1] if len(parts)>3 else 'За рубежом'
        place=dict(zip('USA China Taiwan Germany Japan Canada Netherland Thailand Luxembourg Europe Singapore Sweden'.split(),'США Китай Тайвань Германия Япония Канада Нидерланды Таиланд Люксембург Европа Сингапур Швеция'.split())).get(place,place.replace('United kingdom','Великобритания'))
        topic={1:'Стажировка',2:'Конференция',3:'Обмен' if path=='exchange-programs' else 'Стипендия'}[cat]
        yield row(cat,a['href'],title,'Opportunities Circle',end,place,'Онлайн' if 'Online' in title else 'Очно',topic,money,True)
def tech():
    for a in soup('https://www.techstars.com/accelerators').select('a[href^="/accelerators/"]'):
        name=a.get_text(strip=True)
        if name and 'Techstars' in name:
            yield row(4,urljoin('https://www.techstars.com',a['href']),name,'Techstars','','Международный','Онлайн' if 'Anywhere' in name else 'Уточнить формат','Стартапы')
def fixed():
    for c,url,title,org,place,mode,topic in [
        (2,'https://social.hse.ru/nk/trips','Гранты на поездки на научные мероприятия','НИУ ВШЭ','Россия и другие страны','Очно','Наука'),
        (4,'https://www.ycombinator.com/apply','Y Combinator Batch','Y Combinator','США','Очно','Стартапы'),
        (4,'https://iidf.ru/startups/sprint/','Спринт','ФРИИ','Москва','Онлайн','ИТ'),
        (4,'https://i.moscow/accelerator','Московский акселератор','Московский инновационный кластер','Москва','Уточнить формат','Инновации'),
        (1,'https://yandex.ru/yaintern/','Стажировки в Яндексе','Яндекс','Россия','Разные форматы','ИТ'),
        (1,'https://education.tbank.ru/start/','Т-Старт','Т-Банк','Россия','Разные форматы','ИТ')]:
        yield row(c,url,title,org,'',place,mode,topic)
    yield row(2,'https://eigtrust.acm.org/trust2027/student-travel-grants/','ACM TRUST 2027 — Student Travel Grants','ACM','2027-01-15','За рубежом','Очно','Конференция','$750–1 000')
sources={jobs.SOURCE:lambda:jobs.collect(db['items']),'Бакалавриат':lambda:circle(3,'scholarships/undergraduate-scholarship'),'Devpost':contests,'Techstars':tech,'Стажировки':lambda:circle(1,'internships'),'Поездки':lambda:circle(2,'conferences'),'Обмен':lambda:circle(3,'exchange-programs'),'Стипендии':lambda:circle(3,'scholarships'),'Справочник':fixed}
def fetch(pair):
    key,f=pair
    try:
        rows=list(f())
        if rows:return key,rows
    except Exception as e:print(key,e,flush=True)
    return key,[]
def enrich(item):
    try:
        page=soup(item['url'])
        if item['org']=='Techstars':
            text=' '.join(page.stripped_strings)
            dates=re.findall(r'([A-Z][a-z]{2} \d{1,2} \d{4}) (Applications Open|Final Deadline)',text)
            for raw,label in dates:
                day=datetime.strptime(raw,'%b %d %Y').date().isoformat()
                item['end' if label=='Final Deadline' else 'start']=day
            if item.get('end'):item['open']=item.get('start','')<=str(datetime.now().date())<=item['end']
            return
        heading=page.find(string=re.compile('Eligibility Criteria',re.I))
        if heading:
            criteria=heading.find_next('ul')
            if criteria:item['criteria']=[li.get_text(' ',strip=True)[:500] for li in criteria.select('li')[:8]]
        for a in page.select('a[href]'):
            if a.get_text(strip=True).lower()=='official site' and a['href'].startswith('https://'):
                item['official']=a['href']
                break
        item['travel']=bool(re.search(r'airfare|air ticket|flight|travel (?:expenses|costs|grant|allowance|scholarship)',page.get_text(' ',strip=True),re.I))
    except Exception:pass
def translate_public(text):
    if not re.search('[a-zA-Z]',text):return text
    try:
        query=urlencode(dict(client='gtx',sl='en',tl='ru',dt='t',q=text))
        parts=get('https://translate.googleapis.com/translate_a/single?'+query).json()[0]
        return ''.join(part[0] for part in parts if part[0])
    except Exception:return ''

def localize(item):
    if item.get('ru'):return
    title=translate_public(item['title'])
    if not title:return
    org=item['org']
    place=translate_public(item['place'])
    about=translate_public(' '.join(item.get('criteria',[])[:2]))
    item['ru']=dict(title=title,org=org,places=[place or 'За рубежом'],about=about)

def update():
    global db
    now=datetime.now()
    old={(x['cat'],x['url']):x for x in db['items']}
    items=[]
    with ThreadPoolExecutor(8) as pool:
        results=dict(pool.map(fetch,sources.items()))
        for k,rows in results.items():
            for x in rows:
                prev=old.pop((x['cat'],x['url']),{})
                x.update(source=k,found=prev.get('found',now.date().isoformat()))
                for attr in ('official','travel','criteria','newCriteria'):
                    if attr in prev:x[attr]=prev[attr]
                if k=='Techstars' and prev:
                    for attr in ('start','end','open'):
                        if attr in prev:x[attr]=prev[attr]
                if x['cat']!=5 and all(x.get(f)==prev.get(f) for f in ('title','place','criteria','org')) and prev.get('ru'):
                    x['ru']=prev['ru']
                items.append(x)
        list(pool.map(enrich,[x for x in items if x['org']=='Techstars' or (x['org']=='Opportunities Circle' and x['end']>=str(now.date()))]))
        known=json.loads(Path('public/ru.json').read_text())
        previous={x['url']:x for x in db['items']}
        for x in items:
            prior=previous.get(x['url'],{})
            if x.get('criteria')!=prior.get('criteria'):
                x.pop('ru',None)
                if x['url'] in known:
                    x['newCriteria']=translate_public(' '.join(x.get('criteria',[])[:3])) or 'Условия изменились. Проверьте их на сайте программы.'
        list(pool.map(localize,[x for x in items if x['cat']!=5 and x['url'] not in known]))
    for x in old.values():
        if results.get(x['source']):x={**x,'missing':True,'open':None}
        items.append(x)
    stamp=now.isoformat(timespec='seconds') if any(v for k,v in results.items() if k not in ('Справочник',jobs.SOURCE)) else db['updated']
    data=dict(updated=stamp,items=items,failed=[k for k,v in results.items() if not v])
    file.with_suffix('.tmp').write_text(json.dumps(data,ensure_ascii=False,indent=2))
    file.with_suffix('.tmp').replace(file)
    db=data
def refresh():
    try:update()
    finally:lock.release()
def start():
    if lock.acquire(False):threading.Thread(target=refresh,daemon=True).start()
def daily():
    while True:
        if not db['updated'] or datetime.now()-datetime.fromisoformat(db['updated'])>=timedelta(days=1):start()
        time.sleep(300)
class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kw):super().__init__(*args,directory='public',**kw)
    def do_POST(self):
        if self.path!='/refresh' or self.headers.get('X-Refresh')!='1':return self.send_error(403)
        start()
        self.send_response(202)
        self.end_headers()
    def do_GET(self):
        if self.path!='/data':return super().do_GET()
        body=json.dumps(dict(db,busy=lock.locked())).encode()
        self.send_response(200)
        self.send_header('Content-Type','application/json')
        self.send_header('Cache-Control','no-store')
        self.end_headers()
        self.wfile.write(body)
if __name__=='__main__':
    threading.Thread(target=daily,daemon=True).start()
    ThreadingHTTPServer(('127.0.0.1',8800),Handler).serve_forever()
